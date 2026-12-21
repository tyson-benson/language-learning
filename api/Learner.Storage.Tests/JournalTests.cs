using System.Text.Json;
using Microsoft.Data.SqlClient;
using Xunit;

namespace Learner.Storage.Tests;

public class JournalTests
{
    private const string Session = "B01-E01-S009";
    private static SqlJournal Journal(LocalDatabase db, string subject = "Alice", string issuer = "issuer-A",
        string language = "ja", string course = "ja-aobane") =>
        new(db.ConnectionString, issuer, subject, language, course);

    private static LearningEvent Active(string eventId, int sequence, int durationMs,
        string courseId = "ja-aobane", string language = "ja", string deviceId = "phone") =>
        LearningEvent.Parse(JsonSerializer.Serialize(new
        {
            version = 1, type = "active", eventId, sequence, deviceId, occurredAt = sequence * 1000,
            language, courseId, revision = "edition-1", sessionId = Session, durationMs
        }));

    [Fact]
    public async Task IdentityEnrolmentAndDeviceAreCheckedIndependently()
    {
        var ct = TestContext.Current.CancellationToken;
        await using var db = await LocalDatabase.CreateAsync();
        var first = Journal(db);
        var other = Journal(db, "alice");
        await first.RegisterDeviceAsync("phone", ct);
        await first.RegisterDeviceAsync("phone", ct);
        await first.AppendAsync("phone", [Active("id", 1, 1000)], ct);

        foreach (var denied in new[]
        {
            Journal(db, issuer: "issuer-a"), Journal(db, "unknown"),
            Journal(db, language: "zh"), Journal(db, course: "ja-missing")
        })
            await Assert.ThrowsAsync<UnauthorizedAccessException>(() => denied.PullAsync(ct: ct));

        Assert.Empty((await other.PullAsync(ct: ct)).Events);
        await Assert.ThrowsAsync<UnauthorizedAccessException>(() =>
            other.AppendAsync("phone", [Active("id", 1, 2000)], ct));
        await other.RegisterDeviceAsync("phone", ct);
        await other.AppendAsync("phone", [Active("id", 1, 2000)], ct);
        Assert.Equal(1000L, (await first.ProgressAsync(ct)).ActiveMs);
        Assert.Equal(2000L, (await other.ProgressAsync(ct)).ActiveMs);

        var secondCourse = Journal(db, course: "ja-other");
        await Assert.ThrowsAsync<JournalConflictException>(() =>
            secondCourse.AppendAsync("phone", [Active("id", 1, 500, "ja-other")], ct));
        Assert.Empty((await secondCourse.PullAsync(ct: ct)).Events);
        await secondCourse.AppendAsync("phone", [Active("other", 1, 500, "ja-other")], ct);
        var chinese = Journal(db, language: "zh", course: "zh-market");
        await chinese.AppendAsync("phone", [Active("market", 1, 300, "zh-market", "zh")], ct);
        Assert.Equal(500L, (await secondCourse.ProgressAsync(ct)).ActiveMs);
        Assert.Equal(300L, (await chinese.ProgressAsync(ct)).ActiveMs);
        Assert.Equal("id", Assert.Single((await first.PullAsync(ct: ct)).Events).Event.EventId);
    }

    [Fact]
    public async Task LanguageTagCaseDoesNotSplitAProfileOrItsReceipts()
    {
        var ct = TestContext.Current.CancellationToken;
        await using var db = await LocalDatabase.CreateAsync();
        await db.EnrolAsync("Alice", chineseTag: "zh-Hans", japaneseEnrolmentTag: "JA");
        var japanese = Journal(db);
        await japanese.RegisterDeviceAsync("phone", ct);
        await japanese.AppendAsync("phone", [Active("ja1", 1, 100)], ct);
        Assert.Equal(100, (await japanese.ProgressAsync(ct)).ActiveMs);
        var chinese = Journal(db, language: "zh-Hans", course: "zh-market");
        var retry = Journal(db, language: "zh-hans", course: "zh-market");
        var evidence = Active("zh1", 2, 500, "zh-market", "zh-Hans");
        var receipt = Assert.Single(await chinese.AppendAsync("phone", [evidence], ct));
        Assert.Equal(receipt, Assert.Single(await retry.AppendAsync("phone", [evidence], ct)));
        Assert.Equal("zh-Hans", Assert.Single((await retry.PullAsync(ct: ct)).Events).Event.Language);
        Assert.Equal(500, (await retry.ProgressAsync(ct)).ActiveMs);
    }

