using System.Security.Cryptography;
using System.Text;
using System.Text.Json;
using System.IdentityModel.Tokens.Jwt;
using Microsoft.AspNetCore.Authentication.JwtBearer;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Mvc;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Logging.Abstractions;
using Microsoft.IdentityModel.Protocols;
using Microsoft.IdentityModel.Protocols.OpenIdConnect;
using Microsoft.IdentityModel.Tokens;
using Xunit;

namespace Learner.Api.Tests;

// Exercise the real bearer handler with test signing keys and no discovery network requests.
public partial class ProfileTests : IDisposable
{
    private const string Tenant = "401274d9-d871-4f92-84d5-f817676a11fa";
    private const string Issuer = "https://local.ciamlogin.com/" + Tenant + "/v2.0";
    private const string Client = "4208b098-0504-41a5-ace5-d8e36cc0c73d";
    private const string Audience = "2e47a601-4de3-4250-902d-518d655fe4b3";
    private static readonly RsaSecurityKey SigningKey = new(RSA.Create(2048)) { KeyId = "test" };
    private readonly ServiceProvider services;
    private readonly LearnerApi api;

    private const string Body = """
        {
          "version":1,"displayName":"Ren","timeZone":"Australia/Sydney","dailyMinutes":25,
          "languages":[
            {"language":"ja","readingAid":"kana","speechSpeed":"slow","level":"beginner","dailyMinutes":15},
            {"language":"zh","readingAid":"none","speechSpeed":"natural","level":"intermediate","dailyMinutes":10}
          ],
          "enrolments":[
            {"language":"ja","course":"ja-aobane","resume":"B01-E01-S009"},
            {"language":"ja","course":"ja-other","resume":"B01-E01-S002"},
            {"language":"zh","course":"zh-market","resume":null}
          ]
        }
        """;

    public ProfileTests()
    {
        var collection = new ServiceCollection();
        collection.AddLogging();
        collection.AddMvcCore();
        AddTestIdentity(collection);
        services = collection.BuildServiceProvider();
        api = new(services.GetRequiredService<LearnerAccess>(), NullLogger<LearnerApi>.Instance, services.GetRequiredService<IProfileStore>());
    }

    private static void AddTestIdentity(IServiceCollection collection)
    {
        var config = new ConfigurationBuilder().AddInMemoryCollection(new Dictionary<string, string?>
        {
            ["LearnerIssuer"] = Issuer, ["LearnerClientId"] = Client,
            ["LearnerAudience"] = Audience, ["LearnerEnableTestStore"] = "true"
        }).Build();
        collection.AddLearnerAuthentication(config);
        collection.Configure<JwtBearerOptions>(LearnerAccess.Scheme, options =>
            options.ConfigurationManager = new StaticConfigurationManager<OpenIdConnectConfiguration>(
                new() { Issuer = Issuer, SigningKeys = { SigningKey } }));
    }

    public void Dispose() => services.Dispose();

    private static string Token(string subject = "a", string issuer = Issuer, string audience = Audience,
        string tenant = Tenant, string client = Client, string scope = "profile.readwrite", int lifetime = 600)
    {
        var jwt = new JwtSecurityTokenHandler();
        return jwt.CreateEncodedJwt(new SecurityTokenDescriptor
        {
            Issuer = issuer, Audience = audience, NotBefore = DateTime.UtcNow.AddHours(-1),
            Expires = DateTime.UtcNow.AddSeconds(lifetime),
            SigningCredentials = new SigningCredentials(SigningKey, SecurityAlgorithms.RsaSha256),
            Claims = new Dictionary<string, object>
            {
                ["sub"] = subject, ["azp"] = client, ["scp"] = scope, ["tid"] = tenant
            }
        });
    }

    private sealed record Reply(int Status, JsonElement Data, string Tag);

