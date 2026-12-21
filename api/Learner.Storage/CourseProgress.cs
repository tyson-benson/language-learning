using System.Text.Json;
using System.Text.Json.Serialization;

namespace Learner.Storage;

// The journal keeps the learner's original stage and due time on LearningEvent.
// A shared schedule can differ after replaying grades from other devices.
// A card inherited from guest storage has no event ID until its first grade.
public sealed record CardSchedule(string SessionId, string CardId, string? EventId, long Stage, long DueAt);

// The journal supplies each accepted event once, scoped to one learner and course.
// Receipt order can differ from the replay order in platform/learning-events.ts.
public sealed class CourseProgress
{
    private readonly HashSet<string> completed = [];
    private readonly HashSet<string> senses = [];
    private readonly Dictionary<string, LearningEvent> audio = [];
    private readonly Dictionary<string, LearningEvent> exercises = [];
    private readonly Dictionary<(string Session, string Card), ReviewTrail> reviews = [];
    private Dictionary<(string Session, string Card), CardSchedule>? seeded;

    public long? ActiveMs { get; private set; }
    public long ReviewCount { get; private set; }

    public bool Completed(string sessionId) => completed.Contains(sessionId);
    public bool SavedWord(string senseId) => senses.Contains(senseId);
    public LearningEvent? Audio(string sessionId) => audio.GetValueOrDefault(sessionId);
    public LearningEvent? Practice(string sessionId) =>
        exercises.GetValueOrDefault(sessionId) is { Type: "practice" } practice ? practice : null;
    public CardSchedule? Review(string sessionId, string cardId) => seeded is null
        ? reviews.GetValueOrDefault((sessionId, cardId))?.Schedule()
        : seeded.GetValueOrDefault((sessionId, cardId));

    public IReadOnlyList<CardSchedule> Due(long now)
    {
        if (now is < 0 or > LearningEvent.MaxSafeInteger) throw new ArgumentOutOfRangeException(nameof(now));
        var schedules = seeded?.Values ?? reviews.Values.Select(card => card.Schedule());
        return schedules.Where(e => e.DueAt <= now)
            .OrderBy(e => e.DueAt)
            .ThenBy(e => e.SessionId, StringComparer.Ordinal)
            .ThenBy(e => e.CardId, StringComparer.Ordinal)
            .ToArray();
    }

    // Overlay the immutable baseline only after restoring the journal. This
    // also covers imports that arrive after other devices have graded cards.
    // Validate the combined view before changing any observable totals.
    public void ApplySeed(GuestSeed seed)
    {
        RequireJournal();
        seed.Validate();
        if (ReviewCount > LearningEvent.MaxSafeInteger - seed.ReviewCount)
            throw new InvalidDataException("Invalid combined review count.");
        var cards = seed.Cards.ToDictionary(c => (c.SessionId, c.CardId),
            c => new CardSchedule(c.SessionId, c.CardId, null, c.Stage, c.DueAt));
        foreach (var (key, trail) in reviews)
            cards[key] = cards.TryGetValue(key, out var start) ? trail.Schedule(start.Stage) : trail.Schedule();

        completed.UnionWith(seed.Completed);
        ReviewCount += seed.ReviewCount;
        seeded = cards;
    }

    private void RequireJournal()
    {
        if (seeded != null) throw new InvalidOperationException("The guest summary view is read-only.");
    }