    [Fact]
    public async Task ARecoverySnapshotCopiedFromAnotherLearnerIsRejected()
    {
        var ct = TestContext.Current.CancellationToken;
        await using var db = await LocalDatabase.CreateAsync();
        var first = Journal(db);
        var second = Journal(db, "alice");
        await first.RegisterDeviceAsync("phone", ct);
        await second.RegisterDeviceAsync("phone", ct);
        await first.AppendAsync("phone", [Active("first", 1, 100)], ct);
        await second.AppendAsync("phone", [Active("second", 1, 500)], ct);
        await first.RebuildAsync(fromStart: true, ct);
        await second.RebuildAsync(fromStart: true, ct);
        await db.ExecuteAsync("""
            UPDATE target SET ProgressJson = source.ProgressJson
            FROM dbo.LearnerProjection target
            JOIN dbo.LearnerProjection source ON source.LearnerId <> target.LearnerId
            WHERE target.IsSnapshot = 1 AND source.IsSnapshot = 0;
            """);
        await Assert.ThrowsAsync<InvalidDataException>(() => first.RebuildAsync(ct: ct));
        Assert.Equal(100, (await first.ProgressAsync(ct)).ActiveMs);
        Assert.Equal(1, await first.RebuildAsync(fromStart: true, ct));
        Assert.Equal(0, await first.RebuildAsync(ct: ct));
        Assert.Equal(100, (await first.ProgressAsync(ct)).ActiveMs);
        Assert.Equal(500, (await second.ProgressAsync(ct)).ActiveMs);
    }

    [Fact]
    public async Task ReplacingEnrolmentsSuspendsAccessWithoutDiscardingEvidence()
    {
        var ct = TestContext.Current.CancellationToken;
        await using var db = await LocalDatabase.CreateAsync();
        var journal = Journal(db);
        await journal.RegisterDeviceAsync("phone", ct);
        var receipt = Assert.Single(await journal.AppendAsync("phone", [Active("id", 1, 100)], ct));
        await db.EnrolAsync("Alice", "ja-replacement");
        await Assert.ThrowsAsync<UnauthorizedAccessException>(() => journal.PullAsync(ct: ct));
        await Assert.ThrowsAsync<UnauthorizedAccessException>(() => journal.ProgressAsync(ct));
        await Assert.ThrowsAsync<UnauthorizedAccessException>(() =>
            journal.AppendAsync("phone", [Active("second", 2, 200)], ct));
        await db.EnrolAsync("Alice");
        Assert.Equal(receipt, Assert.Single((await journal.PullAsync(ct: ct)).Events).Receipt);
        Assert.Equal(100L, (await journal.ProgressAsync(ct)).ActiveMs);
    }

    [Fact]
    public async Task RetriesReturnOriginalReceiptsAndConflictsLeaveNoPartialBatch()
    {
        var ct = TestContext.Current.CancellationToken;
        await using var db = await LocalDatabase.CreateAsync();
        var journal = Journal(db);
        await journal.RegisterDeviceAsync("phone", ct);
        var first = Active("e", 1, 100);
        var next = Active("E", 4, 400); // Sequence gaps are legal after checkpoint coalescing.
        var receipts = await journal.AppendAsync("phone", [first, next, first], ct);
        Assert.Equal(3, receipts.Count);
        Assert.Equal(receipts[0], receipts[2]);
        Assert.True(receipts[1].Cursor > receipts[0].Cursor);
        var again = await Journal(db).AppendAsync("phone", [next, first], ct);
        Assert.Equal(receipts[1], again[0]);
        Assert.Equal(receipts[0], again[1]);

        var fresh = Active("fresh", 5, 500);
        await Assert.ThrowsAsync<JournalConflictException>(() =>
            journal.AppendAsync("phone", [fresh, Active("e", 1, 200)], ct));
        await Assert.ThrowsAsync<JournalConflictException>(() =>
            journal.AppendAsync("phone", [fresh, Active("fresh", 5, 600)], ct));
        Assert.Empty((await journal.PullAsync(receipts[1].Cursor, ct: ct)).Events);
        Assert.Equal(500L, (await journal.ProgressAsync(ct)).ActiveMs);
    }

    [Fact]
    public async Task EvidenceRejectsEditsAndDeletesEvenOutsideTheStore()
    {
        var ct = TestContext.Current.CancellationToken;
        await using var db = await LocalDatabase.CreateAsync();
        var journal = Journal(db);
        await journal.RegisterDeviceAsync("phone", ct);
        var receipt = Assert.Single(await journal.AppendAsync("phone", [Active("id", 1, 100)], ct));
        foreach (var sql in new[]
        {
            "UPDATE dbo.LearnerEvent SET Revision = N'changed' WHERE EventId = N'id'",
            "DELETE dbo.LearnerEvent WHERE EventId = N'id'"
        })
        {
            var denied = await Assert.ThrowsAsync<SqlException>(() => db.ExecuteAsync(sql));
            Assert.Equal(51021, denied.Number);
        }
        Assert.Equal(receipt, Assert.Single((await journal.PullAsync(ct: ct)).Events).Receipt);
    }

