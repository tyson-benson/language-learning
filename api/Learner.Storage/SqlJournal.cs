using System.Data;
using System.Text.Json;
using Microsoft.Data.SqlClient;

namespace Learner.Storage;

public sealed record EventReceipt(string EventId, long Cursor, long ReceivedAt);
public sealed record StoredEvent(EventReceipt Receipt, LearningEvent Event);
public sealed record EventPage(IReadOnlyList<StoredEvent> Events, long NextCursor, bool HasMore);
public sealed class JournalConflictException() : Exception("An event ID was reused for different evidence.");

// One server-side instance per verified principal and course. No caller-supplied
// learner ID, implicit device registration or dependency on a browser's guest ID.
public sealed partial class SqlJournal
{
    internal const int PageSize = 256;
    internal const int SnapshotInterval = 1024;
    private readonly string connectionString, issuer, subject, language, courseId;

    // A hosted worker must use the restricted resolver even if the same
    // principal can execute the profile procedure. Never fall back on rollback.
    private readonly bool runtime;
    private readonly SqlConnection? scopedConnection;

    public static SqlJournal ForRuntime(string connectionString, string issuer, string subject,
        string language, string courseId, DeviceBinding? binding = null) =>
        new(connectionString, issuer, subject, language, courseId, binding, true, null);

    // LocalDB tests keep impersonation on one open, unpooled connection.
    internal static SqlJournal ForRuntime(SqlConnection connection, string issuer, string subject,
        string language, string courseId, DeviceBinding? binding = null) =>
        new(connection.ConnectionString, issuer, subject, language, courseId, binding, true, connection);

    public SqlJournal(string connectionString, string issuer, string subject, string language, string courseId,
        DeviceBinding? binding = null)
        : this(connectionString, issuer, subject, language, courseId, binding, false, null) { }

    private SqlJournal(string connectionString, string issuer, string subject, string language, string courseId,
        DeviceBinding? binding, bool runtime, SqlConnection? scopedConnection)
    {
        this.runtime = runtime;
        this.scopedConnection = scopedConnection;
        if (string.IsNullOrWhiteSpace(issuer) || issuer.Length > 384 ||
            string.IsNullOrWhiteSpace(subject) || subject.Length > 255)
            throw new ArgumentException("Invalid identity.");
        LearningEvent.RequireId(language);
        LearningEvent.RequireId(courseId);
        if (language.Length > 35 || courseId.Length > 64) throw new ArgumentException("Invalid course.");
        this.binding = binding;
        if (binding != null) publicKey = DecodeDeviceKey(binding);
        this.connectionString = connectionString;
        this.issuer = issuer;
        this.subject = subject;
        // Match case-insensitive profile language tags. Preserve submitted
        // evidence byte for byte after canonical JSON serialization.
        this.language = language.ToLowerInvariant();
        this.courseId = courseId;
    }

