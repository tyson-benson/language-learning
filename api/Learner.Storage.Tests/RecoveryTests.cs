using System.Data;
using System.Text.Json;
using System.Xml.Linq;
using Microsoft.Data.SqlClient;
using Xunit;

namespace Learner.Storage.Tests;

public class RecoveryTests(ITestOutputHelper log)
{
    private static SqlJournal Open(LocalDatabase db) =>
        new(db.ConnectionString, "issuer-A", "Alice", "ja", "ja-aobane");

    private static LearningEvent Evidence(int n)
    {
        // One day of activity every 24 events, with a recording revision after year one.
        var occurredAt = 1_672_531_200_000L + (n / 24) * 86_400_000L + (n % 24) * 30_000L;
        int day = n / 24;
        var e = new Dictionary<string, object>
        {
            ["version"] = 1, ["eventId"] = $"phone:{n+1}", ["deviceId"] = "phone", ["sequence"] = n+1,
            ["occurredAt"] = occurredAt, ["language"] = "ja", ["courseId"] = "ja-aobane",
            ["revision"] = day < 365 ? "original" : "new-take", ["sessionId"] = $"B01-E01-S{day%12+1:D3}"
        };
        switch (n % 4)
        {
            case 0:
                e["type"] = "active"; e["durationMs"] = 30000;
                break;
            case 1:
                e["type"] = "checkpoint"; e["chapterId"] = "C02"; e["offsetMs"] = n;
                e["delivery"] = "natural";
                break;
            case 2:
                e["type"] = "review"; e["cardId"] = $"R{n%24:D3}"; e["grade"] = 2;
                e["stage"] = 3; e["dueAt"] = occurredAt + 86400000;
                break;
            default:
                e["type"] = "complete";
                break;
        }
        return LearningEvent.Parse(JsonSerializer.Serialize(e));
    }

    [Fact]
    public async Task MultiYearHistorySeeksByCursorAndRebuildsFromSnapshotAndLateEvidence()
    {
        var ct = TestContext.Current.CancellationToken;
        await using var db = await LocalDatabase.CreateAsync();
        var journal = Open(db);
        await journal.RegisterDeviceAsync("phone", ct);
        const int count = 365 * 3 * 24;
        // Hold back a review from the first day until after the last snapshot.
        for (int start = 0; start < count; start += SqlJournal.PageSize)
        {
            var batch = Enumerable.Range(start, Math.Min(SqlJournal.PageSize, count - start))
                .Select(n => Evidence(n == 2 ? count : n)).ToArray();
            await journal.AppendAsync("phone", batch, ct);
        }
        var before = await journal.ProgressAsync(ct);
        var late = Evidence(2);
        var receipt = Assert.Single(await journal.AppendAsync("phone", [late], ct));
        var progress = await journal.ProgressAsync(ct);
        Assert.Equal(count+1, receipt.Cursor);
        Assert.Equal(count/4, progress.ReviewCount);
        Assert.Equal((count/4 + 1) * 30000L, progress.ActiveMs);
        Assert.Equal(before.Review(late.SessionId, late.CardId!)!.EventId, progress.Review(late.SessionId, late.CardId!)!.EventId);
        var expected = progress.Snapshot();
        await db.ExecuteAsync("UPDATE STATISTICS dbo.LearnerEvent WITH FULLSCAN");
        await MeasurePage(db, 0, ct);
        await MeasurePage(db, count - 50, ct);

        // Rehearse retirement and reapplication with data already present.
        await db.MigrateAsync("002-journal.down.sql");
        await db.MigrateAsync("002-journal.down.sql");
        Assert.Equal(51020, (await Assert.ThrowsAsync<SqlException>(() => journal.PullAsync(ct: ct))).Number);
        await db.MigrateAsync("002-journal.up.sql");
        Assert.Equal(receipt, Assert.Single(await Open(db).AppendAsync("phone", [late], ct)));

        await db.ExecuteAsync("DELETE dbo.LearnerProjection WHERE IsSnapshot = 0");
        await Assert.ThrowsAsync<InvalidDataException>(() => journal.ProgressAsync(ct));
        int replayed = await Open(db).RebuildAsync(ct: ct);
        Assert.Equal((count + 1) % SqlJournal.SnapshotInterval, replayed);
        Assert.Equal(expected, (await Open(db).ProgressAsync(ct)).Snapshot());
        Assert.Equal(count+1, await journal.RebuildAsync(fromStart: true, ct));
        Assert.Equal(expected, (await journal.ProgressAsync(ct)).Snapshot());
        log.WriteLine($"Full replay {count+1} events, snapshot replay {replayed} events. Identical progress after rollback.");
    }

