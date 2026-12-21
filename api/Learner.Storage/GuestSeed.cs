using System.Text.Json;
using System.Text.RegularExpressions;

namespace Learner.Storage;

public sealed record GuestCard(string SessionId, string CardId, long Stage, long DueAt);

// Mirrors checkSeed in platform/sync/protocol.ts. The course and owner come
// from the connection. The key only identifies the source guest journal.
public sealed record GuestSeed(string Key, string[] Completed, GuestCard[] Cards, long ReviewCount)
{
    private static readonly JsonSerializerOptions Options = new(JsonSerializerDefaults.Strict)
    {
        PropertyNamingPolicy = JsonNamingPolicy.CamelCase,
        MaxDepth = 4
    };

    private static ArgumentException Invalid() => new("Invalid guest summary.");

    public static GuestSeed Parse(string json, string? deviceId = null)
    {
        try
        {
            var seed = JsonSerializer.Deserialize<GuestSeed>(json, Options) ?? throw Invalid();
            seed.Validate(deviceId);
            return seed;
        }
        catch (Exception error) when (error is JsonException or ArgumentException)
        {
            // Do not include rejected fields or user data in diagnostics.
            throw Invalid();
        }
    }

    internal void Validate(string? deviceId = null)
    {
        if (Key is null || Key.Length > 160 || Completed is null || Cards is null ||
            ReviewCount is < 0 or > LearningEvent.MaxSafeInteger) throw Invalid();
        var match = Regex.Match(Key, @"\Aguest:([0-9-]+):(0|[1-9][0-9]*)\z");
        if (!match.Success || (deviceId != null && match.Groups[1].Value != deviceId) ||
            !long.TryParse(match.Groups[2].Value, out var reset) || reset > LearningEvent.MaxSafeInteger)
            throw Invalid();

        var sessions = new HashSet<string>(StringComparer.Ordinal);
        foreach (var session in Completed)
        {
            LearningEvent.RequireId(session);
            if (!sessions.Add(session)) throw Invalid();
        }
        var cards = new HashSet<(string, string)>();
        foreach (var card in Cards)
        {
            if (card is null || card.Stage is < 0 or > LearningEvent.MaxSafeInteger ||
                card.DueAt is < 0 or > LearningEvent.MaxSafeInteger) throw Invalid();
            LearningEvent.RequireId(card.SessionId);
            LearningEvent.RequireId(card.CardId);
            if (!cards.Add((card.SessionId, card.CardId))) throw Invalid();
        }
    }

    // Constructor arguments can come from callers other than Parse. Keep
    // array order because the browser fingerprint includes it on retry.
    public string CanonicalJson()
    {
        Validate();
        return JsonSerializer.Serialize(this, Options);
    }
}
