using System.Security.Cryptography;
using System.Text;
using Learner.Storage;

namespace Learner.Api;

internal sealed record DeviceTarget(ExternalIdentity Identity, string Language, string CourseId, long Generation);
internal sealed record DeviceLogin(DeviceTarget Target, DeviceBinding Binding);

// One loopback host owns this bounded, short-lived state. A restart requires
// a fresh proof. Only the public key and registration are durable in SQL.
internal sealed class JournalDevices(TimeProvider time)
{
    private sealed record Challenge(DeviceTarget Target, Guid Owner, string Device);
    private readonly Cache<Challenge> challenges = new(time, TimeSpan.FromMinutes(1));
    private readonly Cache<DeviceLogin> tickets = new(time, TimeSpan.FromMinutes(5));

    public string Begin(DeviceTarget target, Guid owner, string device) =>
        challenges.Issue(new(target, owner, device));

    public DeviceLogin Prove(DeviceTarget target, string device, string challenge, string publicKey, string signature)
    {
        // Consume once, including on rejection. Re-enrolment after an
        // interrupted response uses the same durable key and a new challenge.
        var attempt = challenges.Get(challenge, consume: true);
        if (attempt.Target != target || attempt.Device != device ||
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

    public string Grant(DeviceLogin login) => tickets.Issue(login);

    public DeviceBinding Resolve(DeviceTarget target, string ticket)
    {
        var login = tickets.Get(ticket, consume: false);
        if (login.Target != target) throw new UnauthorizedAccessException();
        return login.Binding;
    }

    private sealed class Cache<T>(TimeProvider time, TimeSpan lifetime)
    {
        private readonly Dictionary<string, (T Value, DateTimeOffset Until)> entries = new(StringComparer.Ordinal);

        public string Issue(T item)
        {
            lock (entries)
            {
                var now = time.GetUtcNow();
                if (entries.Count >= 1024)
                {
                    foreach (var pair in entries.Where(p => p.Value.Until <= now).ToArray())
                        entries.Remove(pair.Key);
                    if (entries.Count >= 1024) throw new InvalidOperationException("Device login capacity reached.");
                }
                var id = Convert.ToHexString(RandomNumberGenerator.GetBytes(32));
                entries.Add(id, (item, now + lifetime));
                return id;
            }
        }

        public T Get(string id, bool consume)
        {
            lock (entries)
            {
                if (id is not { Length: 64 } || !entries.TryGetValue(id, out var entry))
                    throw new UnauthorizedAccessException();
                var expired = entry.Until <= time.GetUtcNow();
                if (consume || expired) entries.Remove(id);
                if (expired) throw new UnauthorizedAccessException();
                return entry.Value;
            }
        }
    }
}