    private async Task<Reply> Send(string? token, string? body = null, string? etag = null,
        string contentType = "application/json", LearnerApi? handler = null)
    {
        using var scope = services.CreateScope();
        var context = new DefaultHttpContext { RequestServices = scope.ServiceProvider };
        var request = context.Request;
        request.Method = body == null ? "GET" : "PUT";
        request.Headers["X-MS-CLIENT-PRINCIPAL-ID"] = "a";
        if (token != null) request.Headers.Authorization = $"Bearer {token}";
        if (etag != null) request.Headers.IfMatch = etag;
        request.ContentType = contentType;
        request.Body = new MemoryStream(Encoding.UTF8.GetBytes(body ?? ""));
        var response = new MemoryStream();
        context.Response.Body = response;
        var result = await (handler ?? api).ProfileRequest(request);
        await result.ExecuteResultAsync(new ActionContext { HttpContext = context });
        var data = JsonSerializer.Deserialize<JsonElement>(response.ToArray());
        var headers = context.Response.Headers;
        Assert.Equal("no-store", headers.CacheControl.ToString());
        Assert.True(Guid.TryParse(headers["X-Request-Id"], out _));
        if (context.Response.StatusCode >= 400)
        {
            Assert.Equal(headers["X-Request-Id"].ToString(), data.GetProperty("error").GetProperty("requestId").GetString());
            Assert.Empty(headers.ETag.ToString());
            Assert.DoesNotContain("Ren", data.ToString());
        }
        return new(context.Response.StatusCode, data, headers.ETag.ToString());
    }

    [Fact]
    public async Task MissingConfigurationKeepsHealthAvailableAndProfilesClosed()
    {
        var collection = new ServiceCollection();
        collection.AddLearnerAuthentication(new ConfigurationBuilder().Build());
        using var provider = collection.BuildServiceProvider();
        var disabled = new LearnerApi(provider.GetRequiredService<LearnerAccess>(), NullLogger<LearnerApi>.Instance);
        var context = new DefaultHttpContext();
        var health = Assert.IsType<JsonResult>(disabled.Health(context.Request));
        Assert.Equal("disabled", JsonSerializer.SerializeToElement(health.Value).GetProperty("profiles").GetString());
        Assert.Equal(503, Assert.IsType<JsonResult>(await disabled.ProfileRequest(context.Request)).StatusCode);
    }

    [Theory]
    [InlineData("true", "true", "Data Source=localhost;Initial Catalog=ignored")]
    [InlineData("true", "bad", null)]
    [InlineData("bad", "true", "Data Source=localhost;Initial Catalog=ignored")]
    [InlineData("false", "true", null)]
    [InlineData("false", "true", "Data Source=localhost")]
    [InlineData("false", "true", "not-a-connection-string")]
    [InlineData("false", "false", "Data Source=localhost;Initial Catalog=ignored")]
    public async Task ConflictingOrIncompleteStoreSettingsKeepTheRouteClosed(string test, string sql, string? connection)
    {
        var config = new ConfigurationBuilder().AddInMemoryCollection(new Dictionary<string, string?>
        {
            ["LearnerIssuer"] = Issuer, ["LearnerClientId"] = Client, ["LearnerAudience"] = Audience,
            ["LearnerEnableTestStore"] = test, ["LearnerEnableSqlStore"] = sql, ["LearnerSqlConnection"] = connection
        }).Build();
        var collection = new ServiceCollection();
        collection.AddLogging();
        collection.AddLearnerAuthentication(config);
        using var provider = collection.BuildServiceProvider();
        Assert.Null(provider.GetService<IProfileStore>());
        var worker = ActivatorUtilities.CreateInstance<LearnerApi>(provider);
        var health = Assert.IsType<JsonResult>(worker.Health(new DefaultHttpContext().Request));
        Assert.Equal("disabled", JsonSerializer.SerializeToElement(health.Value).GetProperty("profiles").GetString());
        var response = await Send(Token(), handler: worker);
        Assert.Equal(503, response.Status);
        Assert.Equal("unavailable", response.Data.GetProperty("error").GetProperty("code").GetString());
    }

    [Fact]
    public async Task RequiresAValidDelegatedTokenOnEveryRequest()
    {
        var original = await Send(Token());
        Assert.Equal(200, original.Status);
        Assert.Equal(401, (await Send(null)).Status);
        Assert.Equal(401, (await Send("invalid")).Status);
        Assert.Equal(401, (await Send(Token(issuer: "https://other.example/"))).Status);
        Assert.Equal(401, (await Send(Token(audience: Client))).Status);
        Assert.Equal(401, (await Send(Token(lifetime: -600), Body, original.Tag)).Status);
        Assert.Equal(403, (await Send(Token(tenant: Audience))).Status);
        Assert.Equal(403, (await Send(Token(client: Audience))).Status);
        Assert.Equal(403, (await Send(Token(scope: "otherprofile.readwrite"))).Status);
        Assert.Equal(403, (await Send(Token(subject: ""))).Status);
        Assert.Equal(403, (await Send(Token(subject: new string('x', 256)))).Status);
        Assert.Equal(original.Tag, (await Send(Token(scope: "other profile.readwrite"))).Tag);
    }