    public void Apply(LearningEvent e)
    {
        RequireJournal();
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
                var key = (e.SessionId, e.CardId!);
                if (!reviews.TryGetValue(key, out var card))
                    reviews.Add(key, card = new(e.SessionId, e.CardId!, []));
                card.Add(new(new StudyOrder(e), e.Grade!.Value));
                ReviewCount = checked(ReviewCount + 1);
                break;
            // Attempts, listens and help are evidence in the journal only.
        }
    }

    private static void KeepLatest<TKey>(Dictionary<TKey, LearningEvent> index, TKey key, LearningEvent next)
        where TKey : notnull
    {
        if (!index.TryGetValue(key, out var prior) || new StudyOrder(next).CompareTo(new(prior)) > 0) index[key] = next;
    }

    [method: JsonConstructor]
    private readonly record struct StudyOrder(long OccurredAt, string DeviceId, long Sequence, string EventId)
        : IComparable<StudyOrder>
    {
        public StudyOrder(LearningEvent e) : this(e.OccurredAt, e.DeviceId, e.Sequence, e.EventId) { }

        public int CompareTo(StudyOrder other)
        {
            var order = OccurredAt.CompareTo(other.OccurredAt);
            if (order == 0) order = string.CompareOrdinal(DeviceId, other.DeviceId);
            if (order == 0) order = Sequence.CompareTo(other.Sequence);
            return order == 0 ? string.CompareOrdinal(EventId, other.EventId) : order;
        }
    }

    [method: JsonConstructor]
    private readonly record struct Mark(StudyOrder Order, int Grade) : IComparable<Mark>
    {
        public int CompareTo(Mark other) => Order.CompareTo(other.Order);
    }

    // An earlier grade can change every later interval. Keep just the ordered
    // inputs per card so replay after a snapshot does not need a journal scan.
    private sealed record ReviewTrail(string SessionId, string CardId, List<Mark> Grades)
    {
        private const long Day = 86_400_000;
        private static readonly int[] Intervals = [1, 3, 7, 14, 30, 60];
        private CardSchedule? cached;

        public void Add(Mark mark)
        {
            if (Grades.Count == 0 || Grades[^1].CompareTo(mark) < 0) Grades.Add(mark);
            else
            {
                var index = Grades.BinarySearch(mark);
                if (index >= 0) throw new InvalidDataException("Duplicate review.");
                Grades.Insert(~index, mark);
            }
            cached = null;
        }

        public CardSchedule Schedule() => cached ??= Schedule(0);

        public CardSchedule Schedule(long initialStage)
        {
            // nextReview clamps the signed 32-bit result of (stage | 0).
            int stage = Math.Clamp(unchecked((int)initialStage), 0, Intervals.Length - 1);
            long due = 0;
            foreach (var mark in Grades)
            {
                var at = mark.Order.OccurredAt;
                (stage, due) = mark.Grade switch
                {
                    0 => (0, at + 600_000),
                    1 => (Math.Max(0, stage - 1), at + Day),
                    2 => (Math.Min(stage + 1, Intervals.Length - 1), at + Intervals[stage] * Day),
                    _ => throw new InvalidDataException("Invalid review grade.")
                };
                if (due > LearningEvent.MaxSafeInteger) throw new InvalidDataException("Invalid review schedule.");
            }
            return new(SessionId, CardId, Grades[^1].Order.EventId, stage, due);
        }
    }

    private sealed record State(int Version, long? ActiveMs, long ReviewCount, string[] Completed,
        string[] Senses, LearningEvent[] Latest, ReviewTrail[] Reviews);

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
        RequireJournal();
        var latest = audio.Values.Concat(exercises.Values)
            .OrderBy(e => e.EventId, StringComparer.Ordinal).ToArray();
        var trails = reviews.Values.OrderBy(card => card.SessionId, StringComparer.Ordinal)
            .ThenBy(card => card.CardId, StringComparer.Ordinal).ToArray();
        // Validate the whole batch in study order before committing any receipts.
        foreach (var trail in trails) trail.Schedule();
        return JsonSerializer.Serialize(new State(2, ActiveMs, ReviewCount,
            completed.Order(StringComparer.Ordinal).ToArray(), senses.Order(StringComparer.Ordinal).ToArray(),
            latest, trails), Options);
    }

    public static CourseProgress Restore(string json)
    {
        const string error = "Invalid course snapshot.";
        try
        {
            var state = JsonSerializer.Deserialize<State>(json, Options);
            // v1 retained only the last observation per card. Rebuild it from
            // the original journal with RebuildAsync(fromStart: true).
            if (state is not { Version: 2 } || state.ActiveMs is <= 0)
                throw new InvalidDataException(error);

            var result = new CourseProgress { ActiveMs = state.ActiveMs };
            foreach (var id in state.Completed.Concat(state.Senses)) LearningEvent.RequireId(id);
            result.completed.UnionWith(state.Completed);
            result.senses.UnionWith(state.Senses);

            var ids = new HashSet<string>();
            foreach (var e in state.Latest)
            {
                if (e is null || !ids.Add(e.EventId) || e.Type is not ("checkpoint" or "complete" or "practice"))
                    throw new InvalidDataException(error);
                result.Apply(e);
            }
            foreach (var card in state.Reviews)
            {
                if (card is null || card.Grades.Count == 0 || !result.reviews.TryAdd((card.SessionId, card.CardId), card))
                    throw new InvalidDataException(error);
                LearningEvent.RequireId(card.SessionId);
                LearningEvent.RequireId(card.CardId);
                StudyOrder? previous = null;
                foreach (var mark in card.Grades)
                {
                    var order = mark.Order;
                    LearningEvent.RequireId(order.DeviceId);
                    LearningEvent.RequireId(order.EventId);
                    if (!ids.Add(order.EventId) || order.Sequence is < 1 or > LearningEvent.MaxSafeInteger ||
                        order.OccurredAt is < 0 or > LearningEvent.MaxSafeInteger ||
                        previous is { } prior && order.CompareTo(prior) <= 0)
                        throw new InvalidDataException(error);
                    previous = order;
                }
                card.Schedule();
                result.ReviewCount += card.Grades.Count;
            }
            if (result.audio.Count + result.exercises.Count != state.Latest.Length ||
                result.completed.Count != state.Completed.Length || !result.completed.All(result.exercises.ContainsKey) ||
                result.senses.Count != state.Senses.Length || result.ReviewCount != state.ReviewCount)
                throw new InvalidDataException(error);
            return result;
        }
        catch (Exception ex) when (ex is JsonException or ArgumentException)
        {
            throw new InvalidDataException(error);
        }
    }
}
