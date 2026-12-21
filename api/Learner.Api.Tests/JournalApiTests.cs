using System.IdentityModel.Tokens.Jwt;
using System.Text;
using System.Text.Json;
using Learner.Storage.Tests;
using Microsoft.AspNetCore.Http;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.IdentityModel.Tokens;
using Xunit;

namespace Learner.Api.Tests;

public partial class ProfileTests
{
    private const string PartitionJson = """{"version":1,"language":"ja","courseId":"ja-aobane","generation":1}""";
    private const string CompleteJson = """
        {"version":1,"language":"ja","courseId":"ja-aobane","deviceId":"12-34","eventId":"12-34:1",
         "revision":"first","sequence":1,"occurredAt":1000,"sessionId":"B01-E01-S009","type":"complete"}
        """;

    private static string JournalToken(string subject, object? device, string scope = "profile.readwrite journal.sync")
    {
        var claims = new Dictionary<string, object>
        {
            ["sub"] = subject, ["azp"] = Client, ["scp"] = scope, ["tid"] = Tenant
        };
        if (device != null) claims["device_id"] = device;
        return new JwtSecurityTokenHandler().CreateEncodedJwt(new SecurityTokenDescriptor
        {
            Issuer = Issuer, Audience = Audience, Expires = DateTime.UtcNow.AddMinutes(10), Claims = claims,
            SigningCredentials = new SigningCredentials(SigningKey, SecurityAlgorithms.RsaSha256)
        });
    }

    private async Task<(int Status, JsonElement Data)> JournalRequest(string? token, string operation = "register",
        string body = PartitionJson, string connection = "", string contentType = "application/json")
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
        var handler = new JournalApi(services.GetRequiredService<LearnerAccess>(), connection);
        var result = await handler.Handle(request, operation);
        await result.ExecuteAsync(context);
        Assert.Equal("no-store", context.Response.Headers.CacheControl.ToString());
        var data = JsonSerializer.Deserialize<JsonElement>(response.ToArray());
        if (context.Response.StatusCode >= 400)
            Assert.Equal("issue", Assert.Single(data.EnumerateObject()).Name);
        return (context.Response.StatusCode, data);
    }

    [Fact]
    public async Task SyncRequiresBothDelegatedScopesAndOneSignedDevice()
    {
        var missing = await JournalRequest(null);
        Assert.Equal(401, missing.Status);
        Assert.Equal("expired", missing.Data.GetProperty("issue").GetString());
        Assert.Equal(401, (await JournalRequest(Token(lifetime: -600))).Status);
        foreach (var token in new[]
        {
            JournalToken("a", "12-34", "profile.readwrite"),
            JournalToken("a", "12-34", "journal.sync"),
            JournalToken("a", "12-34", "profile.readwrite otherjournal.sync"),
            JournalToken("a", null), JournalToken("a", "../bad"), JournalToken("a", new[] { "12-34", "56" })
        })
            Assert.Equal(403, (await JournalRequest(token)).Status);
    }

    [Fact]
    public async Task RejectInvalidEnvelopesAndForeignEvidenceBeforeOpeningSql()
    {
        var token = JournalToken("a", "12-34");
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
            Assert.Equal(400, (await JournalRequest(token, "pull", PartitionJson[..^1] + "," + fields + "}")).Status);
        foreach (var events in new[]
        {
            "null", "[]", "[" + string.Join(",", Enumerable.Repeat(CompleteJson, 65)) + "]",
            "[" + CompleteJson.Replace("12-34", "56") + "]",
            "[" + CompleteJson.Replace("ja-aobane", "ja-other") + "]",
            "[" + CompleteJson[..^1] + ",\"learnerId\":\"b\"}]",
            "[],\"seed\":{\"key\":\"guest:56:0\",\"cards\":[],\"reviewCount\":2,\"completed\":[]}"
        })
            Assert.Equal(400, (await JournalRequest(token, "push", PartitionJson[..^1] + ",\"after\":0,\"events\":" + events + "}")).Status);
    }

    [Fact]
    public async Task JournalScopesTheSameDeviceToEachLearnerAndRejectsTheWholeInvalidBatch()
    {
        await using var db = await LocalDatabase.CreateAsync();
        await db.MigrateAsync("003-sync.up.sql");
        foreach (var subject in new[] { "Alice", "alice" })
        {
            var profile = SqlWorker(db);
            var tag = (await Send(Token(subject), handler: profile)).Tag;
            Assert.Equal(200, (await Send(Token(subject), Body, tag, handler: profile)).Status);
            Assert.Equal(200, (await JournalRequest(JournalToken(subject, "12-34"), connection: db.ConnectionString)).Status);
        }
        var alice = JournalToken("Alice", "12-34");
        var read = PartitionJson[..^1] + ",\"after\":0,\"limit\":64}";
        var write = PartitionJson[..^1] + ",\"after\":0,\"events\":[" + CompleteJson;
        Assert.Equal(400, (await JournalRequest(alice, "push", write + ",{\"note\":\"private\"}]}", db.ConnectionString)).Status);
        Assert.Equal(0, (await JournalRequest(alice, "pull", read, db.ConnectionString)).Data.GetProperty("next").GetInt32());
        var receipt = await JournalRequest(alice, "push", write + "]}", db.ConnectionString);
        Assert.Equal("1", receipt.Data.GetProperty("receipts")[0].GetProperty("cursor").GetString());
        Assert.False(receipt.Data.TryGetProperty("seedKey", out _));
        var page = (await JournalRequest(alice, "pull", read, db.ConnectionString)).Data;
        Assert.False(page.TryGetProperty("seed", out _));
        Assert.True(JsonElement.DeepEquals(JsonSerializer.Deserialize<JsonElement>(CompleteJson), page.GetProperty("events")[0]));
        var other = JournalToken("alice", "12-34");
        Assert.Equal(0, (await JournalRequest(other, "pull", read, db.ConnectionString)).Data.GetProperty("next").GetInt32());
        Assert.Equal(403, (await JournalRequest(alice, "pull", read.Replace("ja-aobane", "unknown"), db.ConnectionString)).Status);
    }
}
