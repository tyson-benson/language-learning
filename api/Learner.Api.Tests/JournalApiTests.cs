using System.Security.Cryptography;
using System.Text;
using System.Text.Json;
using Learner.Storage;
using Learner.Storage.Tests;
using Microsoft.AspNetCore.Http;
using Microsoft.Extensions.DependencyInjection;
using Xunit;

namespace Learner.Api.Tests;

public partial class ProfileTests
{
    private const string PartitionJson = """{"version":1,"language":"ja","courseId":"ja-aobane","generation":1}""";
    private const string FirstRelease = """
        {"language":"ja","courseId":"ja-aobane","revision":"first","sessions":[
          {"id":"B01-E01-S009","cards":["R001"],"activities":[{"id":"A008","turns":["T001","T002"],"skills":["speak"]}],
           "chapters":[{"id":"C02","cues":["Q001"],"deliveries":["natural","practice"]}]},
          {"id":"other","cards":["R002"],"activities":[],"chapters":[]}
        ],"reading":[{"id":"LB01","cards":["L001"]}],"reference":["ex-B01-0"],
          "drills":[{"id":"way:B01-1:0","skills":["speak","notice"]}]}
        """;
    private static readonly JournalCatalogue Catalogue = new(FirstRelease);
    private const string CompleteJson = """
        {"version":1,"language":"ja","courseId":"ja-aobane","deviceId":"12-34","eventId":"12-34:1",
         "revision":"first","sequence":1,"occurredAt":1000,"sessionId":"B01-E01-S009","type":"complete"}
        """;

    private static string JournalToken(string subject) => Token(subject, scope: "profile.readwrite journal.sync");

    private JournalApi JournalHandler(string connection = "", Guid? clusterId = null) =>
        new(services.GetRequiredService<LearnerAccess>(), connection, Catalogue,
            new JournalDevices(connection.Length == 0 ? new TestDeviceSessions(TimeProvider.System)
                : new SqlDeviceSessions(connection, clusterId ?? Guid.NewGuid())));

    private async Task<(int Status, JsonElement Data)> JournalRequest(string? token, string operation = "retire",
        string body = PartitionJson, JournalApi? handler = null, string? ticket = null, string contentType = "application/json")
    {
        using var scope = services.CreateScope();
        var context = new DefaultHttpContext { RequestServices = scope.ServiceProvider };
        var request = context.Request;
        request.Method = "POST";
        request.ContentType = contentType;
        request.Body = new MemoryStream(Encoding.UTF8.GetBytes(body));
        request.Headers["X-MS-CLIENT-PRINCIPAL-ID"] = "Alice";
        request.Headers["X-Device-Id"] = "12-34";
        if (token != null) request.Headers.Authorization = $"Bearer {token}";
        var response = new MemoryStream();
        context.Response.Body = response;
        handler ??= JournalHandler();
        if (ticket != null) request.Headers["X-Learner-Device-Ticket"] = ticket;
        var result = await handler.Handle(request, operation);
        await result.ExecuteAsync(context);
        Assert.Equal("no-store", context.Response.Headers.CacheControl.ToString());
        var data = JsonSerializer.Deserialize<JsonElement>(response.ToArray());
        if (context.Response.StatusCode >= 400)
            Assert.Equal("issue", Assert.Single(data.EnumerateObject()).Name);
        return (context.Response.StatusCode, data);
    }

    [Fact]
    public async Task SyncRequiresBothDelegatedScopesAndASeparateDeviceTicket()
    {
        var missing = await JournalRequest(null);
        Assert.Equal(401, missing.Status);
        Assert.Equal("expired", missing.Data.GetProperty("issue").GetString());
        Assert.Equal(401, (await JournalRequest(Token(lifetime: -600))).Status);
        foreach (var scope in new[] { "profile.readwrite", "journal.sync", "profile.readwrite otherjournal.sync" })
            Assert.Equal(403, (await JournalRequest(Token(scope: scope), "challenge", ChallengeBody)).Status);
        Assert.Equal(403, (await JournalRequest(JournalToken("a"))).Status);
        Assert.Equal(403, (await JournalRequest(JournalToken("a"), ticket: new string('A', 64))).Status);
        Assert.Equal(400, (await JournalRequest(JournalToken("a"), "challenge", ChallengeBody.Replace("12-34", "../bad"))).Status);
        Assert.Equal(400, (await JournalRequest(JournalToken("a"), "register", PartitionJson)).Status);
        Assert.Equal(400, (await JournalRequest(JournalToken("a"), "status", PartitionJson)).Status);
    }

