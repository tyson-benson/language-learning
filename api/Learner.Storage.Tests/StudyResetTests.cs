using System.Text.Json;
using System.Text.Json.Nodes;
using Microsoft.Data.SqlClient;
using Xunit;

namespace Learner.Storage.Tests;

public class StudyResetTests
{
    private const string Phone = "11-22", Laptop = "33-44", Fresh = "55-66";
    private static SqlJournal Open(LocalDatabase db, string subject = "Alice") =>
        new(db.ConnectionString, "issuer-A", subject, "ja", "ja-aobane");

    private static GuestSeed Summary() => new($"guest:{Phone}:0", ["B01-E01-S001"], [], 7);

    private static LearningEvent Active(string deviceId, string eventId, int durationMs = 1000,
        string language = "ja", string courseId = "ja-aobane") =>
        LearningEvent.Parse(JsonSerializer.Serialize(new
        {
            version = 1, type = "active", eventId, sequence = 1, deviceId, occurredAt = 1000,
            language, courseId, revision = "edition-1", sessionId = "B01-E01-S009", durationMs
        }));

    [Fact]
    public async Task ResetCoversEveryCourseAndInvalidatesOnlyThisLearnersProfileRevision()
    {
        var ct = TestContext.Current.CancellationToken;
        await using var db = await LocalDatabase.CreateAsync();
        await db.MigrateAsync("003-sync.up.sql");
        var profiles = new SqlProfiles(db.ConnectionString);
        var before = await profiles.GetAsync("issuer-A", "Alice", ct);
        var untouched = await profiles.GetAsync("issuer-A", "alice", ct);
        var japanese = Open(db);
        var chinese = new SqlJournal(db.ConnectionString, "issuer-A", "Alice", "zh", "zh-market");
        var neighbour = Open(db, "alice");
        foreach (var journal in new[] { japanese, neighbour })
        {
            await journal.RegisterSyncDeviceAsync(Phone, 1, ct);
            await journal.PushAsync(Phone, 1, 0, [Active(Phone, "first")], Summary(), ct);
            Assert.Equal(1, await journal.RebuildAsync(fromStart: true, ct));
        }
        await chinese.RegisterSyncDeviceAsync(Laptop, 1, ct);
        await chinese.PushAsync(Laptop, 1, 0, [Active(Laptop, "market", 300, "zh", "zh-market")], null, ct);

        await db.MigrateAsync("004-reset.up.sql");
        await db.MigrateAsync("004-reset.up.sql");
        Assert.Equal(7, (await japanese.SyncProgressAsync(Phone, 1, ct)).ReviewCount);
        Assert.Equal(2, await japanese.ResetStudyAsync(1, ct));

        var after = await profiles.GetAsync("issuer-A", "Alice", ct);
        Assert.Equal(before.LearnerId, after.LearnerId);
        Assert.NotEqual(before.ETag, after.ETag);
        var expected = JsonNode.Parse(before.Json!)!;
        foreach (var seat in expected["enrolments"]!.AsArray()) seat!["resume"] = null;
        Assert.True(JsonNode.DeepEquals(expected, JsonNode.Parse(after.Json!)!));
        Assert.Null(await profiles.ReplaceAsync("issuer-A", "Alice", before.ETag, before.Json!, ct));
        Assert.Equal(untouched, await profiles.GetAsync("issuer-A", "alice", ct));
        Assert.Equal(7, (await neighbour.SyncProgressAsync(Phone, 1, ct)).ReviewCount);
        Assert.Equal(1000, (await neighbour.ProgressAsync(ct)).ActiveMs);

        await Assert.ThrowsAsync<DeviceRetiredException>(() => chinese.ReadSyncAsync(Laptop, 1, 0, 1, ct));
        foreach (var journal in new[] { japanese, chinese })
        {
            Assert.Equal(before.LearnerId, await journal.RegisterSyncDeviceAsync(Fresh, 2, ct));
            var empty = await journal.ReadSyncAsync(Fresh, 2, 0, 64, ct);
            Assert.Null(empty.Seed);
            Assert.Empty(empty.Page.Events);
            Assert.Equal(0, empty.Page.NextCursor);
            Assert.Equal(0, await journal.RebuildAsync(ct: ct));
            Assert.Equal(0, await journal.RebuildAsync(fromStart: true, ct));
            Assert.Empty((await journal.PullAsync(ct: ct)).Events);
            var progress = await journal.SyncProgressAsync(Fresh, 2, ct);
            Assert.Null(progress.ActiveMs);
            Assert.Equal(0, progress.ReviewCount);
            Assert.False(progress.Completed("B01-E01-S001"));
        }
    }

