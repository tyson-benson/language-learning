using System.Text.Json;
using System.Text.RegularExpressions;

namespace Learner.Storage;

// Mirrors platform/learning-events.ts v1. Ownership is supplied separately
// by the verified principal and is never accepted in a submitted event.
public sealed class LearningEvent
{
    public string EventId { get; }
    public string DeviceId { get; }
    public string Revision { get; }
    public string SessionId { get; }
    public string Language { get; }
    public string CourseId { get; }
    public string Type { get; }
    public long Sequence { get; }
    public long OccurredAt { get; }
    public long? DurationMs { get; }
    public string? SenseId { get; }
    public string? CardId { get; }
    public int? Grade { get; }
    public long? DueAt { get; }
    public long? Stage { get; }
    public string? ChapterId { get; private set; }
    public string? CueId { get; private set; }
    public string? Delivery { get; private set; }
    public string? ActivityId { get; private set; }
    public string? TurnId { get; private set; }
    public string? SkillId { get; private set; }
    public string CanonicalJson { get; }

    internal const long MaxSafeInteger = 9_007_199_254_740_991;
    private static ArgumentException Invalid() => new("Invalid learning event.");

    internal static void RequireId(string value)
    {
        if (value is null || !Regex.IsMatch(value, @"\A[a-zA-Z0-9._:-]{1,160}\z")) throw Invalid();
    }

    public static LearningEvent Parse(string json)
    {
        if (json is null || json.Length > 16_384) throw Invalid();
        try
        {
            using var document = JsonDocument.Parse(json, new JsonDocumentOptions
            {
                AllowDuplicateProperties = false, MaxDepth = 1
            });
            return new LearningEvent(document.RootElement);
        }
        catch (Exception error) when (error is JsonException or ArgumentException or InvalidOperationException
                                      or FormatException or OverflowException)
        {
            // Parser errors can echo rejected fields or private content.
            throw Invalid();
        }
    }

    private LearningEvent(JsonElement root)
    {
        if (root.ValueKind != JsonValueKind.Object) throw Invalid();
        // Build a fresh, ordinally sorted object of validated primitives so
        // retries compare equally despite whitespace, escaping or field order.
        var fields = new SortedDictionary<string, object>(StringComparer.Ordinal);
        JsonElement Get(string key) => root.TryGetProperty(key, out var value) ? value : throw Invalid();

        string Id(string key)
        {
            var value = Get(key).GetString() ?? throw Invalid();
            RequireId(value);
            fields.Add(key, value);
            return value;
        }

        long Count(string key, long min = 0, long max = MaxSafeInteger)
        {
            var value = Get(key);
            if (!value.TryGetInt64(out var number))
            {
                // Accept exact forms like 10.0 and 1e1. Check for rounding of
                // tiny fractions or values close to the safe integer limit.
                if (!value.TryGetDecimal(out var parsed) || parsed < min || parsed > max ||
                    !JsonElement.DeepEquals(value, JsonSerializer.SerializeToElement((long)parsed))) throw Invalid();
                number = (long)parsed;
            }
            if (number < min || number > max) throw Invalid();
            fields.Add(key, number);
            return number;
        }

        void Cue()
        {
            ChapterId = Id("chapterId");
            if (root.TryGetProperty("cueId", out _)) CueId = Id("cueId");
            Delivery = Id("delivery");
            if (Delivery is not ("natural" or "clear" or "practice" or "guided")) throw Invalid();
        }

        void Exercise()
        {
            ActivityId = Id("activityId");
            if (root.TryGetProperty("turnId", out _)) TurnId = Id("turnId");
        }

        Count("version", 1, 1);
        EventId = Id("eventId");
        DeviceId = Id("deviceId");
        Sequence = Count("sequence", 1);
        OccurredAt = Count("occurredAt");
        Revision = Id("revision");
        SessionId = Id("sessionId");
        Language = Id("language");
        CourseId = Id("courseId");
        if (Language.Length > 35 || !Regex.IsMatch(Language, @"\A[a-z]{2,3}(-[A-Za-z0-9]{1,8})*\z") ||
            !Regex.IsMatch(CourseId, @"\A[a-z0-9-]{1,64}\z")) throw Invalid();

        Type = Id("type");
        switch (Type)
        {
            case "complete": break;
            case "active": DurationMs = Count("durationMs", 1); break;
            case "save-word": SenseId = Id("senseId"); break;
            case "checkpoint":
                Cue();
                Count("offsetMs");
                break;
            case "listen":
                Cue();
                fields.Add("replay", Get("replay").GetBoolean());
                break;
            case "practice":
                Exercise();
                break;
            case "attempt":
                Exercise();
                SkillId = Id("skillId");
                if (Id("outcome") is not ("independent" or "supported" or "miss" or "ungraded")) throw Invalid();
                break;
            case "help":
                Exercise();
                if (Id("source") is not ("transcript" or "hint" or "example")) throw Invalid();
                break;
            case "review":
                CardId = Id("cardId");
                Grade = (int)Count("grade", 0, 2);
                Stage = Count("stage");
                DueAt = Count("dueAt");
                break;
            default: throw Invalid();
        }

        if (fields.Count != root.GetPropertyCount()) throw Invalid();
        CanonicalJson = JsonSerializer.Serialize(fields);
    }
}