    // The request parser and catalogue tests only exercise the pre-SQL checks.
    // Give those requests a one-host ticket without starting LocalDB.
    private async Task<(JournalApi Handler, string Ticket)> ParserSession()
    {
        var handler = JournalHandler();
        var target = new DeviceTarget(new(Issuer, "a"), "ja", "ja-aobane", 1);
        using var key = ECDsa.Create(ECCurve.NamedCurves.nistP256);
        var publicKey = Convert.ToBase64String(key.ExportSubjectPublicKeyInfo());
        return (handler, await handler.Devices.GrantAsync(new(target, new(Guid.NewGuid(), "12-34", publicKey)),
            TestContext.Current.CancellationToken));
    }

    [Fact]
    public async Task RejectInvalidEnvelopesAndForeignEvidenceBeforeOpeningSql()
    {
        var token = JournalToken("a");
        var (handler, ticket) = await ParserSession();
        Assert.Equal(403, (await JournalRequest(token, handler: handler, ticket: ticket, body: PartitionJson.Replace("generation\":1", "generation\":2"))).Status);
        Assert.Equal(415, (await JournalRequest(token, contentType: "text/plain")).Status);
        Assert.Equal(413, (await JournalRequest(token, body: new string(' ', 512 * 1024 + 1))).Status);
        foreach (var invalid in new[]
        {
            "null", "{", PartitionJson.Replace("version", "Version"),
            PartitionJson.Replace("\"version\":1", "\"version\":1,\"version\":1"),
            PartitionJson.Replace("\"version\":1", "\"version\":2"),
            PartitionJson.Replace("\"ja\"", "null"), PartitionJson.Replace("generation\":1", "generation\":0"),
            PartitionJson[..^1] + ",\"learnerId\":\"b\"}", PartitionJson[..^1] + ",\"deviceId\":\"56\"}"
        })
            Assert.Equal(400, (await JournalRequest(token, "retire", invalid)).Status);
        foreach (var fields in new[] { "\"limit\":1", "\"after\":-1,\"limit\":1", "\"after\":0,\"limit\":65" })
            Assert.Equal(400, (await JournalRequest(token, "pull", PartitionJson[..^1] + "," + fields + "}", handler, ticket)).Status);
        foreach (var events in new[]
        {
            "null", "[]", "[" + string.Join(",", Enumerable.Repeat(CompleteJson, 65)) + "]",
            "[" + CompleteJson.Replace("12-34", "56") + "]",
            "[" + CompleteJson.Replace("ja-aobane", "ja-other") + "]",
            "[" + CompleteJson[..^1] + ",\"learnerId\":\"b\"}]",
            "[],\"seed\":{\"key\":\"guest:56:0\",\"cards\":[],\"reviewCount\":2,\"completed\":[]}"
        })
            Assert.Equal(400, (await JournalRequest(token, "push", PartitionJson[..^1] + ",\"after\":0,\"events\":" + events + "}", handler, ticket)).Status);
    }

    [Fact]
    public async Task UnknownContentRejectsTheEntireBatchBeforeOpeningSql()
    {
        var token = JournalToken("a");
        var (handler, ticket) = await ParserSession();
        var write = PartitionJson[..^1] + ",\"after\":0,\"events\":[" + CompleteJson;
        var other = CompleteJson.Replace("12-34:1", "12-34:2").Replace("\"sequence\":1", "\"sequence\":2");
        foreach (var item in new[]
        {
            other.Replace("first", "unknown"), other.Replace("S009", "S010"),
            other.Replace("B01-E01-S009", "LB01"), other.Replace("B01-E01-S009", "reference"),
            other.Replace("complete\"", "review\",\"cardId\":\"R002\",\"grade\":1,\"stage\":1,\"dueAt\":1"),
            other.Replace("complete\"", "practice\",\"activityId\":\"A009\"")
        })
        {
            var result = await JournalRequest(token, "push", write + "," + item + "]}", handler, ticket);
            Assert.Equal(400, result.Status);
            Assert.Equal("invalid", result.Data.GetProperty("issue").GetString());
        }
        foreach (var seed in new[]
        {
            """{"key":"guest:12-34:0","completed":["LB01"],"cards":[],"reviewCount":0}""",
            """{"key":"guest:12-34:0","completed":[],"cards":[{"sessionId":"other","cardId":"R001","stage":1,"dueAt":1}],"reviewCount":0}"""
        })
            Assert.Equal(400, (await JournalRequest(token, "push", write + "],\"seed\":" + seed + "}", handler, ticket)).Status);
        Assert.Equal(403, (await JournalRequest(token, body: PartitionJson.Replace("ja-aobane", "ja-other"))).Status);
    }

