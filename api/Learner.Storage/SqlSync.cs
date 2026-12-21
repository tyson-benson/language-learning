using System.Data;
using Microsoft.Data.SqlClient;

namespace Learner.Storage;

public sealed record SyncPage(EventPage Page, GuestSeed? Seed);
public sealed class JournalStaleException() : Exception("Refresh the journal cursor.");
public sealed class DeviceRetiredException(Guid? owner = null) : Exception("Device retired.")
{
    public Guid? Owner { get; } = owner;
}

// Sync operations run under the same learner lock as event append. Revocation,
// guest import and competing uploads cannot interleave inside a transaction.
public sealed partial class SqlJournal
{
    private const int BatchLimit = 64;
    private sealed record SyncRequest(long Generation, long After, GuestSeed? Seed);
    // The hosted resolver already checked and locked every prerequisite.
    private string RequireSync => runtime ? "" : """
        IF NOT EXISTS (SELECT 1 FROM dbo.LearnerMigration WITH (HOLDLOCK)
            WHERE VersionNumber IN (3, 4) AND RetiredAt IS NULL)
            THROW 51023, 'Sync migration is inactive.', 1;
        """;

    // Once the database has tracked retirements, the old storage-only writer
    // may no longer bypass them, even during a non-destructive rollback.
    private static async Task RequireLegacyWriter(Session session, CancellationToken ct)
    {
        using var check = session.Command("""
            IF EXISTS (SELECT 1 FROM dbo.LearnerMigration WITH (HOLDLOCK) WHERE VersionNumber = 3)
                THROW 51023, 'Use the device-bound sync writer.', 1;
            """);
        await check.ExecuteNonQueryAsync(ct);
    }

    private static async Task<int> RegisterDeviceRow(Session session, string deviceId, CancellationToken ct)
    {
        using var insert = session.Command("""
            IF NOT EXISTS (SELECT 1 FROM dbo.LearnerDevice WHERE LearnerId = @owner AND DeviceId = @device)
                INSERT dbo.LearnerDevice (LearnerId, DeviceId) VALUES (@owner, @device);
            """);
        insert.Parameters.Add("@device", SqlDbType.NVarChar, 160).Value = deviceId;
        return await insert.ExecuteNonQueryAsync(ct);
    }

    private async Task CheckDevice(Session session, string deviceId, long generation, CancellationToken ct,
        bool write = false)
    {
        LearningEvent.RequireId(deviceId);
        if (write && session.BindingsEnabled && binding == null) throw new UnauthorizedAccessException();
        session.CheckGeneration(generation);
        // Recheck the durable key on each request. A previously issued ticket
        // cannot stand in for a missing registration after a database restore.
        var match = publicKey == null ? "" : $"""
            AND EXISTS (SELECT 1 FROM dbo.LearnerDeviceKey WITH (HOLDLOCK)
                WHERE {Scope} AND DeviceId = @device AND PublicKey = @key)
            """;
        using var read = session.Command(RequireSync + $"""

            SELECT Generation, RetiredAt FROM dbo.LearnerSyncDevice
            WHERE {Scope} AND DeviceId = @device {match};
            """);
        read.Parameters.Add("@device", SqlDbType.NVarChar, 160).Value = deviceId;
        if (publicKey != null) read.Parameters.Add("@key", SqlDbType.VarBinary, 91).Value = publicKey;
        await using var row = await read.ExecuteReaderAsync(ct);
        if (!await row.ReadAsync(ct)) throw new UnauthorizedAccessException();
        if (row.GetInt64(0) != generation || !row.IsDBNull(1)) throw new DeviceRetiredException(session.Owner);
    }

    public Task<Guid> RegisterSyncDeviceAsync(string deviceId, long generation, CancellationToken ct = default)
    {
        LearningEvent.RequireId(deviceId);
        return RunAsync(true, async session =>
        {
            session.CheckGeneration(generation);
            if (session.ResetsEnabled)
            {
                // A pre-005 device (including an old 002 journal writer)
                // cannot claim its ID in a different course after upgrade.
                var hasKey = publicKey == null ? "1" : """
                    CASE WHEN EXISTS (SELECT 1 FROM dbo.LearnerDeviceKey
                        WHERE LearnerId = @owner AND DeviceId = @device) THEN 1 ELSE 0 END
                    """;
                using var blocked = session.Command($"""
                    SELECT CASE WHEN RetiredGeneration IS NOT NULL THEN -1 ELSE {hasKey} END
                    FROM dbo.LearnerDevice WHERE LearnerId = @owner AND DeviceId = @device;
                    """);
                blocked.Parameters.Add("@device", SqlDbType.NVarChar, 160).Value = deviceId;
                var status = await blocked.ExecuteScalarAsync(ct);
                if (status is -1) throw new DeviceRetiredException(session.Owner);
                if (status is 0) throw new UnauthorizedAccessException();
            }
            if (session.BindingsEnabled && binding == null) throw new UnauthorizedAccessException();
            // Only the transaction that creates the registration can bind a
            // key. A retry must match it, including after a lost response.
            var bind = publicKey == null ? "" : """
                INSERT dbo.LearnerDeviceKey (LearnerId, LanguageTag, CourseId, DeviceId, PublicKey)
                VALUES (@owner, @language, @course, @device, @key);
                """;
            await RegisterDeviceRow(session, deviceId, ct);
            using var add = session.Command(RequireSync + $"""

                IF NOT EXISTS (SELECT 1 FROM dbo.LearnerSyncDevice WHERE {Scope} AND DeviceId = @device)
                BEGIN
                    INSERT dbo.LearnerSyncDevice (LearnerId, LanguageTag, CourseId, DeviceId, Generation)
                    VALUES (@owner, @language, @course, @device, @generation);
                    {bind}
                END;
                """);
            if (publicKey != null) add.Parameters.Add("@key", SqlDbType.VarBinary, 91).Value = publicKey;
            add.Parameters.Add("@generation", SqlDbType.BigInt).Value = generation;
            add.Parameters.Add("@device", SqlDbType.NVarChar, 160).Value = deviceId;
            await add.ExecuteNonQueryAsync(ct);
            await CheckDevice(session, deviceId, generation, ct);
            return session.Owner;
        }, ct, deviceId: deviceId);
    }

