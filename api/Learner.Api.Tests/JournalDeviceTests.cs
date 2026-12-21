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

    // Parser and clock tests run without LocalDB. Only the test assembly
    // includes this single-threaded session store.
    private sealed class TestDeviceSessions(TimeProvider time) : IDeviceSessions
    {
        private readonly Dictionary<string, (DeviceTarget Target, DeviceSession Session, DateTimeOffset Until)> entries = new();

        public Task StoreAsync(DeviceTarget target, string token, DeviceSession session, CancellationToken ct)
        {
            entries.Add(token, (target, session, time.GetUtcNow().AddMinutes(session.PublicKey == null ? 1 : 5)));
            return Task.CompletedTask;
        }

        public Task<DeviceSession> ReadAsync(DeviceTarget target, string token, bool challenge, CancellationToken ct)
        {
            if (token == null || !entries.TryGetValue(token, out var entry) || (entry.Session.PublicKey == null) != challenge)
                throw new UnauthorizedAccessException();
            if (challenge) entries.Remove(token);
            if (entry.Target != target || entry.Until <= time.GetUtcNow()) throw new UnauthorizedAccessException();
            return Task.FromResult(entry.Session);
        }
    }

    [Fact]
    public async Task ProofIsSingleUseAndTicketsAreShortLivedAndScoped()
    {
        var clock = new Clock();
        var ct = TestContext.Current.CancellationToken;
        var devices = new JournalDevices(new TestDeviceSessions(clock));
        var target = new DeviceTarget(new(Issuer, "Alice"), "ja", "ja-aobane", 1);
        var owner = Guid.NewGuid();
        using var key = ECDsa.Create(ECCurve.NamedCurves.nistP256);
        var spki = Convert.ToBase64String(key.ExportSubjectPublicKeyInfo());
        Task<string> Begin() => devices.BeginAsync(target, owner, "12-34", ct);
        Task<DeviceLogin> Prove(string nonce) => devices.ProveAsync(target, "12-34", nonce, spki, SignChallenge(key, nonce), ct);

        var first = await Begin();
        var login = await Prove(first);
        Assert.Equal(owner, login.Binding.LearnerId);
        await Assert.ThrowsAsync<UnauthorizedAccessException>(() => Prove(first));
        var ticket = await devices.GrantAsync(login, ct);
        Assert.Equal(login.Binding, await devices.ResolveAsync(target, ticket, ct));
        foreach (var mismatch in new[]
        {
            target with { Identity = new(Issuer, "alice") }, target with { Identity = new("another", "Alice") },
            target with { Language = "zh" }, target with { CourseId = "ja-other" }, target with { Generation = 2 }
        })
        {
            await Assert.ThrowsAsync<UnauthorizedAccessException>(() => devices.ResolveAsync(mismatch, ticket, ct));
            var attempt = await Begin();
            await Assert.ThrowsAsync<UnauthorizedAccessException>(() =>
                devices.ProveAsync(mismatch, "12-34", attempt, spki, SignChallenge(key, attempt), ct));
        }

        var swapped = await Begin();
        await Assert.ThrowsAsync<UnauthorizedAccessException>(() =>
            devices.ProveAsync(target, "33-44", swapped, spki, SignChallenge(key, swapped), ct));
        var invalid = await Begin();
        await Assert.ThrowsAsync<UnauthorizedAccessException>(() =>
            devices.ProveAsync(target, "12-34", invalid, spki, SignChallenge(key, first), ct));
        await Assert.ThrowsAsync<UnauthorizedAccessException>(() => Prove(invalid));
        var malformed = await Begin();
        await Assert.ThrowsAsync<UnauthorizedAccessException>(() =>
            devices.ProveAsync(target, "12-34", malformed, new string('!',124), SignChallenge(key, malformed), ct));
        var late = await Begin();
        clock.Now = clock.Now.AddMinutes(1);
        await Assert.ThrowsAsync<UnauthorizedAccessException>(() => Prove(late));
        Assert.Equal(login.Binding, await devices.ResolveAsync(target, ticket, ct));
        clock.Now = clock.Now.AddMinutes(4);
        await Assert.ThrowsAsync<UnauthorizedAccessException>(() => devices.ResolveAsync(target, ticket, ct));
    }

    [Fact]
    public async Task NewDeploymentRequiresFreshProofWithOriginalBrowserKey()
    {
        await using var db = await LocalDatabase.CreateAsync();
        await db.MigrateAsync("003-sync.up.sql");
        await db.MigrateAsync("004-reset.up.sql");
        await db.MigrateAsync("005-devices.up.sql");
        await db.MigrateAsync("006-sessions.up.sql");
        await db.MigrateAsync("007-journal-role.up.sql");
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