    [Fact]
    public async Task ReauthenticationResumesOnlyTheCorrectLearner()
    {
        var a = await Send(Token("a"));
        var b = await Send(Token("b"));
        Assert.NotEqual(a.Tag, b.Tag);
        Assert.NotEqual(a.Data.GetProperty("learnerId").GetGuid(), b.Data.GetProperty("learnerId").GetGuid());
        Assert.Equal(412, (await Send(Token("b"), Body, a.Tag)).Status);
        var written = await Send(Token("a"), Body, a.Tag);
        Assert.Equal(200, written.Status);
        Assert.NotEqual(a.Tag, written.Tag);
        Assert.Equal(JsonValueKind.Null, (await Send(Token("b"))).Data.GetProperty("profile").ValueKind);
        var restored = await Send(Token("a"));
        Assert.Equal(written.Tag, restored.Tag);
        Assert.Equal(a.Data.GetProperty("learnerId").GetGuid(), restored.Data.GetProperty("learnerId").GetGuid());
        using var expected = JsonDocument.Parse(Body);
        Assert.True(JsonElement.DeepEquals(expected.RootElement, restored.Data.GetProperty("profile")));
    }

    [Fact]
    public async Task InvalidDocumentsNeverReplaceThePreviousRevision()
    {
        var token = Token();
        var first = await Send(token, Body, (await Send(token)).Tag);
        Assert.Equal(200, first.Status);
        foreach (var invalid in new[] {
            "{", "null", "{}", Body.Replace("25", "0"), Body.Replace("\"Ren\"", "null"),
            Body.Replace("Australia/Sydney", "Unknown/Zone"), Body.Replace("Australia/Sydney", "../zone"), Body.Replace("ja-other", "ja-aobane"),
            Body.Replace("\"ja-other\"", "null"), Body.Replace("ja-other", "../bad"), Body.Replace("beginner", "expert"),
            Body.Replace("\"version\":1", "\"version\":1,\"version\":1"),
            Body.Replace("\"version\":1", "\"version\":1,\"learnerId\":\"b\""),
            Body.Replace("\"version\":1", "\"version\":2"),
            Body.Replace("\"zh\"", "\"ja\""), Body.Replace("\"languages\":[", "\"languages\":[null,"),
            Body.Replace("\"course\":\"zh-market\"", "\"course\":\"zh-market\",\"extra\":3"),
            Body.Replace("\"language\":\"zh\",\"course\"", "\"language\":\"fr\",\"course\"")
        })
            Assert.Equal(400, (await Send(token, invalid, first.Tag)).Status);
        Assert.Equal(413, (await Send(token, new string(' ', 65537), first.Tag)).Status);
        Assert.Equal(415, (await Send(token, Body, first.Tag, "text/plain")).Status);
        Assert.Equal(428, (await Send(token, Body)).Status);
        Assert.Equal(412, (await Send(token, Body, "*")).Status);
        Assert.Equal(first.Tag, (await Send(token)).Tag);
    }

    [Fact]
    public async Task AnIssuerChangeOrWorkerRestartCannotReuseAnOldRevision()
    {
        var store = new TestProfileStore();
        var identity = new ExternalIdentity(Issuer, "a");
        var otherIssuer = new ExternalIdentity("https://another.example/", "a");
        var ct = TestContext.Current.CancellationToken;
        var entry = await store.GetAsync(identity, ct);
        var profile = JsonSerializer.Deserialize<Profile>(Body, JsonSerializerOptions.Web)!;
        var saved = await store.ReplaceAsync(identity, entry.ETag, profile, ct);
        Assert.NotNull(saved);
        var other = await store.GetAsync(otherIssuer, ct);
        Assert.NotEqual(entry.LearnerId, other.LearnerId);
        Assert.Null(other.Profile);

        var replacement = new TestProfileStore();
        Assert.Null(await replacement.ReplaceAsync(identity, saved.ETag, profile, ct));
        Assert.Null((await replacement.GetAsync(identity, ct)).Profile);
    }

    [Fact]
    public async Task OnlyOneWriterCanReplaceARevision()
    {
        var token = Token();
        var tag = (await Send(token)).Tag;
        var responses = await Task.WhenAll(Enumerable.Range(1, 8).Select(i =>
            Task.Run(() => Send(token, Body.Replace("Ren", $"Name{i}"), tag), TestContext.Current.CancellationToken)));
        var winner = Assert.Single(responses, r => r.Status == 200);
        Assert.Equal(7, responses.Count(r => r.Status == 412));
        Assert.Equal(winner.Tag, (await Send(token)).Tag);
    }
}