    // All writers take the same learner lock before looking up receipts or
    // allocating cursors. It also protects retries racing across two courses.
    private async Task<T> RunAsync<T>(bool serialize, Func<Session, Task<T>> work, CancellationToken ct,
        bool reset = false, string? deviceId = null, bool statusOnly = false)
    {
        if (runtime && (reset || (!statusOnly && (deviceId == null || binding == null))))
            throw new UnauthorizedAccessException();
        await using var owned = scopedConnection == null ? new SqlConnection(connectionString) : null;
        var connection = owned ?? scopedConnection!;
        if (owned != null) await owned.OpenAsync(ct);
        await using var transaction = (SqlTransaction)await connection.BeginTransactionAsync(ct);
        var learnerLock = reset ? "XLOCK, HOLDLOCK" : serialize ? "UPDLOCK, HOLDLOCK" : "HOLDLOCK";
        // Reset covers the whole account, even after its last unenrolment.
        var target = reset ? "dbo.Learner" : "dbo.LearnerEnrolment";
        var courseFilter = reset ? "" : "AND CourseId = @course AND LanguageTag = @language";
        using var resolve = new SqlCommand(runtime ? "dbo.ResolveLearnerJournal" : $"""
            IF NOT EXISTS (SELECT 1 FROM dbo.LearnerMigration WITH (HOLDLOCK)
                WHERE VersionNumber = 2 AND RetiredAt IS NULL)
                THROW 51020, 'Journal migration is inactive.', 1;
            IF EXISTS (SELECT 1 FROM dbo.LearnerMigration WITH (HOLDLOCK)
                WHERE VersionNumber IN (4, 5) AND RetiredAt IS NOT NULL)
                THROW 51023, 'Journal migration is inactive.', 1;
            DECLARE @id uniqueidentifier;
            SELECT @id = LearnerId FROM dbo.LearnerIdentity WITH (HOLDLOCK)
            WHERE IssuerBytes = CONVERT(varbinary(768), @issuer)
              AND SubjectBytes = CONVERT(varbinary(510), @subject);
            SELECT @id = LearnerId FROM dbo.Learner WITH ({learnerLock})
            WHERE LearnerId = @id;
            SELECT LearnerId, (SELECT COUNT(*) FROM dbo.LearnerMigration WITH (HOLDLOCK)
                WHERE VersionNumber = 4), (SELECT COUNT(*) FROM dbo.LearnerMigration WITH (HOLDLOCK)
                WHERE VersionNumber = 5) FROM {target} WITH (HOLDLOCK)
            WHERE LearnerId = @id {courseFilter};
            """, connection, transaction);
        if (runtime) resolve.CommandType = CommandType.StoredProcedure;
        resolve.Parameters.Add("@issuer", SqlDbType.NVarChar, 384).Value = issuer;
        resolve.Parameters.Add("@subject", SqlDbType.NVarChar, 255).Value = subject;
        AddCourse(resolve);
        Session session;
        await using (var row = await resolve.ExecuteReaderAsync(ct))
        {
            if (!await row.ReadAsync(ct)) throw new UnauthorizedAccessException();
            if (runtime)
            {
                session = new Session(this, transaction, row.GetGuid(0), resetsEnabled: true, bindingsEnabled: true);
                session.SetBoundary(row.GetInt64(1), row.GetInt64(2));
            }
            else
                session = new Session(this, transaction, row.GetGuid(0), row.GetInt32(1) == 1, row.GetInt32(2) == 1);
        }
        if (binding != null)
        {
            if (!session.BindingsEnabled) throw new InvalidOperationException("Device migration required.");
            if (binding.DeviceId != deviceId || session.Owner != binding.LearnerId) throw new UnauthorizedAccessException();
        }
        if (!runtime && session.ResetsEnabled) await session.LoadBoundary(ct);
        var result = await work(session);
        await transaction.CommitAsync(ct);
        return result;
    }

    private void AddCourse(SqlCommand command)
    {
        command.Parameters.Add("@course", SqlDbType.NVarChar, 64).Value = courseId;
        command.Parameters.Add("@language", SqlDbType.NVarChar, 35).Value = language;
    }

    private bool MatchesCourse(LearningEvent e) =>
        string.Equals(e.Language, language, StringComparison.OrdinalIgnoreCase) && e.CourseId == courseId;

    private const string Scope = "LearnerId = @owner AND LanguageTag = @language AND CourseId = @course";
    internal const string PageSql = $"""
        SELECT TOP (@take) ReceiptCursor, ReceivedAt, EventJson
        FROM dbo.LearnerEvent WHERE {Scope} AND ReceiptCursor > @after ORDER BY ReceiptCursor;
        """;

