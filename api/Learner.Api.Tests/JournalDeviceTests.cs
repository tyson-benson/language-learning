using System.Security.Cryptography;
using System.Text;
using System.Text.Json;
using Learner.Storage.Tests;
using Xunit;

namespace Learner.Api.Tests;

public partial class ProfileTests
{
    private const string ChallengeBody = """
        {"version":1,"language":"ja","courseId":"ja-aobane","generation":1,"deviceId":"12-34"}
        """;

    private static string SignChallenge(ECDsa key, string challenge) =>
        Convert.ToBase64String(key.SignData(Encoding.UTF8.GetBytes("Aobane sync v1\n" + challenge),
            HashAlgorithmName.SHA256, DSASignatureFormat.IeeeP1363FixedFieldConcatenation));

    private static string Registration(ECDsa key, string challenge) =>
        JsonSerializer.Serialize(new
        {
            version = 1, language = "ja", courseId = "ja-aobane", generation = 1, deviceId = "12-34", challenge,
            publicKey = Convert.ToBase64String(key.ExportSubjectPublicKeyInfo()), signature = SignChallenge(key, challenge)
        });

    private async Task<string> EnrolDevice(JournalApi handler, string token, ECDsa key)
    {
        var start = await JournalRequest(token, "challenge", ChallengeBody, handler);
        Assert.Equal(200, start.Status);
        var body = Registration(key, start.Data.GetProperty("challenge").GetString()!);
        var proof = await JournalRequest(token, "register", body, handler);
        Assert.Equal(200, proof.Status);
        Assert.Equal(start.Data.GetProperty("learnerId").GetGuid(), proof.Data.GetProperty("learnerId").GetGuid());
        Assert.Equal(403, (await JournalRequest(token, "register", body, handler)).Status);
        return proof.Data.GetProperty("ticket").GetString()!;
    }

    private sealed class Clock : TimeProvider
    {
        public DateTimeOffset Now { get; set; } = DateTimeOffset.UnixEpoch;
        public override DateTimeOffset GetUtcNow() => Now;
    }

    [Fact]
    public void ProofIsSingleUseAndTicketsAreShortLivedAndScoped()
    {
        var clock = new Clock();
        var devices = new JournalDevices(clock);
        var target = new DeviceTarget(new(Issuer, "Alice"), "ja", "ja-aobane", 1);
        var owner = Guid.NewGuid();
        using var key = ECDsa.Create(ECCurve.NamedCurves.nistP256);
        var spki = Convert.ToBase64String(key.ExportSubjectPublicKeyInfo());
        string Begin() => devices.Begin(target, owner, "12-34");
        DeviceLogin Prove(string nonce) => devices.Prove(target, "12-34", nonce, spki, SignChallenge(key, nonce));

        var first = Begin();
        var login = Prove(first);
        Assert.Equal(owner, login.Binding.LearnerId);
        Assert.Throws<UnauthorizedAccessException>(() => Prove(first));
        var ticket = devices.Grant(login);
        Assert.Equal(login.Binding, devices.Resolve(target, ticket));
        foreach (var mismatch in new[]
        {
            target with { Identity = new(Issuer, "alice") }, target with { Identity = new("another", "Alice") },
            target with { Language = "zh" }, target with { CourseId = "ja-other" }, target with { Generation = 2 }
        })
        {
            Assert.Throws<UnauthorizedAccessException>(() => devices.Resolve(mismatch, ticket));
            var attempt = Begin();
            Assert.Throws<UnauthorizedAccessException>(() =>
                devices.Prove(mismatch, "12-34", attempt, spki, SignChallenge(key, attempt)));
        }

        var swapped = Begin();
        Assert.Throws<UnauthorizedAccessException>(() =>
            devices.Prove(target, "33-44", swapped, spki, SignChallenge(key, swapped)));
        var invalid = Begin();
        Assert.Throws<UnauthorizedAccessException>(() =>
            devices.Prove(target, "12-34", invalid, spki, SignChallenge(key, first)));
        Assert.Throws<UnauthorizedAccessException>(() => Prove(invalid));
        var malformed = Begin();
        Assert.Throws<UnauthorizedAccessException>(() =>
            devices.Prove(target, "12-34", malformed, new string('!',124), SignChallenge(key, malformed)));
        var late = Begin();
        clock.Now = clock.Now.AddMinutes(1);
        Assert.Throws<UnauthorizedAccessException>(() => Prove(late));
        Assert.Equal(login.Binding, devices.Resolve(target, ticket));
        clock.Now = clock.Now.AddMinutes(4);
        Assert.Throws<UnauthorizedAccessException>(() => devices.Resolve(target, ticket));
    }

    [Fact]
    public async Task WorkerRestartRequiresFreshProofWithOriginalBrowserKey()
    {
        await using var db = await LocalDatabase.CreateAsync();
        await db.MigrateAsync("003-sync.up.sql");
        await db.MigrateAsync("004-reset.up.sql");
        await db.MigrateAsync("005-devices.up.sql");
        var profile = SqlWorker(db);
        const string subject = "River";
        var tag = (await Send(Token(subject), handler: profile)).Tag;
        var grant = JournalToken(subject);
        var handler = JournalHandler(db.ConnectionString);
        Assert.Equal(403, (await JournalRequest(grant, "challenge", ChallengeBody, handler)).Status);
        Assert.Equal(200, (await Send(Token(subject), Body, tag, handler: profile)).Status);
        using var key = ECDsa.Create(ECCurve.NamedCurves.nistP256);
        var ticket = await EnrolDevice(handler, grant, key);
        handler = JournalHandler(db.ConnectionString);
        const string read = """
            {"version":1,"language":"ja","courseId":"ja-aobane","generation":1,"after":0,"limit":1}
            """;
        var stale = await JournalRequest(grant, "pull", read, handler, ticket);
        Assert.Equal(403, stale.Status);
        Assert.Equal("expired", stale.Data.GetProperty("issue").GetString());
        var retry = await JournalRequest(grant, "challenge", ChallengeBody, handler);
        using var other = ECDsa.Create(ECCurve.NamedCurves.nistP256);
        var mismatch = Registration(other, retry.Data.GetProperty("challenge").GetString()!);
        Assert.Equal(403, (await JournalRequest(grant, "register", mismatch, handler)).Status);
        var renewed = await EnrolDevice(handler, grant, key);
        Assert.Equal(200, (await JournalRequest(grant, "pull", read, handler, renewed)).Status);
    }
}