    public Task RetireSyncDeviceAsync(string deviceId, long generation, CancellationToken ct = default) =>
        RunAsync(true, async session =>
        {
            await CheckDevice(session, deviceId, generation, ct, write: true);
            using var retire = session.Command(runtime ? "dbo.RetireLearnerDeviceV1" : $"""
                UPDATE dbo.LearnerSyncDevice SET RetiredAt = SYSUTCDATETIME()
                WHERE {Scope} AND DeviceId = @device;
                """);
            if (runtime)
            {
                retire.CommandType = CommandType.StoredProcedure;
                retire.Parameters.Add("@generation", SqlDbType.BigInt).Value = generation;
                retire.Parameters.Add("@key", SqlDbType.VarBinary, 91).Value = publicKey!;
            }
            retire.Parameters.Add("@device", SqlDbType.NVarChar, 160).Value = deviceId;
            return await retire.ExecuteNonQueryAsync(ct);
        }, ct, deviceId: deviceId);

    private static async Task<GuestSeed?> LoadSeed(Session session, CancellationToken ct)
    {
        using var read = session.Command($"SELECT DeviceId, SeedJson FROM dbo.LearnerGuestSeed WHERE {Scope};");
        await using var row = await read.ExecuteReaderAsync(ct);
        if (!await row.ReadAsync(ct)) return null;
        try { return GuestSeed.Parse(row.GetString(1), row.GetString(0)); }
        catch (ArgumentException) { throw new InvalidDataException("Invalid saved guest summary."); }
    }

    private static async Task SaveSeed(Session session, string deviceId, GuestSeed seed, CancellationToken ct)
    {
        using var write = session.Command("""
            INSERT dbo.LearnerGuestSeed (LearnerId, LanguageTag, CourseId, DeviceId, SeedJson)
            VALUES (@owner, @language, @course, @device, @seed);
            """);
        write.Parameters.Add("@device", SqlDbType.NVarChar, 160).Value = deviceId;
        write.Parameters.Add("@seed", SqlDbType.NVarChar, -1).Value = seed.CanonicalJson();
        await write.ExecuteNonQueryAsync(ct);
    }

    public Task<IReadOnlyList<EventReceipt>> PushAsync(string deviceId, long generation, long after,
        IReadOnlyList<LearningEvent> events, GuestSeed? seed, CancellationToken ct = default)
    {
        if (after is < 0 or > LearningEvent.MaxSafeInteger || events.Count > BatchLimit)
            throw new ArgumentException("Invalid batch.");
        // Freeze mutable arrays before the first await, including for direct callers.
        var copy = seed == null ? null : GuestSeed.Parse(seed.CanonicalJson(), deviceId);
        return AppendCore(deviceId, events, new(generation, after, copy), ct);
    }

    public Task<SyncPage> ReadSyncAsync(string deviceId, long generation, long after, int limit,
        CancellationToken ct = default)
    {
        if (after is < 0 or > LearningEvent.MaxSafeInteger || limit is < 1 or > BatchLimit)
            throw new ArgumentException("Invalid page.");
        return RunAsync(true, async session =>
        {
            await CheckDevice(session, deviceId, generation, ct);
            if (after > await session.LastCursor(ct)) throw new JournalStaleException();
            return new SyncPage(await session.Page(after, limit, ct), await LoadSeed(session, ct));
        }, ct, deviceId: deviceId);
    }

    public Task<CourseProgress> SyncProgressAsync(string deviceId, long generation, CancellationToken ct = default) =>
        RunAsync(true, async session =>
        {
            await CheckDevice(session, deviceId, generation, ct);
            var (cursor, progress) = await session.Load(false, ct);
            if (cursor != await session.LastCursor(ct)) throw new InvalidDataException("Rebuild the course first.");
            if (await LoadSeed(session, ct) is { } seed) progress.ApplySeed(seed);
            return progress;
        }, ct, deviceId: deviceId);
}