    [Fact]
    public async Task RemovingTheLastEnrolmentCannotHideAnOldCourseFromReset()
    {
        var ct = TestContext.Current.CancellationToken;
        await using var db = await LocalDatabase.CreateAsync();
        await db.MigrateAsync("003-sync.up.sql");
        await db.MigrateAsync("004-reset.up.sql");
        var journal = Open(db);
        await journal.RegisterSyncDeviceAsync(Phone, 1, ct);
        await journal.PushAsync(Phone, 1, 0, [Active(Phone, "prior")], Summary(), ct);
        var profiles = new SqlProfiles(db.ConnectionString);
        var profile = await profiles.GetAsync("issuer-A", "Alice", ct);
        var document = JsonNode.Parse(profile.Json!)!;
        document["enrolments"] = new JsonArray();
        Assert.NotNull(await profiles.ReplaceAsync("issuer-A", "Alice", profile.ETag, document.ToJsonString(), ct));
        await Assert.ThrowsAsync<UnauthorizedAccessException>(() => journal.ReadSyncAsync(Phone, 1, 0, 64, ct));
        Assert.Equal(2, await journal.ResetStudyAsync(1, ct));
        await db.EnrolAsync("Alice");
        await journal.RegisterSyncDeviceAsync(Fresh, 2, ct);
        var restored = await journal.ReadSyncAsync(Fresh, 2, 0, 64, ct);
        Assert.Empty(restored.Page.Events);
        Assert.Null(restored.Seed);
        var otherCourse = new SqlJournal(db.ConnectionString, "issuer-A", "Alice", "ja", "ja-other");
        await Assert.ThrowsAsync<DeviceRetiredException>(() => otherCourse.RegisterSyncDeviceAsync(Phone, 2, ct));
    }

    [Fact]
    public async Task OldDevicesAndEventIdsStayRetiredAcrossRollbackAndNewReceiptsStartAtOne()
    {
        var ct = TestContext.Current.CancellationToken;
        await using var db = await LocalDatabase.CreateAsync();
        await db.MigrateAsync("003-sync.up.sql");
        await db.MigrateAsync("004-reset.up.sql");
        var journal = Open(db);
        var owner = await journal.RegisterSyncDeviceAsync(Phone, 1, ct);
        await journal.PushAsync(Phone, 1, 0, [Active(Phone, "old")], Summary(), ct);
        Assert.Equal(2, await journal.ResetStudyAsync(1, ct));
        await db.MigrateAsync("004-reset.down.sql");
        await Assert.ThrowsAsync<SqlException>(() => db.MigrateAsync("003-sync.up.sql"));
        await Assert.ThrowsAsync<SqlException>(() => journal.RegisterSyncDeviceAsync(Fresh, 2, ct));
        await db.MigrateAsync("004-reset.up.sql");

        var retired = await Assert.ThrowsAsync<DeviceRetiredException>(() => Open(db).RegisterSyncDeviceAsync(Phone, 1, ct));
        Assert.Equal(owner, retired.Owner);
        await Assert.ThrowsAsync<DeviceRetiredException>(() => journal.RegisterSyncDeviceAsync(Phone, 2, ct));
        await Assert.ThrowsAsync<DeviceRetiredException>(() => journal.PushAsync(Phone, 1, 0, [Active(Phone, "old")], Summary(), ct));
        await Assert.ThrowsAsync<DeviceRetiredException>(() => journal.RegisterSyncDeviceAsync(Laptop, 1, ct));
        await Assert.ThrowsAsync<JournalStaleException>(() => journal.RegisterSyncDeviceAsync(Fresh, 3, ct));
        await Assert.ThrowsAsync<JournalStaleException>(() => journal.ResetStudyAsync(1, ct));
        await journal.RegisterSyncDeviceAsync(Fresh, 2, ct);
        await Assert.ThrowsAsync<JournalConflictException>(() => journal.PushAsync(Fresh, 2, 0, [Active(Fresh, "old")], null, ct));
        var fresh = Active(Fresh, "new", 250);
        var receipt = Assert.Single(await journal.PushAsync(Fresh, 2, 0, [fresh], null, ct));
        Assert.Equal(1, receipt.Cursor);
        Assert.Equal(1, await journal.RebuildAsync(fromStart: true, ct));
        Assert.Equal(0, await journal.RebuildAsync(ct: ct));
        Assert.Equal(250, (await journal.ProgressAsync(ct)).ActiveMs);
        Assert.Equal(receipt, Assert.Single(await Open(db).PushAsync(Fresh, 2, 0, [fresh], null, ct)));
        Assert.Equal(3, await journal.ResetStudyAsync(2, ct));
        Assert.Empty((await journal.PullAsync(ct: ct)).Events);
    }

