using System.Text.Json;
using Learner.Storage;

namespace Learner.Api;

public sealed record ProfileEntry(Guid LearnerId, Profile? Profile, string ETag);

public interface IProfileStore
{
    Task<ProfileEntry> GetAsync(ExternalIdentity identity, CancellationToken ct);
    Task<ProfileEntry?> ReplaceAsync(ExternalIdentity identity, string expected, Profile profile, CancellationToken ct);
}

public sealed class SqlProfileStore(string connectionString) : IProfileStore
{
    internal string Connection { get; } = connectionString;
    private readonly SqlProfiles database = new(connectionString);

    public async Task<ProfileEntry> GetAsync(ExternalIdentity identity, CancellationToken ct) =>
        Decode(await database.GetAsync(identity.Issuer, identity.Subject, ct));

    public async Task<ProfileEntry?> ReplaceAsync(ExternalIdentity identity, string expected, Profile profile, CancellationToken ct)
    {
        var stored = await database.ReplaceAsync(identity.Issuer, identity.Subject, expected,
            JsonSerializer.Serialize(profile, LearnerApi.ProfileJson), ct);
        return stored is null ? null : Decode(stored);
    }

    private static ProfileEntry Decode(StoredProfile stored)
    {
        if (stored.Json == null) return new(stored.LearnerId, null, stored.ETag);
        try
        {
            var profile = JsonSerializer.Deserialize<Profile>(stored.Json, LearnerApi.ProfileJson);
            if (profile?.IsValid() == true) return new(stored.LearnerId, profile, stored.ETag);
        }
        catch (JsonException) { }
        throw new ProfileUnavailableException();
    }
}