    private async Task MeasurePage(LocalDatabase db, long after, CancellationToken ct)
    {
        await using var connection = new SqlConnection(db.ConnectionString);
        await connection.OpenAsync(ct);
        using var find = new SqlCommand("SELECT TOP (1) LearnerId FROM dbo.LearnerEvent", connection);
        Guid owner = (Guid)(await find.ExecuteScalarAsync(ct))!;
        using var stats = new SqlCommand("SET STATISTICS XML ON", connection);
        await stats.ExecuteNonQueryAsync(ct);
        using var command = new SqlCommand(SqlJournal.PageSql, connection);
        command.Parameters.Add("@owner", SqlDbType.UniqueIdentifier).Value = owner;
        command.Parameters.Add("@course", SqlDbType.NVarChar, 64).Value = "ja-aobane";
        command.Parameters.Add("@language", SqlDbType.NVarChar, 35).Value = "ja";
        command.Parameters.Add("@after", SqlDbType.BigInt).Value = after;
        command.Parameters.Add("@take", SqlDbType.Int).Value = 33;
        await using var rows = await command.ExecuteReaderAsync(ct);
        var count = 0;
        while (await rows.ReadAsync(ct)) Assert.Equal(after + ++count, rows.GetInt64(0));
        Assert.Equal(33, count);
        Assert.True(await rows.NextResultAsync(ct) && await rows.ReadAsync(ct));
        var plan = XDocument.Parse(rows.GetValue(0).ToString()!);
        XNamespace ns = plan.Root!.Name.Namespace;
        var seek = Assert.Single(plan.Descendants(ns + "RelOp"), node =>
            (string?)node.Attribute("PhysicalOp") == "Clustered Index Seek" &&
            node.Descendants(ns + "Object").Any(o => (string?)o.Attribute("Index") == "[PK_LearnerEvent]"));
        var counters = seek.Descendants(ns + "RunTimeCountersPerThread").ToArray();
        long reads = counters.Sum(node => (long)node.Attribute("ActualLogicalReads")!);
        long inspected = counters.Sum(node => (long)node.Attribute("ActualRowsRead")!);
        log.WriteLine($"Cursor {after}: clustered index seek, {inspected} rows inspected, {reads} logical reads.");
        Assert.InRange(inspected, 33, 34);
        Assert.InRange(reads, 1, 32);
    }

    [Fact]
    public async Task StaleProgressAndInvalidSnapshotRequireRebuildingFromEvidence()
    {
        var ct = TestContext.Current.CancellationToken;
        await using var db = await LocalDatabase.CreateAsync();
        var journal = Open(db);
        await journal.RegisterDeviceAsync("phone", ct);
        await journal.AppendAsync("phone", [Evidence(0)], ct);
        await journal.RebuildAsync(fromStart: true, ct);
        var second = Assert.Single(await journal.AppendAsync("phone", [Evidence(1)], ct));
        var expected = (await journal.ProgressAsync(ct)).Snapshot();

        // Restore a structurally valid live view from before the last append.
        await db.ExecuteAsync("""
            DELETE dbo.LearnerProjection WHERE IsSnapshot = 0;
            INSERT dbo.LearnerProjection (LearnerId, LanguageTag, CourseId, IsSnapshot, ThroughCursor, ProgressJson)
            SELECT LearnerId, LanguageTag, CourseId, 0, ThroughCursor, ProgressJson
            FROM dbo.LearnerProjection WHERE IsSnapshot = 1;
            """);
        await Assert.ThrowsAsync<InvalidDataException>(() => journal.ProgressAsync(ct));
        await Assert.ThrowsAsync<InvalidDataException>(() => journal.AppendAsync("phone", [Evidence(2)], ct));
        Assert.Equal(1, await journal.RebuildAsync(ct: ct));
        Assert.Equal(expected, (await journal.ProgressAsync(ct)).Snapshot());

        await db.ExecuteAsync("""UPDATE dbo.LearnerProjection SET ProgressJson = N'{"version":42}' WHERE IsSnapshot = 1""");
        await Assert.ThrowsAsync<InvalidDataException>(() => journal.RebuildAsync(ct: ct));
        Assert.Equal(expected, (await journal.ProgressAsync(ct)).Snapshot());
        Assert.Equal(2, await journal.RebuildAsync(fromStart: true, ct));
        Assert.Equal(0, await journal.RebuildAsync(ct: ct));
        Assert.Equal(expected, (await journal.ProgressAsync(ct)).Snapshot());
        Assert.Equal(second, Assert.Single(await journal.AppendAsync("phone", [Evidence(1)], ct)));
    }

