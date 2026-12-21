using System.Security.Cryptography;
using System.Text;
using Learner.Storage;

namespace Learner.Api;

internal sealed record DeviceTarget(ExternalIdentity Identity, string Language, string CourseId, long Generation);
internal sealed record DeviceLogin(DeviceTarget Target, DeviceBinding Binding);

internal sealed record DeviceSession(Guid Owner, string Device, string? PublicKey = null);

internal interface IDeviceSessions
{
    Task StoreAsync(DeviceTarget target, string token, DeviceSession session, CancellationToken ct);
    Task<DeviceSession> ReadAsync(DeviceTarget target, string token, bool challenge, CancellationToken ct);
}

internal sealed class JournalDevices(IDeviceSessions sessions)
{
    private async Task<string> IssueAsync(DeviceTarget target, DeviceSession session, CancellationToken ct)
    {
        var token = Convert.ToHexString(RandomNumberGenerator.GetBytes(32));
        await sessions.StoreAsync(target, token, session, ct);
        return token;
    }

    public Task<string> BeginAsync(DeviceTarget target, Guid owner, string device, CancellationToken ct) =>
        IssueAsync(target, new(owner, device), ct);

    public async Task<DeviceLogin> ProveAsync(DeviceTarget target, string device, string challenge,
        string publicKey, string signature, CancellationToken ct)
    {
        // Consume once, including on rejection. Re-enrolment after an
        // interrupted response uses the same durable key and a new challenge.
        var attempt = await sessions.ReadAsync(target, challenge, true, ct);
        if (attempt.Device != device ||
            publicKey is not { Length: 124 } || signature is not { Length: 88 })
            throw new UnauthorizedAccessException();
        try
        {
            var spki = Convert.FromBase64String(publicKey);
            var proof = Convert.FromBase64String(signature);
            using var key = ECDsa.Create();
            key.ImportSubjectPublicKeyInfo(spki, out int read);
            if (read != 91 || spki.Length != read || proof.Length != 64 ||
                key.ExportParameters(false).Curve.Oid.Value != ECCurve.NamedCurves.nistP256.Oid.Value ||
                Convert.ToBase64String(key.ExportSubjectPublicKeyInfo()) != publicKey ||
                !key.VerifyData(Encoding.UTF8.GetBytes("Aobane sync v1\n" + challenge), proof,
                    HashAlgorithmName.SHA256, DSASignatureFormat.IeeeP1363FixedFieldConcatenation))
                throw new UnauthorizedAccessException();
        }
        catch (Exception ex) when (ex is CryptographicException or FormatException or ArgumentException or NotSupportedException)
        {
            throw new UnauthorizedAccessException();
        }
        return new(target, new DeviceBinding(attempt.Owner, device, publicKey));
    }

    public Task<string> GrantAsync(DeviceLogin login, CancellationToken ct) =>
        IssueAsync(login.Target, new(login.Binding.LearnerId, login.Binding.DeviceId, login.Binding.PublicKey), ct);

    public async Task<DeviceBinding> ResolveAsync(DeviceTarget target, string ticket, CancellationToken ct)
    {
        var session = await sessions.ReadAsync(target, ticket, false, ct);
        return new(session.Owner, session.Device, session.PublicKey ?? throw new UnauthorizedAccessException());
    }
}