    [Fact]
    public void RetriesUseTheirOriginalReleaseAndSeedCardsKeepTheirOwners()
    {
        var second = FirstRelease.Replace("first", "second").Replace("S009", "S010").Replace("R001", "R003");
        var catalogue = new JournalCatalogue(second, FirstRelease);
        var older = LearningEvent.Parse(CompleteJson);
        var newer = LearningEvent.Parse(CompleteJson.Replace("first", "second").Replace("S009", "S010"));
        var seed = new GuestSeed("guest:12-34:0", ["B01-E01-S009", "B01-E01-S010"],
            [new("B01-E01-S009", "R001", 1, 1), new("LB01", "L001", 0, 0), new("reference", "ex-B01-0", 0, 0)], 1);
        Assert.True(catalogue.Accepts([older, newer], seed));
        Assert.False(catalogue.Accepts([LearningEvent.Parse(CompleteJson.Replace("first", "second"))], null));
        Assert.False(catalogue.Accepts([LearningEvent.Parse(CompleteJson.Replace("ja-aobane", "ja-other"))], null));
        Assert.False(new JournalCatalogue(second).Accepts([], seed));
        Assert.Throws<InvalidDataException>(() => new JournalCatalogue(FirstRelease, FirstRelease));
        Assert.Throws<InvalidDataException>(() => new JournalCatalogue(FirstRelease, second.Replace("ja-aobane", "ja-other")));
    }

    [Fact]
    public async Task PublishedCourseChecksAttemptsBookmarksAndReferenceItems()
    {
        var root = Environment.GetEnvironmentVariable("LEARNER_SYNC_ROOT");
        Assert.SkipWhen(string.IsNullOrEmpty(root), "Set LEARNER_SYNC_ROOT to check published IDs.");
        var json = await RunNode(root!, "database/sync-catalogue.mjs", "", TestContext.Current.CancellationToken);
        var catalogue = new JournalCatalogue(json);
        var revision = JsonSerializer.Deserialize<JsonElement>(json).GetProperty("revision").GetString()!;
        bool Accepts(string fields, string session = "B01-E01-S009")
        {
            var item = CompleteJson.Replace("first", revision).Replace("B01-E01-S009", session)
                .Replace("\"type\":\"complete\"", fields);
            return catalogue.Accepts([LearningEvent.Parse(item)], null);
        }

        const string attempt = """
            "type":"attempt","activityId":"A008","turnId":"T002","skillId":"speak","outcome":"supported"
            """;
        Assert.True(Accepts(attempt));
        Assert.False(Accepts(attempt.Replace("speak", "listen")));
        Assert.False(Accepts(attempt.Replace("T002", "T003")));
        Assert.False(Accepts(attempt, "B01-E01-S001"));
        Assert.True(Accepts("\"type\":\"help\",\"activityId\":\"A008\",\"source\":\"hint\""));
        Assert.True(Accepts("\"type\":\"practice\",\"activityId\":\"A008\",\"turnId\":\"T002\""));
        const string bookmark = """
            "type":"checkpoint","chapterId":"C02","cueId":"Q001","delivery":"practice","offsetMs":750
            """;
        Assert.True(Accepts(bookmark));
        Assert.False(Accepts(bookmark.Replace("Q001", "Q999")));
        Assert.False(Accepts(bookmark.Replace("C02", "C01")));
        Assert.True(Accepts(bookmark, "B01-E01-S002"));
        // The badge interview has four cues in C02. Five vowels has only the two speakers.
        var thirdCue = bookmark.Replace("Q001", "Q003");
        Assert.True(Accepts(thirdCue));
        Assert.False(Accepts(thirdCue, "B01-E01-S002"));
        Assert.True(Accepts("\"type\":\"listen\",\"chapterId\":\"C01\",\"delivery\":\"natural\",\"replay\":true"));
        Assert.False(Accepts("\"type\":\"save-word\",\"senseId\":\"unlisted\""));
        const string drill = """
            "type":"attempt","activityId":"way:B01-1:0","skillId":"notice","outcome":"independent"
            """;
        Assert.True(Accepts(drill, "reference"));
        Assert.False(Accepts(drill.Replace("notice", "read"), "reference"));
        Assert.False(Accepts(drill.Replace("way:B01-1:0", "ex-B01-0"), "reference"));
        const string review = """
            "type":"review","grade":2,"stage":2,"dueAt":3000,"cardId":"L001"
            """;
        Assert.True(Accepts(review, "LB01"));
        Assert.False(Accepts(review));
        Assert.True(Accepts(review.Replace("L001", "ex-B01-0"), "reference"));
        Assert.False(Accepts(review.Replace("L001", "way:B01-1:0"), "reference"));
    }

