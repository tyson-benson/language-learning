using System.Data;
using System.Security.Cryptography;
using Microsoft.Data.SqlClient;
using Xunit;

namespace Learner.Storage.Tests;

public class JournalRoleTests
{
    private const string Device = "11-22";
    private const string Up = "007-journal-role.up.sql", Down = "007-journal-role.down.sql";

    private static SqlJournal Open(SqlConnection worker, DeviceBinding? binding = null, string subject = "Alice",
        string course = "ja-aobane") => SqlJournal.ForRuntime(worker, "issuer-A", subject, "ja", course, binding);

    private static DeviceBinding NewKey(Guid owner)
    {
        using var key = ECDsa.Create(ECCurve.NamedCurves.nistP256);
        return new(owner, Device, Convert.ToBase64String(key.ExportSubjectPublicKeyInfo()));
    }

    private static LearningEvent Active(int sequence) => LearningEvent.Parse($$"""
        {"version":1,"type":"active","deviceId":"11-22","eventId":"11-22:{{sequence}}","sequence":{{sequence}},
         "occurredAt":1000,"language":"ja","courseId":"ja-aobane","revision":"first",
         "sessionId":"B01-E01-S009","durationMs":100}
        """);

    [Fact]
    public async Task HostedJournalRefusesUnboundReadsAndMaintenanceBeforeOpeningSql()
    {
        var ct = TestContext.Current.CancellationToken;
        var journal = SqlJournal.ForRuntime("", "issuer-A", "Alice", "ja", "ja-aobane");
        await Assert.ThrowsAsync<UnauthorizedAccessException>(() => journal.ReadSyncAsync(Device, 1, 0, 1, ct));
        await Assert.ThrowsAsync<UnauthorizedAccessException>(() => journal.SyncProgressAsync(Device, 1, ct));
        await Assert.ThrowsAsync<UnauthorizedAccessException>(() => journal.RegisterSyncDeviceAsync(Device, 1, ct));
        await Assert.ThrowsAsync<UnauthorizedAccessException>(() => journal.PullAsync(ct: ct));
        await Assert.ThrowsAsync<UnauthorizedAccessException>(() => journal.ResetStudyAsync(1, ct));
        await Assert.ThrowsAsync<UnauthorizedAccessException>(() => journal.RebuildAsync(ct: ct));
        await Assert.ThrowsAsync<UnauthorizedAccessException>(() => journal.AppendAsync(Device, [Active(1)], ct));
    }

    private static async Task Impersonate(SqlConnection worker, CancellationToken ct)
    {
        await worker.OpenAsync(ct);
        using var command = new SqlCommand("EXECUTE AS USER = 'Worker';", worker);
        await command.ExecuteNonQueryAsync(ct);
        command.CommandText = "SELECT USER_NAME();";
        Assert.Equal("Worker", await command.ExecuteScalarAsync(ct));
    }

    private static async Task CheckPermissions(SqlConnection worker, CancellationToken ct)
    {
        using var command = worker.CreateCommand();
        foreach (var table in new[] { "Learner", "LearnerIdentity", "LearnerProfile", "LearnerEnrolment",
            "LearnerLanguage", "LearnerMigration", "LearnerStudyReset", "LearnerStudyBoundary", "LearnerDeviceSession", "LearnerWord" })
        {
            command.CommandText = $"SELECT TOP (1) * FROM dbo.{table};";
            var error = await Assert.ThrowsAsync<SqlException>(() => command.ExecuteReaderAsync(ct));
            Assert.Equal(229, error.Number);
        }
        foreach (var statement in new[] {
            "UPDATE dbo.LearnerSyncDevice SET RetiredAt = NULL",
            "UPDATE dbo.LearnerDeviceKey SET PublicKey = 0x00",
            "UPDATE dbo.LearnerProjection SET IsSnapshot = 1",
            "UPDATE dbo.LearnerEvent SET ReceivedAt = 1",
            "DELETE dbo.LearnerWord", "DELETE dbo.LearnerProjection", "DELETE dbo.LearnerGuestSeed", "DELETE dbo.LearnerEvent" })
        {
            command.CommandText = statement + " WHERE 1 = 0;";
            var error = await Assert.ThrowsAsync<SqlException>(() => command.ExecuteNonQueryAsync(ct));
            Assert.Contains(error.Number, new[] { 229, 230 }); // Object or column permission denied.
        }
    }