    private sealed partial class Session(SqlJournal journal, SqlTransaction transaction, Guid owner,
        bool resetsEnabled, bool bindingsEnabled)
    {
        public Guid Owner => owner;
        public bool ResetsEnabled => resetsEnabled;
        public bool BindingsEnabled => bindingsEnabled;
        public void SetBoundary(long generation, long boundary) => (Generation, Boundary) = (generation, boundary);

        public SqlCommand Command(string sql)
        {
            var command = new SqlCommand(sql, transaction.Connection, transaction);
            command.Parameters.Add("@owner", SqlDbType.UniqueIdentifier).Value = owner;
            journal.AddCourse(command);
            return command;
        }

        public async Task<long> LastCursor(CancellationToken ct)
        {
            using var query = Command($"SELECT ISNULL(MAX(ReceiptCursor), 0) FROM dbo.LearnerEvent WHERE {Scope}");
            return RelativeCursor((long)(await query.ExecuteScalarAsync(ct))!);
        }

        // Bind a restored document to its row. A valid snapshot copied from
        // another learner, course or cursor must never become live progress.
        private sealed record Projection(int Version, Guid Owner, string Language, string Course,
            long Cursor, JsonElement Progress);
        private static readonly JsonSerializerOptions Strict = new(JsonSerializerDefaults.Strict);

        public async Task<(long Cursor, CourseProgress Progress)> Load(bool snapshot, CancellationToken ct)
        {
            using var read = Command($"""
                SELECT ThroughCursor, ProgressJson FROM dbo.LearnerProjection
                WHERE {Scope} AND IsSnapshot = @snapshot;
                """);
            read.Parameters.Add("@snapshot", SqlDbType.Bit).Value = snapshot;
            await using var rows = await read.ExecuteReaderAsync(ct);
            if (!await rows.ReadAsync(ct)) return (0, new CourseProgress());
            const string error = "Invalid stored projection.";
            try
            {
                var p = JsonSerializer.Deserialize<Projection>(rows.GetString(1), Strict);
                if (p is not { Version: 1 } || p.Owner != owner || p.Language != journal.language ||
                    p.Course != journal.courseId || p.Cursor != rows.GetInt64(0))
                    throw new InvalidDataException(error);
                if (p.Cursor <= Boundary) throw new InvalidDataException(error);
                return (RelativeCursor(p.Cursor), CourseProgress.Restore(p.Progress.GetRawText()));
            }
            catch (JsonException) { throw new InvalidDataException(error); }
        }

        public async Task Save(long cursor, CourseProgress progress, CancellationToken ct, bool replaceSnapshot = false)
        {
            if (cursor == 0) return;
            cursor = AbsoluteCursor(cursor);
            using var save = Command($"""
                UPDATE dbo.LearnerProjection SET ThroughCursor = @cursor, ProgressJson = @json
                WHERE {Scope} AND IsSnapshot = 0;
                IF @@ROWCOUNT = 0
                    INSERT dbo.LearnerProjection (LearnerId, LanguageTag, CourseId, IsSnapshot, ThroughCursor, ProgressJson)
                    VALUES (@owner, @language, @course, 0, @cursor, @json);

                IF @replaceSnapshot = 1 OR @cursor - ISNULL((SELECT ThroughCursor FROM dbo.LearnerProjection
                    WHERE {Scope} AND IsSnapshot = 1), @boundary) >= @interval
                BEGIN
                    UPDATE dbo.LearnerProjection SET ThroughCursor = @cursor, ProgressJson = @json
                    WHERE {Scope} AND IsSnapshot = 1;
                    IF @@ROWCOUNT = 0
                        INSERT dbo.LearnerProjection (LearnerId, LanguageTag, CourseId, IsSnapshot, ThroughCursor, ProgressJson)
                        VALUES (@owner, @language, @course, 1, @cursor, @json);
                END;
                """);
            save.Parameters.Add("@cursor", SqlDbType.BigInt).Value = cursor;
            save.Parameters.Add("@replaceSnapshot", SqlDbType.Bit).Value = replaceSnapshot;
            save.Parameters.Add("@boundary", SqlDbType.BigInt).Value = Boundary;
            save.Parameters.Add("@interval", SqlDbType.Int).Value = SnapshotInterval;
            var projection = new Projection(1, owner, journal.language, journal.courseId, cursor,
                JsonSerializer.Deserialize<JsonElement>(progress.Snapshot()));
            save.Parameters.Add("@json", SqlDbType.NVarChar, -1).Value = JsonSerializer.Serialize(projection, Strict);
            await save.ExecuteNonQueryAsync(ct);
        }

        public async Task<EventPage> Page(long after, int limit, CancellationToken ct)
        {
            using var query = Command(PageSql);
            query.Parameters.Add("@take", SqlDbType.Int).Value = limit + 1;
            query.Parameters.Add("@after", SqlDbType.BigInt).Value = AbsoluteCursor(after);
            await using var rows = await query.ExecuteReaderAsync(ct);
            var page = new List<StoredEvent>();
            long next = after;
            while (await rows.ReadAsync(ct))
            {
                if (page.Count == limit) return new(page, next, true);
                var e = LearningEvent.Parse(rows.GetString(2));
                if (!journal.MatchesCourse(e) || rows.GetInt64(0) != AbsoluteCursor(++next))
                    throw new InvalidDataException("Invalid journal page.");
                page.Add(new(new(e.EventId, next, rows.GetInt64(1)), e));
            }
            return new(page, next, false);
        }
    }