    [Fact]
    public async Task VersionOneProjectionRequiresFullReplayOfBothGrades()
    {
        var ct = TestContext.Current.CancellationToken;
        await using var db = await LocalDatabase.CreateAsync();
        var journal = Open(db);
        await journal.RegisterDeviceAsync("phone", ct);
        var earlier = Evidence(2);
        var later = Evidence(2 + 12 * 24);
        var receipts = await journal.AppendAsync("phone", [later, earlier], ct);
        Assert.Equal(2, await journal.RebuildAsync(fromStart: true, ct));

        // v1 kept only the last observed review and the total on each projection.
        await db.ExecuteAsync("""
            UPDATE dbo.LearnerProjection
            SET ProgressJson = JSON_MODIFY(ProgressJson, 'strict $.Progress', JSON_QUERY(
                N'{"version":1,"activeMs":null,"reviewCount":2,"completed":[],"senses":[],"latest":[' +
                (SELECT EventJson FROM dbo.LearnerEvent WHERE ReceiptCursor = 1) + N']}'));
            """);
        await Assert.ThrowsAsync<InvalidDataException>(() => journal.ProgressAsync(ct));
        await Assert.ThrowsAsync<InvalidDataException>(() => journal.AppendAsync("phone", [Evidence(0)], ct));
        await Assert.ThrowsAsync<InvalidDataException>(() => journal.RebuildAsync(ct: ct));

        Assert.Equal(2, await journal.RebuildAsync(fromStart: true, ct));
        Assert.Equal(0, await journal.RebuildAsync(ct: ct));
        var progress = await journal.ProgressAsync(ct);
        Assert.Equal(2, progress.ReviewCount);
        Assert.Equal(new CardSchedule(later.SessionId, later.CardId!, later.EventId, 2, later.OccurredAt + 3 * 86_400_000L),
            progress.Review(later.SessionId, later.CardId!));
        var page = await journal.PullAsync(ct: ct);
        Assert.Equal(receipts, page.Events.Select(item => item.Receipt));
        Assert.Equal(new[] { later.CanonicalJson, earlier.CanonicalJson }, page.Events.Select(item => item.Event.CanonicalJson));
    }

    [Fact]
    public async Task DatabaseOutageAndProjectionFailurePreserveTheLastCompleteWrite()
    {
        var ct = TestContext.Current.CancellationToken;
        await using var db = await LocalDatabase.CreateAsync();
        var journal = Open(db);
        await journal.RegisterDeviceAsync("phone", ct);
        var original = Assert.Single(await journal.AppendAsync("phone", [Evidence(0)], ct));
        await db.WhileOfflineAsync(async () =>
        {
            await Assert.ThrowsAsync<SqlException>(() => Open(db).AppendAsync("phone", [Evidence(1)], ct));
        });
        Assert.Equal(original, Assert.Single(await Open(db).AppendAsync("phone", [Evidence(0)], ct)));
        await db.ExecuteAsync("""
            CREATE TRIGGER dbo.RehearseFailure ON dbo.LearnerProjection AFTER INSERT, UPDATE AS
            BEGIN
                THROW 51023, 'Test write interrupted.', 1;
            END;
            """);
        await Assert.ThrowsAsync<SqlException>(() => journal.AppendAsync("phone", [Evidence(1), Evidence(2)], ct));
        await db.ExecuteAsync("DROP TRIGGER dbo.RehearseFailure");
        Assert.Empty((await journal.PullAsync(original.Cursor, ct: ct)).Events);
        Assert.Equal(0, (await journal.ProgressAsync(ct)).ReviewCount);
        var retry = await journal.AppendAsync("phone", [Evidence(1), Evidence(2)], ct);
        Assert.Equal(original.Cursor + 1, retry[0].Cursor);
        Assert.Equal(1, (await journal.ProgressAsync(ct)).ReviewCount);
    }
}