    [Fact]
    public async Task FailedResetKeepsTheProfileSummaryDeviceAndReceiptTogether()
    {
        var ct = TestContext.Current.CancellationToken;
        await using var db = await LocalDatabase.CreateAsync();
        await db.MigrateAsync("003-sync.up.sql");
        await db.MigrateAsync("004-reset.up.sql");
        var journal = Open(db);
        var profiles = new SqlProfiles(db.ConnectionString);
        var original = await profiles.GetAsync("issuer-A", "Alice", ct);
        await journal.RegisterSyncDeviceAsync(Phone, 1, ct);
        var receipt = Assert.Single(await journal.PushAsync(Phone, 1, 0, [Active(Phone, "first")], Summary(), ct));
        await db.ExecuteAsync("""
            CREATE TRIGGER dbo.InterruptStudyReset ON dbo.Learner AFTER UPDATE AS
            BEGIN
                THROW 51099, 'Interrupted reset.', 1;
            END;
            """);
        await Assert.ThrowsAsync<SqlException>(() => journal.ResetStudyAsync(1, ct));
        await db.ExecuteAsync("DROP TRIGGER dbo.InterruptStudyReset");
        Assert.Equal(original, await profiles.GetAsync("issuer-A", "Alice", ct));
        var view = await Open(db).ReadSyncAsync(Phone, 1, 0, 64, ct);
        Assert.Equal(Summary().CanonicalJson(), view.Seed?.CanonicalJson());
        Assert.Equal(receipt, Assert.Single(view.Page.Events).Receipt);
        Assert.Equal(1000, (await journal.SyncProgressAsync(Phone, 1, ct)).ActiveMs);
        Assert.Equal(2, await journal.ResetStudyAsync(1, ct));
    }

    [Fact]
    public async Task RacingResetsAdvanceOnceAndAnOverlappingUploadCannotSurvive()
    {
        var ct = TestContext.Current.CancellationToken;
        await using var db = await LocalDatabase.CreateAsync();
        await db.MigrateAsync("003-sync.up.sql");
        await db.MigrateAsync("004-reset.up.sql");
        var journal = Open(db);
        await journal.RegisterSyncDeviceAsync(Phone, 1, ct);
        async Task<long?> Reset()
        {
            try { return await Open(db).ResetStudyAsync(1, ct); }
            catch (JournalStaleException) { return null; }
        }
        async Task Upload()
        {
            try { await Open(db).PushAsync(Phone, 1, 0, [Active(Phone, "overlap")], Summary(), ct); }
            catch (DeviceRetiredException) { } // The reset acquired the learner lock first.
        }
        var upload = Upload();
        var resets = await Task.WhenAll(Reset(), Reset());
        await upload;
        Assert.Equal(2, Assert.Single(resets.OfType<long>()));
        await journal.RegisterSyncDeviceAsync(Fresh, 2, ct);
        var empty = await journal.ReadSyncAsync(Fresh, 2, 0, 64, ct);
        Assert.Empty(empty.Page.Events);
        Assert.Null(empty.Seed);
    }

    [Fact]
    public async Task LedgerFailureBlocksTheResetAndLaterFailureRollsBackBothDatabases()
    {
        var ct = TestContext.Current.CancellationToken;
        await using var db = await LocalDatabase.CreateAsync();
        await db.MigrateAsync("003-sync.up.sql");
        await db.MigrateAsync("004-reset.up.sql");
        var journal = Open(db);
        var owner = await journal.RegisterSyncDeviceAsync(Phone, 1, ct);
        // Attach after a reset to verify the initial copy as well as new receipts.
        Assert.Equal(2, await journal.ResetStudyAsync(1, ct));
        await using var ledger = await db.AttachResetLedgerAsync();
        Assert.Equal(2, await ledger.ReadResetGenerationAsync(owner, ct));
        await journal.RegisterSyncDeviceAsync(Fresh, 2, ct);
        await journal.PushAsync(Fresh, 2, 0, [Active(Fresh, "retained")], null, ct);

        await ledger.WhileOfflineAsync(async () =>
        {
            await Assert.ThrowsAsync<SqlException>(() => journal.ResetStudyAsync(2, ct));
        });
        Assert.Equal(1000, (await journal.SyncProgressAsync(Fresh, 2, ct)).ActiveMs);
        await db.ExecuteAsync("""
            CREATE TRIGGER dbo.InterruptAfterReceipt ON dbo.Learner AFTER UPDATE AS
            BEGIN
                THROW 51099, 'Stop after the companion insert.', 1;
            END;
            """);
        await Assert.ThrowsAsync<SqlException>(() => journal.ResetStudyAsync(2, ct));
        await db.ExecuteAsync("DROP TRIGGER dbo.InterruptAfterReceipt");
        Assert.Equal(2, await ledger.ReadResetGenerationAsync(owner, ct));
        Assert.Equal(1000, (await journal.SyncProgressAsync(Fresh, 2, ct)).ActiveMs);
        Assert.Equal(3, await journal.ResetStudyAsync(2, ct));
        await Assert.ThrowsAsync<SqlException>(() => ledger.ExecuteAsync("DELETE FROM dbo.ResetReceipt"));
        await Assert.ThrowsAsync<SqlException>(() => ledger.ExecuteAsync("UPDATE dbo.ResetReceipt SET Generation = 4 WHERE Generation = 3"));
        Assert.Equal(3, await ledger.ReadResetGenerationAsync(owner, ct));
        // Simulate damage to the companion database. A later receipt alone
        // cannot make a history with a missing generation safe to use.
        await ledger.ExecuteAsync("""
            INSERT dbo.ResetReceipt (LearnerId, Generation)
            SELECT LearnerId, 5 FROM dbo.ResetReceipt WHERE Generation = 3;
            """);
        await Assert.ThrowsAsync<InvalidDataException>(() => ledger.ReadResetGenerationAsync(owner, ct));
    }

