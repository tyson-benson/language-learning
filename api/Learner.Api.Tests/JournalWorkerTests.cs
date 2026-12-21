using System.Security.Cryptography;
using System.Text.Json;
using Learner.Storage.Tests;
using Xunit;

namespace Learner.Api.Tests;

public partial class ProfileTests
{
    private static readonly string WorkerRead = PartitionJson[..^1] + ",\"after\":0,\"limit\":64}";

    private async Task PrepareWorkers(LocalDatabase db)
    {
        await db.MigrateAsync("003-sync.up.sql");
        await db.MigrateAsync("004-reset.up.sql");
        await db.MigrateAsync("005-devices.up.sql");
        await db.MigrateAsync("006-sessions.up.sql");
        await db.MigrateAsync("007-journal-role.up.sql");
        var profile = SqlWorker(db);
        foreach (var subject in new[] { "River", "river" })
        {
            var tag = (await Send(Token(subject), handler: profile)).Tag;
            Assert.Equal(200, (await Send(Token(subject), Body, tag, handler: profile)).Status);
        }
    }

    private async Task<string> WorkerChallenge(JournalApi worker, string token)
    {
        var reply = await JournalRequest(token, "challenge", ChallengeBody, worker);
        Assert.Equal(200, reply.Status);
        return reply.Data.GetProperty("challenge").GetString()!;
    }

    [Fact]
    public async Task WorkersConsumeOneProofAndReplayOneReceiptAcrossRestarts()
    {
        await using var db = await LocalDatabase.CreateAsync();
        await PrepareWorkers(db);
        var cluster = Guid.NewGuid();
        var first = JournalHandler(db.ConnectionString, cluster);
        var second = JournalHandler(db.ConnectionString, cluster);
        var outside = JournalHandler(db.ConnectionString, Guid.NewGuid());
        var token = JournalToken("River");
        using var key = ECDsa.Create(ECCurve.NamedCurves.nistP256);

        var isolated = Registration(key, await WorkerChallenge(first, token));
        Assert.Equal(403, (await JournalRequest(token, "register", isolated, outside)).Status);
        // A different deployment cannot consume a valid challenge.
        Assert.Equal(200, (await JournalRequest(token, "register", isolated, second)).Status);
        var proof = Registration(key, await WorkerChallenge(first, token));
        var race = await Task.WhenAll(JournalRequest(token, "register", proof, first),
            JournalRequest(token, "register", proof, second));
        var ticket = Assert.Single(race, r => r.Status == 200).Data.GetProperty("ticket").GetString()!;
        Assert.Single(race, r => r.Status == 403);
        Assert.Equal(403, (await JournalRequest(token, "pull", WorkerRead, outside, ticket)).Status);
        Assert.Equal(403, (await JournalRequest(JournalToken("river"), "pull", WorkerRead, second, ticket)).Status);

        // Lose the reply after SQL commits. A new worker must return the original receipt.
        var write = PartitionJson[..^1] + ",\"after\":0,\"events\":[" + CompleteJson + "]}";
        var original = await JournalRequest(token, "push", write, first, ticket);
        Assert.Equal(200, original.Status);
        var restarted = JournalHandler(db.ConnectionString, cluster);
        var retry = await JournalRequest(token, "push", write, restarted, ticket);
        Assert.Equal(200, retry.Status);
        Assert.True(JsonElement.DeepEquals(original.Data, retry.Data));
        var page = await JournalRequest(token, "pull", WorkerRead, second, ticket);
        Assert.Equal(200, page.Status);
        Assert.Equal(1, page.Data.GetProperty("next").GetInt32());
        Assert.True(JsonElement.DeepEquals(JsonElement.Parse(CompleteJson),
            Assert.Single(page.Data.GetProperty("events").EnumerateArray())));

        Assert.Equal(200, (await JournalRequest(token, "retire", PartitionJson, second, ticket)).Status);
        Assert.Equal(410, (await JournalRequest(token, "pull", WorkerRead, restarted, ticket)).Status);
    }

