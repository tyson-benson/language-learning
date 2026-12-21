using System.Text.Json;
using Microsoft.Data.SqlClient;
using Xunit;

namespace Learner.Storage.Tests;

public class SyncJournalTests
{
    private const string Phone = "12-34", Laptop = "56-78", Session = "B01-E01-S009";
    private const long Day = 86_400_000;
    private static SqlJournal Open(LocalDatabase db, string subject = "Alice") =>
        new(db.ConnectionString, "issuer-A", subject, "ja", "ja-aobane");

    private static GuestSeed Seed() =>
        new($"guest:{Phone}:0", ["B01-E01-S001"], [new(Session, "R001", 2, 0)], 7);

    private static LearningEvent Grade(string deviceId, int sequence = 1, int grade = 2) =>
        LearningEvent.Parse(JsonSerializer.Serialize(new
        {
            version = 1, type = "review", eventId = $"{deviceId}:{sequence}", sequence, deviceId,
            occurredAt = sequence * 1000, language = "ja", courseId = "ja-aobane", revision = "edition-1",
            sessionId = Session, cardId = "R001", grade, stage = 1, dueAt = sequence * 1000 + Day
        }));

    [Fact]
    public async Task LateGuestSummaryChangesTheScheduleWithoutInventingAReceipt()
    {
        var ct = TestContext.Current.CancellationToken;
        await using var db = await LocalDatabase.CreateAsync();
        await db.MigrateAsync("003-sync.up.sql");
        var journal = Open(db);
        await journal.RegisterSyncDeviceAsync(Phone, 1, ct);
        await journal.RegisterSyncDeviceAsync(Laptop, 1, ct);
        var first = Assert.Single(await journal.PushAsync(Laptop, 1, 0, [Grade(Laptop)], null, ct));
        Assert.Equal(1, await journal.RebuildAsync(fromStart: true, ct));
        Assert.Equal(1, (await journal.SyncProgressAsync(Laptop, 1, ct)).ReviewCount);

        await Assert.ThrowsAsync<JournalStaleException>(() => journal.PushAsync(Phone, 1, 0, [], Seed(), ct));
        Assert.Null((await journal.ReadSyncAsync(Laptop, 1, first.Cursor, 1, ct)).Seed);
        Assert.Empty(await journal.PushAsync(Phone, 1, first.Cursor, [], Seed(), ct));
        Assert.Empty(await Open(db).PushAsync(Phone, 1, first.Cursor, [], Seed(), ct));
        var tail = await journal.ReadSyncAsync(Laptop, 1, first.Cursor, 1, ct);
        Assert.Empty(tail.Page.Events);
        Assert.Equal(first.Cursor, tail.Page.NextCursor);
        Assert.Equal(Seed().CanonicalJson(), tail.Seed?.CanonicalJson());
        Assert.Equal(0, await journal.RebuildAsync(ct: ct));
        var recovered = await Open(db).SyncProgressAsync(Laptop, 1, ct);
        Assert.True(recovered.Completed("B01-E01-S001"));
        Assert.Equal(8, recovered.ReviewCount);
        Assert.Equal(new CardSchedule(Session, "R001", first.EventId, 3, 1000 + 7 * Day),
            recovered.Review(Session, "R001"));
        await Assert.ThrowsAsync<JournalConflictException>(() =>
            journal.PushAsync(Phone, 1, first.Cursor, [Grade(Phone)], Seed() with { ReviewCount = 8 }, ct));
        Assert.Equal(first, Assert.Single((await journal.ReadSyncAsync(Phone, 1, 0, 64, ct)).Page.Events).Receipt);
    }

    [Fact]
    public async Task SummaryEvidenceAndProjectionCommitTogetherOrRollbackTogether()
    {
        var ct = TestContext.Current.CancellationToken;
        await using var db = await LocalDatabase.CreateAsync();
        await db.MigrateAsync("003-sync.up.sql");
        var journal = Open(db);
        await journal.RegisterSyncDeviceAsync(Phone, 1, ct);
        await Assert.ThrowsAsync<ArgumentException>(() =>
            journal.PushAsync(Phone, 1, 0, [Grade(Phone), Grade(Laptop)], Seed(), ct));
        await db.ExecuteAsync("""
            CREATE TRIGGER dbo.InterruptSync ON dbo.LearnerProjection AFTER INSERT, UPDATE AS
            BEGIN
                THROW 51023, 'Interrupted sync projection.', 1;
            END;
            """);
        await Assert.ThrowsAsync<SqlException>(() =>
            journal.PushAsync(Phone, 1, 0, [Grade(Phone)], Seed(), ct));
        await db.ExecuteAsync("DROP TRIGGER dbo.InterruptSync");
        var empty = await journal.ReadSyncAsync(Phone, 1, 0, 1, ct);
        Assert.Empty(empty.Page.Events);
        Assert.Null(empty.Seed);
        Assert.Equal(0, (await journal.SyncProgressAsync(Phone, 1, ct)).ReviewCount);

        var first = Assert.Single(await journal.PushAsync(Phone, 1, 0, [Grade(Phone)], Seed(), ct));
        Assert.Equal(1, first.Cursor);
        await Assert.ThrowsAsync<JournalConflictException>(() =>
            journal.PushAsync(Phone, 1, 0, [Grade(Phone, 2), Grade(Phone, grade: 0)], Seed(), ct));
        Assert.Empty((await journal.ReadSyncAsync(Phone, 1, first.Cursor, 1, ct)).Page.Events);
        Assert.Equal(8, (await journal.SyncProgressAsync(Phone, 1, ct)).ReviewCount);
    }

