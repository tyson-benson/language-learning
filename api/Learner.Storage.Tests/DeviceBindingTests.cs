using System.Security.Cryptography;
using Microsoft.Data.SqlClient;
using Xunit;

namespace Learner.Storage.Tests;

public class DeviceBindingTests
{
    private const string Device = "11-22";
    private static SqlJournal Open(LocalDatabase db, DeviceBinding? binding = null,
        string subject = "Alice", string course = "ja-aobane") =>
        new(db.ConnectionString, "issuer-A", subject, "ja", course, binding);

    private static DeviceBinding NewKey(Guid owner)
    {
        using var key = ECDsa.Create(ECCurve.NamedCurves.nistP256);
        return new(owner, Device, Convert.ToBase64String(key.ExportSubjectPublicKeyInfo()));
    }

    private static async Task Upgrade(LocalDatabase db)
    {
        await db.MigrateAsync("003-sync.up.sql");
        await db.MigrateAsync("004-reset.up.sql");
        await db.MigrateAsync("005-devices.up.sql");
    }

    [Fact]
    public async Task ConcurrentFirstProofsBindOnlyOneKeyAndAllOperationsRecheckIt()
    {
        var ct = TestContext.Current.CancellationToken;
        await using var db = await LocalDatabase.CreateAsync();
        await Upgrade(db);
        var (owner, generation) = await Open(db).DeviceStatusAsync(ct);
        Assert.Equal(1, generation);
        var a = NewKey(owner);
        var b = NewKey(owner);
        async Task<DeviceBinding?> Compete(DeviceBinding key)
        {
            try
            {
                Assert.Equal(owner, await Open(db, key).RegisterSyncDeviceAsync(Device, 1, ct));
                return key;
            }
            catch (UnauthorizedAccessException) { return null; }
        }
        var results = await Task.WhenAll(Compete(a), Compete(b));
        var winner = Assert.Single(results.OfType<DeviceBinding>());
        var impostor = Open(db, winner == a ? b : a);
        var original = Open(db, winner);
        Assert.Equal(owner, await original.RegisterSyncDeviceAsync(Device, 1, ct));
        await Assert.ThrowsAsync<UnauthorizedAccessException>(() => original.RegisterSyncDeviceAsync("33-44", 1, ct));
        await Assert.ThrowsAsync<UnauthorizedAccessException>(() => impostor.ReadSyncAsync(Device, 1, 0, 64, ct));
        await Assert.ThrowsAsync<UnauthorizedAccessException>(() => impostor.RetireSyncDeviceAsync(Device, 1, ct));
        await Assert.ThrowsAsync<UnauthorizedAccessException>(() => impostor.PushAsync(Device, 1, 0, [],
            new GuestSeed("guest:11-22:0", [], [], 1), ct));
        Assert.Null((await original.ReadSyncAsync(Device, 1, 0, 64, ct)).Seed);

        // A second learner or another course may independently own the same ID.
        var otherOwner = (await Open(db, subject: "alice").DeviceStatusAsync(ct)).LearnerId;
        Assert.NotEqual(owner, otherOwner);
        await Assert.ThrowsAsync<UnauthorizedAccessException>(() =>
            Open(db, winner, "alice").RegisterSyncDeviceAsync(Device, 1, ct));
        var other = Open(db, NewKey(otherOwner), "alice");
        var course = Open(db, NewKey(owner), course: "ja-other");
        await other.RegisterSyncDeviceAsync(Device, 1, ct);
        await course.RegisterSyncDeviceAsync(Device, 1, ct);
        await original.RetireSyncDeviceAsync(Device, 1, ct);
        var retired = await Assert.ThrowsAsync<DeviceRetiredException>(() =>
            Open(db, winner).RegisterSyncDeviceAsync(Device, 1, ct));
        Assert.Equal(owner, retired.Owner);
        Assert.Empty((await other.ReadSyncAsync(Device, 1, 0, 64, ct)).Page.Events);
        Assert.Empty((await course.ReadSyncAsync(Device, 1, 0, 64, ct)).Page.Events);
    }

    [Fact]
    public async Task LegacyDevicesCannotBeClaimedAndRollbackPreservesTheOriginalKey()
    {
        var ct = TestContext.Current.CancellationToken;
        await using var db = await LocalDatabase.CreateAsync();
        await db.MigrateAsync("003-sync.up.sql");
        await db.MigrateAsync("004-reset.up.sql");
        var admin = Open(db);
        var owner = await admin.RegisterSyncDeviceAsync(Device, 1, ct);
        await Assert.ThrowsAsync<InvalidOperationException>(() => admin.DeviceStatusAsync(ct));
        await db.MigrateAsync("005-devices.up.sql");
        await db.MigrateAsync("005-devices.up.sql");
        await Assert.ThrowsAsync<UnauthorizedAccessException>(() =>
            Open(db, NewKey(owner)).RegisterSyncDeviceAsync(Device, 1, ct));
        await Assert.ThrowsAsync<UnauthorizedAccessException>(() => admin.RegisterSyncDeviceAsync("33-44", 1, ct));

        var bound = Open(db, NewKey(owner) with { DeviceId = "33-44" });
        await bound.RegisterSyncDeviceAsync("33-44", 1, ct);
        await db.MigrateAsync("005-devices.down.sql");
        await Assert.ThrowsAsync<SqlException>(() => bound.ReadSyncAsync("33-44", 1, 0, 1, ct));
        await db.MigrateAsync("005-devices.up.sql");
        Assert.Equal(owner, await bound.RegisterSyncDeviceAsync("33-44", 1, ct));
        await Assert.ThrowsAsync<JournalStaleException>(() => bound.ReadSyncAsync("33-44", 2, 0, 1, ct));
        Assert.Equal(2, await admin.ResetStudyAsync(1, ct));
        Assert.Equal(2, (await admin.DeviceStatusAsync(ct)).Generation);
        await Assert.ThrowsAsync<DeviceRetiredException>(() => bound.ReadSyncAsync("33-44", 1, 0, 1, ct));
        await Assert.ThrowsAsync<DeviceRetiredException>(() => bound.RegisterSyncDeviceAsync("33-44", 2, ct));
    }

    [Fact]
    public async Task ARegistrationAfterBackupCannotAuthoriseAnEarlierRestoredCopy()
    {
        var ct = TestContext.Current.CancellationToken;
        await using var db = await LocalDatabase.CreateAsync();
        await Upgrade(db);
        var key = NewKey((await Open(db).DeviceStatusAsync(ct)).LearnerId);
        await db.RestoreCopyAsync(async () =>
        {
            await Open(db, key).RegisterSyncDeviceAsync(Device, 1, ct);
        }, async restored =>
        {
            var stale = Open(restored, key);
            await Assert.ThrowsAsync<UnauthorizedAccessException>(() => stale.ReadSyncAsync(Device, 1, 0, 1, ct));
            await Assert.ThrowsAsync<UnauthorizedAccessException>(() => stale.RetireSyncDeviceAsync(Device, 1, ct));
        });
        Assert.Empty((await Open(db, key).ReadSyncAsync(Device, 1, 0, 1, ct)).Page.Events);
    }
}