    [Fact]
    public async Task RestoreAnOlderBackupInIsolationAndReapplyTheLatestResetBeforeServing()
    {
        var ct = TestContext.Current.CancellationToken;
        await using var db = await LocalDatabase.CreateAsync();
        await db.MigrateAsync("003-sync.up.sql");
        await db.MigrateAsync("004-reset.up.sql");
        var live = Open(db);
        var owner = await live.RegisterSyncDeviceAsync(Phone, 1, ct);
        await live.PushAsync(Phone, 1, 0, [Active(Phone, "removed")], Summary(), ct);
        Assert.Equal(1, await live.RebuildAsync(fromStart: true, ct));
        var neighbour = Open(db, "alice");
        await neighbour.RegisterSyncDeviceAsync(Phone, 1, ct);
        await neighbour.PushAsync(Phone, 1, 0, [Active(Phone, "untouched")], null, ct);

        await using var ledger = await db.AttachResetLedgerAsync();
        await db.RestoreCopyAsync(async () =>
        {
            Assert.Equal(2, await live.ResetStudyAsync(1, ct));
            var current = await live.ResetStudyAsync(2, ct);
            await live.RegisterSyncDeviceAsync(Fresh, current, ct);
            await live.PushAsync(Fresh, current, 0, [Active(Fresh, "after-backup", 500)], null, ct);
        }, async copy =>
        {
            var restored = Open(copy);
            Assert.Equal(1000, (await restored.ProgressAsync(ct)).ActiveMs);
            var checkpoint = await ledger.ReadResetGenerationAsync(owner, ct);
            Assert.Equal(3, checkpoint);
            await Assert.ThrowsAsync<JournalStaleException>(() => restored.RegisterSyncDeviceAsync(Fresh, checkpoint, ct));
            await Assert.ThrowsAsync<InvalidDataException>(() =>
                ledger.ReconcileFromLedgerAsync(restored, Guid.NewGuid(), ct));
            await Assert.ThrowsAsync<UnauthorizedAccessException>(() =>
                ledger.ReconcileFromLedgerAsync(Open(copy, "alice"), owner, ct));
            Assert.Equal(3, await ledger.ReconcileFromLedgerAsync(restored, owner, ct));
            await Assert.ThrowsAsync<DeviceRetiredException>(() => restored.RegisterSyncDeviceAsync(Phone, 1, ct));
            Assert.Equal(0, await restored.RebuildAsync(fromStart: true, ct));
            await restored.RegisterSyncDeviceAsync(Fresh, checkpoint, ct);
            var empty = await restored.ReadSyncAsync(Fresh, checkpoint, 0, 64, ct);
            Assert.Empty(empty.Page.Events);
            Assert.Null(empty.Seed);
            Assert.Equal(1000, (await Open(copy, "alice").ProgressAsync(ct)).ActiveMs);
            var newWork = Active(Fresh, "recovered", 300);
            await restored.PushAsync(Fresh, checkpoint, 0, [newWork], null, ct);
            Assert.Equal(3, await ledger.ReconcileFromLedgerAsync(restored, owner, ct));
            // The restored database cannot create a reset on the live learner.
            await Assert.ThrowsAsync<SqlException>(() => restored.ResetStudyAsync(checkpoint, ct));
            Assert.Equal(3, await ledger.ReadResetGenerationAsync(owner, ct));
            Assert.Equal(300, (await restored.ProgressAsync(ct)).ActiveMs);
        });
        Assert.Equal(500, (await live.ProgressAsync(ct)).ActiveMs);
    }
}