    [Fact]
    public async Task OnlyTheStaleWriterNeedsToCatchUpAndIdenticalRetriesKeepTheirReceipts()
    {
        var ct = TestContext.Current.CancellationToken;
        await using var db = await LocalDatabase.CreateAsync();
        await db.MigrateAsync("003-sync.up.sql");
        var journal = Open(db);
        await journal.RegisterSyncDeviceAsync(Phone, 1, ct);
        await journal.RegisterSyncDeviceAsync(Laptop, 1, ct);
        async Task<EventReceipt?> Compete(string device)
        {
            try { return Assert.Single(await Open(db).PushAsync(device, 1, 0, [Grade(device)], null, ct)); }
            catch (JournalStaleException) { return null; }
        }
        var attempts = await Task.WhenAll(Compete(Phone), Compete(Laptop));
        var first = Assert.Single(attempts.OfType<EventReceipt>());
        var retry = attempts[0] is null ? Phone : Laptop;
        var winner = retry == Phone ? Laptop : Phone;
        var head = await journal.ReadSyncAsync(retry, 1, 0, 1, ct);
        Assert.Equal(first, Assert.Single(head.Page.Events).Receipt);
        var second = Assert.Single(await journal.PushAsync(retry, 1, head.Page.NextCursor, [Grade(retry)], null, ct));
        Assert.Equal(first.Cursor + 1, second.Cursor);
        Assert.Equal(first, Assert.Single(await Open(db).PushAsync(winner, 1, 0, [Grade(winner)], null, ct)));
        var page = await journal.ReadSyncAsync(winner, 1, 0, 1, ct);
        Assert.True(page.Page.HasMore);
        var tail = await journal.ReadSyncAsync(winner, 1, page.Page.NextCursor, 1, ct);
        Assert.False(tail.Page.HasMore);
        Assert.Equal(second, Assert.Single(tail.Page.Events).Receipt);
        Assert.Equal(2, (await journal.SyncProgressAsync(winner, 1, ct)).ReviewCount);
    }

    [Fact]
    public async Task RetirementSurvivesMigrationRollbackAndPreservesOtherDevices()
    {
        var ct = TestContext.Current.CancellationToken;
        await using var db = await LocalDatabase.CreateAsync();
        await db.MigrateAsync("003-sync.up.sql");
        await db.MigrateAsync("003-sync.up.sql");
        var journal = Open(db);
        await Assert.ThrowsAsync<UnauthorizedAccessException>(() => journal.ReadSyncAsync(Phone, 1, 0, 1, ct));
        await journal.RegisterSyncDeviceAsync(Phone, 1, ct);
        await journal.RegisterSyncDeviceAsync(Laptop, 1, ct);
        // A newer device may be talking to a restored pre-004 database.
        await Assert.ThrowsAsync<JournalStaleException>(() => journal.ReadSyncAsync(Phone, 2, 0, 1, ct));
        await Assert.ThrowsAsync<JournalStaleException>(() => journal.RegisterSyncDeviceAsync(Phone, 2, ct));
        var receipt = Assert.Single(await journal.PushAsync(Phone, 1, 0, [Grade(Phone)], Seed(), ct));
        await journal.RetireSyncDeviceAsync(Phone, 1, ct);
        await Assert.ThrowsAsync<SqlException>(() => journal.AppendAsync(Phone, [Grade(Phone, 2)], ct));
        await db.MigrateAsync("003-sync.down.sql");
        await Assert.ThrowsAsync<SqlException>(() => journal.RegisterDeviceAsync(Phone, ct));
        await Assert.ThrowsAsync<SqlException>(() => journal.ReadSyncAsync(Laptop, 1, 0, 1, ct));
        await db.MigrateAsync("003-sync.up.sql");
        await Assert.ThrowsAsync<DeviceRetiredException>(() => Open(db).RegisterSyncDeviceAsync(Phone, 1, ct));
        await Assert.ThrowsAsync<DeviceRetiredException>(() => journal.ReadSyncAsync(Phone, 1, 0, 1, ct));
        await Assert.ThrowsAsync<DeviceRetiredException>(() => journal.SyncProgressAsync(Phone, 1, ct));
        await Assert.ThrowsAsync<DeviceRetiredException>(() =>
            journal.PushAsync(Phone, 1, receipt.Cursor, [Grade(Phone, 2)], null, ct));
        var recovered = await journal.ReadSyncAsync(Laptop, 1, 0, 64, ct);
        Assert.Equal(receipt, Assert.Single(recovered.Page.Events).Receipt);
        Assert.Equal(Seed().CanonicalJson(), recovered.Seed?.CanonicalJson());
        var other = Open(db, "alice");
        await other.RegisterSyncDeviceAsync(Phone, 1, ct);
        var isolated = await other.ReadSyncAsync(Phone, 1, 0, 1, ct);
        Assert.Null(isolated.Seed);
        Assert.Empty(isolated.Page.Events);
        Assert.Equal(1, Assert.Single(await other.PushAsync(Phone, 1, 0, [Grade(Phone)], null, ct)).Cursor);
    }
}