    [Fact]
    public async Task JournalScopesTheSameDeviceToEachLearnerAndRejectsTheWholeInvalidBatch()
    {
        await using var db = await LocalDatabase.CreateAsync();
        await db.MigrateAsync("003-sync.up.sql");
        await db.MigrateAsync("004-reset.up.sql");
        await db.MigrateAsync("005-devices.up.sql");
        await db.MigrateAsync("006-sessions.up.sql");
        await db.MigrateAsync("007-journal-role.up.sql");
        var handler = JournalHandler(db.ConnectionString);
        var tickets = new Dictionary<string, string>();
        foreach (var subject in new[] { "Alice", "alice" })
        {
            var profile = SqlWorker(db);
            var tag = (await Send(Token(subject), handler: profile)).Tag;
            Assert.Equal(200, (await Send(Token(subject), Body, tag, handler: profile)).Status);
            using var key = ECDsa.Create(ECCurve.NamedCurves.nistP256);
            tickets.Add(subject, await EnrolDevice(handler, JournalToken(subject), key));
        }
        var alice = JournalToken("Alice");
        var ticket = tickets["Alice"];
        var read = PartitionJson[..^1] + ",\"after\":0,\"limit\":64}";
        var write = PartitionJson[..^1] + ",\"after\":0,\"events\":[" + CompleteJson;
        Assert.Equal(400, (await JournalRequest(alice, "push", write + ",{\"note\":\"private\"}]}", handler, ticket)).Status);
        var foreign = CompleteJson.Replace("12-34:1", "12-34:2").Replace("\"sequence\":1", "\"sequence\":2")
            .Replace("S009", "S100");
        var mixed = write + "," + foreign + """],"seed":{"key":"guest:12-34:0","completed":["other"],"cards":[],"reviewCount":2}}""";
        Assert.Equal(400, (await JournalRequest(alice, "push", mixed, handler, ticket)).Status);
        var empty = (await JournalRequest(alice, "pull", read, handler, ticket)).Data;
        Assert.Equal(0, empty.GetProperty("next").GetInt32());
        Assert.False(empty.TryGetProperty("seed", out _));
        var receipt = await JournalRequest(alice, "push", write + "]}", handler, ticket);
        Assert.Equal("1", receipt.Data.GetProperty("receipts")[0].GetProperty("cursor").GetString());
        Assert.False(receipt.Data.TryGetProperty("seedKey", out _));
        var page = (await JournalRequest(alice, "pull", read, handler, ticket)).Data;
        Assert.False(page.TryGetProperty("seed", out _));
        Assert.True(JsonElement.DeepEquals(JsonSerializer.Deserialize<JsonElement>(CompleteJson), page.GetProperty("events")[0]));
        var other = JournalToken("alice");
        Assert.Equal(403, (await JournalRequest(other, "pull", read, handler, ticket)).Status);
        Assert.Equal(0, (await JournalRequest(other, "pull", read, handler, tickets["alice"])).Data.GetProperty("next").GetInt32());
        Assert.Equal(403, (await JournalRequest(alice, "pull", read.Replace("ja-aobane", "unknown"), handler, ticket)).Status);
    }
}
