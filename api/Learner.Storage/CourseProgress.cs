using System.Text.Json;
using System.Text.Json.Serialization;

namespace Learner.Storage;

// The journal supplies each accepted event once, scoped to one learner and course.
// Receipt order can differ from the replay order in platform/learning-events.ts.
public sealed class CourseProgress
{
    private readonly HashSet<string> completed = [];
    private readonly HashSet<string> senses = [];
    private readonly Dictionary<string, LearningEvent> audio = [];
    private readonly Dictionary<string, LearningEvent> exercises = [];
    private readonly Dictionary<(string Session, string Card), LearningEvent> reviews = [];

    public long? ActiveMs { get; private set; }
    public long ReviewCount { get; private set; }

    public bool Completed(string sessionId) => completed.Contains(sessionId);
    public bool SavedWord(string senseId) => senses.Contains(senseId);
    public LearningEvent? Audio(string sessionId) => audio.GetValueOrDefault(sessionId);
    public LearningEvent? Practice(string sessionId) =>
        exercises.GetValueOrDefault(sessionId) is { Type: "practice" } practice ? practice : null;
    public LearningEvent? Review(string sessionId, string cardId) => reviews.GetValueOrDefault((sessionId, cardId));

    public IReadOnlyList<LearningEvent> Due(long now)
    {
        if (now is < 0 or > 9_007_199_254_740_991) throw new ArgumentOutOfRangeException(nameof(now));
        return reviews.Values.Where(e => e.DueAt <= now)
            .OrderBy(e => e.DueAt)
            .ThenBy(e => e.SessionId, StringComparer.Ordinal)
            .ThenBy(e => e.CardId, StringComparer.Ordinal)
            .ToArray();
    }

    public void Apply(LearningEvent e)
    {
        switch (e.Type)
        {
            case "active":
                ActiveMs = checked((ActiveMs ?? 0) + e.DurationMs!.Value);
                break;
            case "save-word":
                senses.Add(e.SenseId!);
                break;
            case "checkpoint":
                KeepLatest(audio, e.SessionId, e);
                break;
            case "complete":
            case "practice":
                // A completion retires practice. Keep it as the latest event so a
                // delayed earlier turn cannot revive that attempt after restore.
                if (e.Type == "complete") completed.Add(e.SessionId);
                KeepLatest(exercises, e.SessionId, e);
                break;
            case "review":
                ReviewCount = checked(ReviewCount + 1);
                KeepLatest(reviews, (e.SessionId, e.CardId!), e);
                break;
            // Attempts, listens and help are evidence in the journal only.
        }
    }

    private static void KeepLatest<TKey>(Dictionary<TKey, LearningEvent> index, TKey key, LearningEvent next)
        where TKey : notnull
    {
        if (!index.TryGetValue(key, out var prior) || Compare(next, prior) > 0) index[key] = next;
    }

    private static int Compare(LearningEvent a, LearningEvent b)
    {
        var order = a.OccurredAt.CompareTo(b.OccurredAt);
        if (order == 0) order = string.CompareOrdinal(a.DeviceId, b.DeviceId);
        if (order == 0) order = a.Sequence.CompareTo(b.Sequence);
        return order == 0 ? string.CompareOrdinal(a.EventId, b.EventId) : order;
    }

    private sealed record State(int Version, long? ActiveMs, long ReviewCount, string[] Completed,
        string[] Senses, LearningEvent[] Latest);

    // Store the original validated v1 fields, never computed properties or
    // a second, escaped JSON string. Revalidate the winners when reading.
    private sealed class EventConverter : JsonConverter<LearningEvent>
    {
        public override LearningEvent Read(ref Utf8JsonReader reader, Type type, JsonSerializerOptions options)
        {
            using var doc = JsonDocument.ParseValue(ref reader);
            return LearningEvent.Parse(doc.RootElement.GetRawText());
        }

        public override void Write(Utf8JsonWriter writer, LearningEvent value, JsonSerializerOptions options) =>
            writer.WriteRawValue(value.CanonicalJson, skipInputValidation: true);
    }

    private static readonly JsonSerializerOptions Options = new(JsonSerializerDefaults.Strict)
    {
        PropertyNamingPolicy = JsonNamingPolicy.CamelCase,
        Converters = { new EventConverter() }
    };

    public string Snapshot()
    {
        var latest = audio.Values.Concat(exercises.Values).Concat(reviews.Values)
            .OrderBy(e => e.EventId, StringComparer.Ordinal).ToArray();
        return JsonSerializer.Serialize(new State(1, ActiveMs, ReviewCount,
            completed.Order(StringComparer.Ordinal).ToArray(), senses.Order(StringComparer.Ordinal).ToArray(), latest),
            Options);
    }

    public static CourseProgress Restore(string json)
    {
        const string error = "Invalid course snapshot.";
        try
        {
            var state = JsonSerializer.Deserialize<State>(json, Options);
            if (state is not { Version: 1 } || state.ActiveMs is <= 0)
                throw new InvalidDataException(error);

            var result = new CourseProgress { ActiveMs = state.ActiveMs };
            foreach (var id in state.Completed.Concat(state.Senses)) LearningEvent.RequireId(id);
            result.completed.UnionWith(state.Completed);
            result.senses.UnionWith(state.Senses);

            var ids = new HashSet<string>();
            foreach (var e in state.Latest)
            {
                if (e is null || !ids.Add(e.EventId) || e.Type is not ("checkpoint" or "complete" or "practice" or "review"))
                    throw new InvalidDataException(error);
                result.Apply(e);
            }
            if (result.audio.Count + result.exercises.Count + result.reviews.Count != state.Latest.Length ||
                result.completed.Count != state.Completed.Length || !result.completed.All(result.exercises.ContainsKey) ||
                result.senses.Count != state.Senses.Length || result.ReviewCount > state.ReviewCount ||
                result.ReviewCount == 0 && state.ReviewCount != 0)
                throw new InvalidDataException(error);
            // Only the winning schedule per card is retained. Restore the total
            // separately so late grades count once even if they lose the tie.
            result.ReviewCount = state.ReviewCount;
            return result;
        }
        catch (Exception ex) when (ex is JsonException or ArgumentException)
        {
            throw new InvalidDataException(error);
        }
    }
}