    public Task RegisterDeviceAsync(string deviceId, CancellationToken ct = default)
    {
        LearningEvent.RequireId(deviceId);
        return RunAsync(true, async session =>
        {
            await RequireLegacyWriter(session, ct);
            return await RegisterDeviceRow(session, deviceId, ct);
        }, ct);
    }

    public Task<IReadOnlyList<EventReceipt>> AppendAsync(string deviceId, IReadOnlyList<LearningEvent> batch,
        CancellationToken ct = default) => AppendCore(deviceId, batch, null, ct);

    private Task<IReadOnlyList<EventReceipt>> AppendCore(string deviceId, IReadOnlyList<LearningEvent> batch,
        SyncRequest? sync, CancellationToken ct)
    {
        LearningEvent.RequireId(deviceId);
        if (batch.Count > PageSize || (batch.Count == 0 && sync?.Seed == null)) throw new ArgumentOutOfRangeException(nameof(batch));
        var input = batch.ToArray();
        var unique = new Dictionary<string, LearningEvent>(StringComparer.Ordinal);
        foreach (var e in input)
        {
            if (e.DeviceId != deviceId || !MatchesCourse(e))
                throw new ArgumentException("Event outside this partition.");
            if (!unique.TryAdd(e.EventId, e) && unique[e.EventId].CanonicalJson != e.CanonicalJson)
                throw new JournalConflictException();
        }

        return RunAsync<IReadOnlyList<EventReceipt>>(true, async session =>
        {
            GuestSeed? priorSeed = null;
            if (sync == null) await RequireLegacyWriter(session, ct);
            else
            {
                await CheckDevice(session, deviceId, sync.Generation, ct, write: true);
                priorSeed = await LoadSeed(session, ct);
                if (sync.Seed != null && priorSeed != null && priorSeed.CanonicalJson() != sync.Seed.CanonicalJson())
                    throw new JournalConflictException();
            }
            var receipts = new Dictionary<string, EventReceipt>(StringComparer.Ordinal);
            using var prior = session.Command("""
                IF NOT EXISTS (SELECT 1 FROM dbo.LearnerDevice WHERE LearnerId = @owner AND DeviceId = @device)
                    THROW 51022, 'Unregistered device.', 1;
                SELECT e.EventId, e.ReceiptCursor, e.ReceivedAt, e.EventJson
                FROM OPENJSON(@ids) ids JOIN dbo.LearnerEvent e
                  ON e.LearnerId = @owner AND e.EventId = CONVERT(nvarchar(160), ids.[value]) COLLATE Latin1_General_100_BIN2;
                """);
            prior.Parameters.Add("@device", SqlDbType.NVarChar, 160).Value = deviceId;
            prior.Parameters.Add("@ids", SqlDbType.NVarChar, -1).Value = JsonSerializer.Serialize(unique.Keys);
            try
            {
                await using var rows = await prior.ExecuteReaderAsync(ct);
                while (await rows.ReadAsync(ct))
                {
                    var id = rows.GetString(0);
                    var cursor = rows.GetInt64(1);
                    if (cursor <= session.Boundary || unique[id].CanonicalJson != rows.GetString(3))
                        throw new JournalConflictException();
                    receipts.Add(id, new(id, session.RelativeCursor(cursor), rows.GetInt64(2)));
                }
            }
            catch (SqlException ex) when (ex.Number == 51022) { throw new UnauthorizedAccessException(); }

            // Retried receipts can be older than the current cursor. Only a
            // genuinely new event or first summary requires an exact match.
            var addSeed = sync?.Seed != null && priorSeed == null;
            var changed = receipts.Count < unique.Count || addSeed;
            var last = await session.LastCursor(ct);
            if (sync != null && (sync.After > last || (changed && sync.After != last)))
                throw new JournalStaleException();

            if (changed)
            {
                var (cursor, progress) = await session.Load(false, ct);
                if (cursor != last) throw new InvalidDataException("Rebuild the course first.");
                long received = DateTimeOffset.UtcNow.ToUnixTimeMilliseconds();
                var pending = new List<string>();
                foreach (var e in input)
                {
                    if (receipts.ContainsKey(e.EventId)) continue;
                    receipts.Add(e.EventId, new(e.EventId, checked(cursor + pending.Count + 1), received));
                    pending.Add(e.CanonicalJson);
                    progress.Apply(e);
                }

                // The array ordinal assigns each durable receipt, independently
                // of execution order, device sequence gaps and occurrence time.
                using var append = session.Command("""
                    INSERT dbo.LearnerEvent (LearnerId, LanguageTag, CourseId, ReceiptCursor, ReceivedAt,
                        EventId, DeviceId, Revision, OccurredAt, DeviceSequence, EventJson)
                    SELECT @owner, @language, @course, @cursor + CONVERT(int, [key]) + 1, @received,
                        JSON_VALUE([value], '$.eventId'), @device, JSON_VALUE([value], '$.revision'),
                        JSON_VALUE([value], '$.occurredAt'), JSON_VALUE([value], '$.sequence'), [value]
                    FROM OPENJSON(@batch);
                    """);
                append.Parameters.Add("@cursor", SqlDbType.BigInt).Value = session.AbsoluteCursor(cursor);
                append.Parameters.Add("@received", SqlDbType.BigInt).Value = received;
                append.Parameters.Add("@device", SqlDbType.NVarChar, 160).Value = deviceId;
                append.Parameters.Add("@batch", SqlDbType.NVarChar, -1).Value = JsonSerializer.Serialize(pending);
                if (pending.Count != 0)
                {
                    await append.ExecuteNonQueryAsync(ct);
                    await session.Save(cursor + pending.Count, progress, ct);
                }

                // The snapshot remains purely event-derived. Check the combined
                // result in this transaction, even on a summary-only import.
                if ((priorSeed ?? sync?.Seed) is { } seed)
                {
                    try { progress.ApplySeed(seed); }
                    catch (InvalidDataException) { throw new ArgumentException("Invalid combined progress."); }
                    if (addSeed) await SaveSeed(session, deviceId, seed, ct);
                }
            }
            return input.Select(e => receipts[e.EventId]).ToArray();
        }, ct, deviceId: sync == null ? null : deviceId);
    }

