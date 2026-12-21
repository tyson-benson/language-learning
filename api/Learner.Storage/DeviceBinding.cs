namespace Learner.Storage;

// The API verifies possession before constructing this binding. Only the
// canonical P-256 SubjectPublicKeyInfo is retained. No session ticket enters SQL.
public sealed record DeviceBinding(Guid LearnerId, string DeviceId, string PublicKey);

public sealed partial class SqlJournal
{
    private readonly DeviceBinding? binding;
    private readonly byte[]? publicKey;

    private static byte[] DecodeDeviceKey(DeviceBinding device)
    {
        LearningEvent.RequireId(device.DeviceId);
        var bytes = new byte[91];
        if (device.LearnerId == Guid.Empty || device.PublicKey is not { Length: 124 } ||
            !Convert.TryFromBase64String(device.PublicKey, bytes, out var count) ||
            count != bytes.Length || Convert.ToBase64String(bytes) != device.PublicKey)
            throw new ArgumentException("Invalid device binding.");
        return bytes;
    }

    // Only the server can supply the learner and current generation. RunAsync
    // checks both the signed identity and the current course enrolment.
    public Task<(Guid LearnerId, long Generation)> DeviceStatusAsync(CancellationToken ct = default) =>
        RunAsync(false, session =>
        {
            if (!session.BindingsEnabled) throw new InvalidOperationException("Device migration required.");
            return Task.FromResult((session.Owner, session.Generation));
        }, ct, statusOnly: true);
}
