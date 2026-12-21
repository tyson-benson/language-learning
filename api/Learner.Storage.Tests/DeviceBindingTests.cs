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

    [Fact]
    public async Task RestoreRetiresOnlyTheRecordedDevicesIncludingThoseFirstSeenAfterBackup()
    {
        var ct = TestContext.Current.CancellationToken;
        await using var db = await LocalDatabase.CreateAsync();
        await Upgrade(db);
        var owner = (await Open(db).DeviceStatusAsync(ct)).LearnerId;
        var phone = NewKey(owner);
        var laptop = NewKey(owner) with { DeviceId = "33-44" };
        var late = NewKey(owner) with { DeviceId = "55-66" };
        var earlier = NewKey(owner) with { DeviceId = "77-88" };
        var sibling = NewKey(owner);
        var neighbour = NewKey((await Open(db, subject: "alice").DeviceStatusAsync(ct)).LearnerId);
        foreach (var key in new[] { phone, laptop, earlier })
            await Open(db, key).RegisterSyncDeviceAsync(key.DeviceId, 1, ct);
        await Open(db, earlier).RetireSyncDeviceAsync(earlier.DeviceId, 1, ct);
        await Open(db, sibling, course: "ja-other").RegisterSyncDeviceAsync(Device, 1, ct);
        await Open(db, neighbour, "alice").RegisterSyncDeviceAsync(Device, 1, ct);
        var source = Open(db, phone);
        await source.PushAsync(Device, 1, 0, [], new GuestSeed($"guest:{Device}:0", [], [], 7), ct);
        await using var ledger = await db.AttachResetLedgerAsync(includeDevices: true);
        await ledger.WhileOfflineAsync(async () =>
            await Assert.ThrowsAsync<SqlException>(() => source.RetireSyncDeviceAsync(Device, 1, ct)));
        Assert.Equal(7, (await source.SyncProgressAsync(Device, 1, ct)).ReviewCount);
        await db.RestoreCopyAsync(async () =>
        {
            await source.RetireSyncDeviceAsync(Device, 1, ct);
            await Open(db, late).RegisterSyncDeviceAsync(late.DeviceId, 1, ct);
            await Open(db, late).RetireSyncDeviceAsync(late.DeviceId, 1, ct);
            var immutable = await Assert.ThrowsAsync<SqlException>(() => ledger.ExecuteAsync("DELETE dbo.Retirement"));
            Assert.Equal(51025, immutable.Number);
        }, async copy =>
        {
            await ledger.WhileOfflineAsync(async () =>
                await Assert.ThrowsAsync<SqlException>(() => copy.ReconcileRetirementsAsync(owner, ct)));
            await copy.ReconcileRetirementsAsync(owner, ct);
            await copy.ReconcileRetirementsAsync(owner, ct);
            foreach (var key in new[] { earlier, phone, late })
            {
                var stale = Open(copy, key);
                await Assert.ThrowsAsync<DeviceRetiredException>(() => stale.RegisterSyncDeviceAsync(key.DeviceId, 1, ct));
                await Assert.ThrowsAsync<DeviceRetiredException>(() => stale.ReadSyncAsync(key.DeviceId, 1, 0, 1, ct));
                await Assert.ThrowsAsync<DeviceRetiredException>(() => stale.PushAsync(key.DeviceId, 1, 0, [],
                    new GuestSeed($"guest:{key.DeviceId}:0", [], [], 7), ct));
            }
            var replacement = NewKey(owner) with { DeviceId = late.DeviceId };
            await Assert.ThrowsAsync<UnauthorizedAccessException>(() =>
                Open(copy, replacement).RegisterSyncDeviceAsync(late.DeviceId, 1, ct));
            Assert.Equal(7, (await Open(copy, laptop).SyncProgressAsync(laptop.DeviceId, 1, ct)).ReviewCount);
            Assert.Equal(owner, await Open(copy, sibling, course: "ja-other").RegisterSyncDeviceAsync(Device, 1, ct));
            Assert.Equal(neighbour.LearnerId, await Open(copy, neighbour, "alice").RegisterSyncDeviceAsync(Device, 1, ct));
            var blocked = await Assert.ThrowsAsync<SqlException>(() =>
                Open(copy, laptop).RetireSyncDeviceAsync(laptop.DeviceId, 1, ct));
            Assert.Equal(51027, blocked.Number);

            // Simulate a missing record in a damaged ledger, bypassing the normal guard.
            await ledger.ExecuteAsync("""
                DISABLE TRIGGER dbo.ImmutableRetirement ON dbo.Retirement;
                DELETE TOP (1) FROM dbo.Retirement;
                """);
            var missing = await Assert.ThrowsAsync<SqlException>(() => copy.ReconcileRetirementsAsync(owner, ct));
            Assert.Equal(51030, missing.Number);
        });
        Assert.Equal(7, (await Open(db, laptop).SyncProgressAsync(laptop.DeviceId, 1, ct)).ReviewCount);
    }

    [Fact]
    public async Task RestoreReconcilesTheAccountGenerationBeforeApplyingCourseRetirements()
    {
        var ct = TestContext.Current.CancellationToken;
        await using var db = await LocalDatabase.CreateAsync();
        await Upgrade(db);
        var admin = Open(db);
        var owner = (await admin.DeviceStatusAsync(ct)).LearnerId;
        var original = NewKey(owner);
        var missing = NewKey(owner) with { DeviceId = "33-44" };
        var next = NewKey(owner) with { DeviceId = "55-66" };
        await Open(db, original).RegisterSyncDeviceAsync(Device, 1, ct);
        await using var ledger = await db.AttachResetLedgerAsync(includeDevices: true);
        await db.RestoreCopyAsync(async () =>
        {
            await Open(db, missing).RegisterSyncDeviceAsync(missing.DeviceId, 1, ct);
            Assert.Equal(2, await admin.ResetStudyAsync(1, ct));
            await Open(db, next).RegisterSyncDeviceAsync(next.DeviceId, 2, ct);
            await Open(db, next).RetireSyncDeviceAsync(next.DeviceId, 2, ct);
        }, async copy =>
        {
            var stale = await Assert.ThrowsAsync<SqlException>(() => copy.ReconcileRetirementsAsync(owner, ct));
            Assert.Equal(51029, stale.Number);
            Assert.Equal(2, await ledger.ReconcileFromLedgerAsync(Open(copy), owner, ct));
            await copy.ReconcileRetirementsAsync(owner, ct);
            foreach (var key in new[] { original, missing, next })
                await Assert.ThrowsAsync<DeviceRetiredException>(() =>
                    Open(copy, key).RegisterSyncDeviceAsync(key.DeviceId, 2, ct));
            // Reset retired the missing ID everywhere. A later retirement only affects its own course.
            await Assert.ThrowsAsync<DeviceRetiredException>(() =>
                Open(copy, missing, course: "ja-other").RegisterSyncDeviceAsync(missing.DeviceId, 2, ct));
            Assert.Equal(owner, await Open(copy, next, course: "ja-other").RegisterSyncDeviceAsync(next.DeviceId, 2, ct));
        });
    }
}