    private static async Task CheckSessions(SqlConnection worker, Guid owner, CancellationToken ct)
    {
        using var command = new SqlCommand("""
            EXEC dbo.IssueLearnerDeviceSession @TokenHash=0x01, @TargetHash=0x02, @Owner=@owner, @Device=N'11-22', @Key=NULL;
            EXEC dbo.ReadLearnerDeviceSession @TokenHash=0x01, @TargetHash=0x02, @Challenge=1;
            """, worker);
        command.Parameters.Add("@owner", SqlDbType.UniqueIdentifier).Value = owner;
        Assert.Equal(owner, await command.ExecuteScalarAsync(ct));
        command.CommandText = "EXEC dbo.ReadLearnerDeviceSession @TokenHash=0x01, @TargetHash=0x02, @Challenge=1;";
        Assert.Null(await command.ExecuteScalarAsync(ct));
    }

    [Fact]
    public async Task RestrictedWorkerCanSyncAndRetireButRollbackRevokesOnlyJournalAccess()
    {
        var ct = TestContext.Current.CancellationToken;
        await using var db = await LocalDatabase.CreateAsync();
        await db.MigrateAsync("003-sync.up.sql");
        await db.MigrateAsync("004-reset.up.sql");
        await db.MigrateAsync("005-devices.up.sql");
        await Assert.ThrowsAsync<SqlException>(() => db.MigrateAsync(Up));
        await db.MigrateAsync("006-sessions.up.sql");
        await db.MigrateAsync(Up);
        await db.MigrateAsync(Up);
        await db.MigrateAsync("008-words.up.sql");
        await db.ExecuteAsync("""
            IF EXISTS (SELECT 1 FROM sys.database_role_members
                       WHERE role_principal_id = DATABASE_PRINCIPAL_ID(N'LearnerJournalRuntime'))
                THROW 51001, 'The journal role should start empty.', 1;
            CREATE USER Worker WITHOUT LOGIN;
            ALTER ROLE LearnerJournalRuntime ADD MEMBER Worker;
            GRANT EXECUTE ON OBJECT::dbo.LearnerProfileV1 TO Worker;
            """);

        DeviceBinding key;
        await using (var worker = new SqlConnection(db.ConnectionString))
        {
            await Impersonate(worker, ct);
            await CheckPermissions(worker, ct);
            var (owner, generation) = await Open(worker).DeviceStatusAsync(ct);
            Assert.Equal(1, generation);
            Assert.NotEqual(owner, (await Open(worker, subject: "alice").DeviceStatusAsync(ct)).LearnerId);
            await Assert.ThrowsAsync<UnauthorizedAccessException>(() => Open(worker, course: "missing").DeviceStatusAsync(ct));
            await CheckSessions(worker, owner, ct);

            key = NewKey(owner);
            var journal = Open(worker, key);
            Assert.Equal(owner, await journal.RegisterSyncDeviceAsync(Device, 1, ct));
            Assert.Equal(owner, await journal.RegisterSyncDeviceAsync(Device, 1, ct));
            await Assert.ThrowsAsync<UnauthorizedAccessException>(() =>
                Open(worker, NewKey(owner)).ReadSyncAsync(Device, 1, 0, 1, ct));
            await Assert.ThrowsAsync<UnauthorizedAccessException>(() =>
                Open(worker, key, "alice").RegisterSyncDeviceAsync(Device, 1, ct));

            var note = new WordChange(
                """learning.account.words.v1.ja:notes:["ja","こんにちは","phrase","こんにちは","@hello"]""",
                """{"notes":"station","tags":["greeting"],"archivedAt":0}""", 0);
            var written = await journal.ExchangeWordsAsync(Device, 1, 0, [note], ct);
            Assert.Equal(note.Value, Assert.Single(written.Items).Value);
            var other = Open(worker, key, course: "ja-other");
            Assert.Equal(owner, await other.RegisterSyncDeviceAsync(Device, 1, ct));
            var shared = await other.ExchangeWordsAsync(Device, 1, 0, [], ct);
            Assert.Equal(Assert.Single(written.Items), Assert.Single(shared.Items));

            var seed = new GuestSeed("guest:11-22:0", [], [], 7);
            var first = Assert.Single(await journal.PushAsync(Device, 1, 0, [Active(1)], seed, ct));
            Assert.Equal(first, Assert.Single(await journal.PushAsync(Device, 1, 0, [Active(1)], seed, ct)));
            var page = await journal.ReadSyncAsync(Device, 1, 0, 64, ct);
            Assert.Equal(first, Assert.Single(page.Page.Events).Receipt);
            Assert.Equal(seed.CanonicalJson(), page.Seed?.CanonicalJson());

            // Exercise both snapshot insert and replacement without DELETE permission.
            for (int after = 1; after < 2 * SqlJournal.SnapshotInterval;)
            {
                var count = 64 - after % 64;
                await journal.PushAsync(Device, 1, after, Enumerable.Range(after + 1, count).Select(Active).ToArray(), null, ct);
                after += count;
            }
            var progress = await journal.SyncProgressAsync(Device, 1, ct);
            Assert.Equal(2 * SqlJournal.SnapshotInterval * 100, progress.ActiveMs);
            Assert.Equal(7, progress.ReviewCount);
            await journal.RetireSyncDeviceAsync(Device, 1, ct);
        }

        await db.MigrateAsync("008-words.down.sql");
        await db.MigrateAsync(Down);
        await db.MigrateAsync(Down);
        await db.ExecuteAsync("""
            IF EXISTS (SELECT 1 FROM sys.database_permissions
                       WHERE grantee_principal_id = DATABASE_PRINCIPAL_ID(N'LearnerJournalRuntime'))
                THROW 51001, 'Unexpected residual permissions.', 1;
            """);
        await using (var worker = new SqlConnection(db.ConnectionString))
        {
            await Impersonate(worker, ct);
            using var permission = new SqlCommand("SELECT HAS_PERMS_BY_NAME('dbo.LearnerProfileV1', 'OBJECT', 'EXECUTE');", worker);
            Assert.Equal(1, await permission.ExecuteScalarAsync(ct));
            await Assert.ThrowsAsync<SqlException>(() => Open(worker).DeviceStatusAsync(ct));
        }
        // Even an owner connection must not fall back to the maintenance query.
        var admin = SqlJournal.ForRuntime(db.ConnectionString, "issuer-A", "Alice", "ja", "ja-aobane");
        var inactive = await Assert.ThrowsAsync<SqlException>(() => admin.DeviceStatusAsync(ct));
        Assert.Equal(51020, inactive.Number);

        await db.MigrateAsync(Up);
        await using var restored = new SqlConnection(db.ConnectionString);
        await Impersonate(restored, ct);
        await Assert.ThrowsAsync<DeviceRetiredException>(() => Open(restored, key).ReadSyncAsync(Device, 1, 0, 1, ct));
        var maintenance = new SqlJournal(db.ConnectionString, "issuer-A", "Alice", "ja", "ja-aobane");
        Assert.Equal(2, await maintenance.ResetStudyAsync(1, ct));
        Assert.Equal(2, (await Open(restored).DeviceStatusAsync(ct)).Generation);
        var fresh = Open(restored, NewKey(key.LearnerId) with { DeviceId = "33-44" });
        await fresh.RegisterSyncDeviceAsync("33-44", 2, ct);
        Assert.Empty((await fresh.ReadSyncAsync("33-44", 2, 0, 64, ct)).Page.Events);
    }
}