    [Fact]
    public async Task ConcurrentRetryAndConflictingWritersCommitOnlyOneCopy()
    {
        var ct = TestContext.Current.CancellationToken;
        await using var db = await LocalDatabase.CreateAsync();
        var left = Journal(db);
        var right = Journal(db);
        await left.RegisterDeviceAsync("phone", ct);
        var item = Active("shared", 1, 100);
        var retries = await Task.WhenAll(left.AppendAsync("phone", [item], ct), right.AppendAsync("phone", [item], ct));
        Assert.Equal(Assert.Single(retries[0]), Assert.Single(retries[1]));

        async Task<bool> Submit(SqlJournal target, string prefix, int sequence, int duration)
        {
            try
            {
                await target.AppendAsync("phone", [Active(prefix, sequence, duration), Active("race", 4, duration)], ct);
                return true;
            }
            catch (JournalConflictException) { return false; }
        }

        var wins = await Task.WhenAll(Submit(left, "left", 2, 50), Submit(right, "right", 3, 200));
        Assert.NotEqual(wins[0], wins[1]);
        var page = await left.PullAsync(ct: ct);
        Assert.Equal(new[] { "shared", wins[0] ? "left" : "right", "race" }, page.Events.Select(e => e.Event.EventId));
        Assert.Equal(wins[0] ? 200L : 500L, (await right.ProgressAsync(ct)).ActiveMs);
    }

    [Fact]
    public async Task LateReviewAfterSnapshotReschedulesOnceWithoutChangingEvidenceOrReceipts()
    {
        var ct = TestContext.Current.CancellationToken;
        await using var db = await LocalDatabase.CreateAsync();
        var journal = Journal(db);
        await journal.RegisterDeviceAsync("phone", ct);
        await journal.RegisterDeviceAsync("laptop", ct);
        static LearningEvent Review(string deviceId, int occurredAt) => LearningEvent.Parse(JsonSerializer.Serialize(new
        {
            version = 1, type = "review", eventId = deviceId + ":1", sequence = 1, deviceId, occurredAt,
            language = "ja", courseId = "ja-aobane", revision = deviceId, sessionId = Session,
            grade = 2, stage = 2, cardId = "R001", dueAt = occurredAt + 1000
        }));

        const long day = 86_400_000;
        var laptop = Review("laptop", 200);
        var phone = Review("phone", 100);
        await journal.AppendAsync("laptop", [laptop], ct);
        Assert.Equal(1, await journal.RebuildAsync(fromStart: true, ct));
        Assert.Equal(new CardSchedule(Session, "R001", "laptop:1", 1, 200 + day),
            (await journal.ProgressAsync(ct)).Review(Session, "R001"));
        var receipt = Assert.Single(await journal.AppendAsync("phone", [phone], ct));
        Assert.Equal(receipt, Assert.Single(await Journal(db).AppendAsync("phone", [phone], ct)));
        var page = await journal.PullAsync(limit: 1, ct: ct);
        Assert.True(page.HasMore);
        Assert.Equal(laptop.CanonicalJson, Assert.Single(page.Events).Event.CanonicalJson);
        var tail = await journal.PullAsync(page.NextCursor, 1, ct);
        Assert.False(tail.HasMore);
        Assert.Equal(phone.CanonicalJson, Assert.Single(tail.Events).Event.CanonicalJson);
        Assert.True(tail.NextCursor > page.NextCursor);
        var empty = await journal.PullAsync(tail.NextCursor, ct: ct);
        Assert.Empty(empty.Events);
        Assert.Equal(tail.NextCursor, empty.NextCursor);

        var progress = await journal.ProgressAsync(ct);
        Assert.Equal(2, progress.ReviewCount);
        var expected = new CardSchedule(Session, "R001", "laptop:1", 2, 200 + 3 * day);
        Assert.Equal(expected, progress.Review(Session, "R001"));
        Assert.Empty(progress.Due(expected.DueAt - 1));
        Assert.Equal(expected, Assert.Single(progress.Due(expected.DueAt)));
        Assert.Equal(1, await journal.RebuildAsync(ct: ct));
        Assert.Equal(progress.Snapshot(), (await journal.ProgressAsync(ct)).Snapshot());
        Assert.Equal(2, await journal.RebuildAsync(fromStart: true, ct));
        Assert.Equal(progress.Snapshot(), (await journal.ProgressAsync(ct)).Snapshot());
    }
}