    [Fact]
    public async Task WorkersRequireFreshProofAfterFailureExpiryAndMigrationRollback()
    {
        await using var db = await LocalDatabase.CreateAsync();
        await PrepareWorkers(db);
        var cluster = Guid.NewGuid();
        var first = JournalHandler(db.ConnectionString, cluster);
        var second = JournalHandler(db.ConnectionString, cluster);
        var token = JournalToken("River");
        using var key = ECDsa.Create(ECCurve.NamedCurves.nistP256);

        var nonce = await WorkerChallenge(first, token);
        var invalid = Registration(key, "wrong-challenge").Replace("wrong-challenge", nonce);
        Assert.Equal(403, (await JournalRequest(token, "register", invalid, second)).Status);
        Assert.Equal(403, (await JournalRequest(token, "register", Registration(key, nonce), first)).Status);

        var ticket = await EnrolDevice(first, token, key);
        await db.WhileOfflineAsync(async () =>
        {
            var unavailable = await JournalRequest(token, "pull", WorkerRead, second, ticket);
            Assert.Equal(503, unavailable.Status);
            Assert.Equal("offline", unavailable.Data.GetProperty("issue").GetString());
        });
        Assert.Equal(200, (await JournalRequest(token, "pull", WorkerRead, second, ticket)).Status);
        var expired = Registration(key, await WorkerChallenge(first, token));
        await db.ExecuteAsync("UPDATE dbo.LearnerDeviceSession SET ExpiresAt = DATEADD(second, -1, SYSUTCDATETIME())");
        Assert.Equal(403, (await JournalRequest(token, "register", expired, second)).Status);
        var refused = await JournalRequest(token, "pull", WorkerRead, second, ticket);
        Assert.Equal(403, refused.Status);
        Assert.Equal("expired", refused.Data.GetProperty("issue").GetString());

        ticket = await EnrolDevice(second, token, key);
        var pending = Registration(key, await WorkerChallenge(first, token));
        await db.MigrateAsync("007-journal-role.down.sql");
        await db.MigrateAsync("006-sessions.down.sql");
        Assert.Equal(503, (await JournalRequest(token, "pull", WorkerRead, first, ticket)).Status);
        await db.MigrateAsync("006-sessions.up.sql");
        await db.MigrateAsync("007-journal-role.up.sql");
        Assert.Equal(403, (await JournalRequest(token, "pull", WorkerRead, first, ticket)).Status);
        Assert.Equal(403, (await JournalRequest(token, "register", pending, second)).Status);
        var renewed = await EnrolDevice(first, token, key);
        Assert.Equal(200, (await JournalRequest(token, "pull", WorkerRead, second, renewed)).Status);
    }

    [Fact]
    public async Task RestoredCopyCannotReopenPendingChallengesOrLiveTickets()
    {
        await using var db = await LocalDatabase.CreateAsync();
        await PrepareWorkers(db);
        var cluster = Guid.NewGuid();
        var original = JournalHandler(db.ConnectionString, cluster);
        var token = JournalToken("River");
        using var key = ECDsa.Create(ECCurve.NamedCurves.nistP256);
        var ticket = await EnrolDevice(original, token, key);
        var pending = Registration(key, await WorkerChallenge(original, token));
        await db.RestoreCopyAsync(async () =>
        {
            Assert.Equal(200, (await JournalRequest(token, "register", pending, original)).Status);
        }, async copy =>
        {
            // Even reusing the old deployment ID cannot revive the consumed proof.
            var restored = JournalHandler(copy.ConnectionString, cluster);
            Assert.Equal(403, (await JournalRequest(token, "register", pending, restored)).Status);
            Assert.Equal(403, (await JournalRequest(token, "pull", WorkerRead, restored, ticket)).Status);
            var fresh = await EnrolDevice(restored, token, key);
            Assert.Equal(200, (await JournalRequest(token, "pull", WorkerRead, restored, fresh)).Status);
        });
        Assert.Equal(200, (await JournalRequest(token, "pull", WorkerRead, original, ticket)).Status);
    }

    [Fact]
    public async Task UnansweredChallengesAreBoundedPerLearnerAndExpiryFreesCapacity()
    {
        await using var db = await LocalDatabase.CreateAsync();
        await PrepareWorkers(db);
        await db.MigrateAsync("007-journal-role.up.sql");
        var api = JournalHandler(db.ConnectionString);
        var token = JournalToken("River");
        var first = await WorkerChallenge(api, token);
        // Fill the other slots without making 63 HTTP requests.
        await db.ExecuteAsync("""
            INSERT dbo.LearnerDeviceSession
            SELECT TOP (63) CONVERT(binary(32), NEWID()), s.TargetHash, s.SourceDatabase, s.LearnerId,
                   s.DeviceId, NULL, DATEADD(minute, 1, SYSUTCDATETIME())
            FROM dbo.LearnerDeviceSession s CROSS JOIN sys.all_objects;
            """);
        Assert.Equal(503, (await JournalRequest(token, "challenge", ChallengeBody, api)).Status);
        await WorkerChallenge(api, JournalToken("river"));
        // Consuming a challenge at the cap still allows the ticket to be issued.
        using var key = ECDsa.Create(ECCurve.NamedCurves.nistP256);
        Assert.Equal(200, (await JournalRequest(token, "register", Registration(key, first), api)).Status);
        await WorkerChallenge(api, token);
        await db.ExecuteAsync("UPDATE dbo.LearnerDeviceSession SET ExpiresAt = DATEADD(second, -1, SYSUTCDATETIME())");
        await WorkerChallenge(api, token);
        await db.ExecuteAsync("""
            IF (SELECT COUNT(*) FROM dbo.LearnerDeviceSession) <> 1
                THROW 51032, 'Expired sessions were not reclaimed.', 1;
            """);
    }
}
