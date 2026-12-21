using System.Text.Json;
using Learner.Storage.Tests;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.Logging.Abstractions;
using Xunit;

namespace Learner.Api.Tests;

public partial class ProfileTests
{
    private static LearnerApi SqlWorker(LocalDatabase db)
    {
        var config = new ConfigurationBuilder().AddInMemoryCollection(new Dictionary<string, string?>
        {
            ["LearnerIssuer"] = Issuer, ["LearnerClientId"] = Client, ["LearnerAudience"] = Audience,
            ["LearnerEnableSqlStore"] = "true", ["LearnerSqlConnection"] = db.ConnectionString
        }).Build();
        var collection = new ServiceCollection();
        collection.AddLearnerAuthentication(config);
        using var provider = collection.BuildServiceProvider();
        var store = Assert.IsType<SqlProfileStore>(provider.GetRequiredService<IProfileStore>());
        return new(provider.GetRequiredService<LearnerAccess>(), NullLogger<LearnerApi>.Instance, store);
    }

    [Fact]
    public async Task SqlProfileSurvivesRestartForOnlyTheExactBearerIdentity()
    {
        await using var db = await LocalDatabase.CreateAsync();
        var worker = SqlWorker(db);
        // The fixture already has a populated Alice under another issuer.
        var first = await Send(Token("Alice"), handler: worker);
        Assert.Equal(200, first.Status);
        Assert.Equal(JsonValueKind.Null, first.Data.GetProperty("profile").ValueKind);
        var id = first.Data.GetProperty("learnerId").GetGuid();
        var saved = await Send(Token("Alice"), Body, first.Tag, handler: worker);
        Assert.Equal(200, saved.Status);
        Assert.NotEqual(first.Tag, saved.Tag);

        var restarted = SqlWorker(db);
        foreach (var subject in new[] { "alice", "Alice " })
        {
            var other = await Send(Token(subject), handler: restarted);
            Assert.Equal(200, other.Status);
            Assert.NotEqual(id, other.Data.GetProperty("learnerId").GetGuid());
            Assert.Equal(JsonValueKind.Null, other.Data.GetProperty("profile").ValueKind);
            Assert.Equal(412, (await Send(Token(subject), Body, saved.Tag, handler: restarted)).Status);
            Assert.Equal(other.Tag, (await Send(Token(subject), handler: restarted)).Tag);
        }

        var restored = await Send(Token("Alice"), handler: restarted);
        Assert.Equal(200, restored.Status);
        Assert.Equal(saved.Tag, restored.Tag);
        Assert.Equal(id, restored.Data.GetProperty("learnerId").GetGuid());
        Assert.True(JsonElement.DeepEquals(JsonElement.Parse(Body), restored.Data.GetProperty("profile")));
        // Corrupt the synthetic profile outside the API. A damaged record must
        // never be presented as a first visit or included in diagnostics.
        await db.ExecuteAsync("UPDATE dbo.LearnerProfile SET TimeZoneId = N'invalid/time-zone'");
        var damaged = await Send(Token("Alice"), handler: restarted);
        Assert.Equal(503, damaged.Status);
        Assert.Equal("unavailable", damaged.Data.GetProperty("error").GetProperty("code").GetString());
        Assert.DoesNotContain("invalid/time-zone", damaged.Data.ToString());
    }

    [Theory]
    [InlineData(false)]
    [InlineData(true)]
    public async Task SqlProfileBeforeFirstEnrolmentRoundTripsEmptyArrays(bool hasLanguage)
    {
        await using var db = await LocalDatabase.CreateAsync();
        var worker = SqlWorker(db);
        var token = Token("new-learner");
        var languages = hasLanguage
            ? """[{"language":"ja","readingAid":"kana","speechSpeed":"natural","level":"beginner","dailyMinutes":15}]"""
            : "[]";
        var body = $$"""
            {
              "version":1,"displayName":"","timeZone":"Australia/Sydney","dailyMinutes":15,
              "languages":{{languages}},"enrolments":[]
            }
            """;
        var first = await Send(token, handler: worker);
        Assert.Equal(200, first.Status);
        var saved = await Send(token, body, first.Tag, handler: worker);
        Assert.Equal(200, saved.Status);
        Assert.NotEqual(first.Tag, saved.Tag);
        var reloaded = await Send(token, handler: SqlWorker(db));
        Assert.Equal(200, reloaded.Status);
        Assert.Equal(saved.Tag, reloaded.Tag);
        foreach (var response in new[] { saved, reloaded })
        {
            Assert.Equal(first.Data.GetProperty("learnerId").GetGuid(), response.Data.GetProperty("learnerId").GetGuid());
            Assert.True(JsonElement.DeepEquals(JsonElement.Parse(body), response.Data.GetProperty("profile")));
        }
    }

    [Fact]
    public async Task OnlyOneSqlWorkerCanReplaceTheSameRevision()
    {
        await using var db = await LocalDatabase.CreateAsync();
        var token = Token();
        var left = SqlWorker(db);
        var right = SqlWorker(db);
        var initial = await Send(token, handler: left);
        var responses = await Task.WhenAll(
            Send(token, Body, initial.Tag, handler: left),
            Send(token, Body.Replace("Ren", "Yuki"), initial.Tag, handler: right));
        var winner = Assert.Single(responses, r => r.Status == 200);
        Assert.Single(responses, r => r.Status == 412);
        Assert.NotEqual(initial.Tag, winner.Tag);
        var current = await Send(token, handler: SqlWorker(db));
        Assert.Equal(200, current.Status);
        Assert.Equal(winner.Tag, current.Tag);
        Assert.True(JsonElement.DeepEquals(winner.Data, current.Data));
    }

    [Fact]
    public async Task SqlOutageAndLostSaveResponsePreserveIdentityAndRevision()
    {
        await using var db = await LocalDatabase.CreateAsync();
        var worker = SqlWorker(db);
        var token = Token();
        var initial = await Send(token, handler: worker);
        var saved = await Send(token, Body, initial.Tag, handler: worker);
        Assert.Equal(200, saved.Status);
        var edit = Body.Replace("Ren", "Yuki");
        await db.WhileOfflineAsync(async () =>
        {
            Assert.Equal(503, (await Send(token, handler: worker)).Status);
            Assert.Equal(503, (await Send(token, edit, saved.Tag, handler: worker)).Status);
        });

        var recovered = await Send(token, handler: worker);
        Assert.Equal(200, recovered.Status);
        Assert.Equal(saved.Tag, recovered.Tag);
        Assert.True(JsonElement.DeepEquals(saved.Data, recovered.Data));

        // The first save commits, but the client never receives the new tag.
        var committed = await Send(token, edit, recovered.Tag, handler: worker);
        Assert.Equal(200, committed.Status);
        var restarted = SqlWorker(db);
        Assert.Equal(412, (await Send(token, edit, recovered.Tag, handler: restarted)).Status);
        var current = await Send(token, handler: restarted);
        Assert.Equal(200, current.Status);
        Assert.Equal(committed.Tag, current.Tag);
        Assert.Equal(initial.Data.GetProperty("learnerId").GetGuid(), current.Data.GetProperty("learnerId").GetGuid());
        Assert.True(JsonElement.DeepEquals(JsonElement.Parse(edit), current.Data.GetProperty("profile")));
    }
}