    public Task<EventPage> PullAsync(long after = 0, int limit = 100, CancellationToken ct = default)
    {
        if (after < 0) throw new ArgumentOutOfRangeException(nameof(after));
        if (limit is < 1 or > PageSize) throw new ArgumentOutOfRangeException(nameof(limit));
        return RunAsync(false, async session =>
        {
            if (after > await session.LastCursor(ct)) throw new ArgumentOutOfRangeException(nameof(after));
            return await session.Page(after, limit, ct);
        }, ct);
    }

    // Hold the writer lock across both reads. Otherwise a concurrent append
    // can change the head after we read a perfectly good projection.
    public Task<CourseProgress> ProgressAsync(CancellationToken ct = default) =>
        RunAsync(true, async session =>
        {
            var (cursor, progress) = await session.Load(false, ct);
            if (cursor != await session.LastCursor(ct))
                throw new InvalidDataException("Rebuild the course first.");
            return progress;
        }, ct);

    public Task<int> RebuildAsync(bool fromStart = false, CancellationToken ct = default) =>
        RunAsync(true, async session =>
        {
            var (cursor, progress) = fromStart ? (0L, new CourseProgress()) : await session.Load(true, ct);
            var start = cursor;
            EventPage page;
            do
            {
                page = await session.Page(cursor, PageSize, ct);
                foreach (var item in page.Events) progress.Apply(item.Event);
                cursor = page.NextCursor;
            } while (page.HasMore);
            if (cursor != await session.LastCursor(ct)) throw new InvalidDataException("Incomplete journal.");
            await session.Save(cursor, progress, ct, replaceSnapshot: fromStart);
            return checked((int)(cursor - start));
        }, ct);
}
