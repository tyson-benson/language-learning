using System.Text.Json;
using Learner.Storage;

namespace Learner.Api;

// A server chooses the trusted releases for this course when it starts.
// Neither a request nor an event revision can name a file to load.
public sealed class JournalCatalogue
{
    private sealed record Activity(string Id, string[] Turns, string[] Skills);
    private sealed record Chapter(string Id, string[] Cues, string[] Deliveries);
    private sealed record Session(string Id, string[] Cards, Activity[] Activities, Chapter[] Chapters);
    private sealed record Reading(string Id, string[] Cards);
    private sealed record Drill(string Id, string[] Skills);
    private sealed record Manifest(string Language, string CourseId, string Revision,
        Session[] Sessions, Reading[] Reading, string[] Reference, Drill[] Drills);

    private sealed class Release(Manifest manifest)
    {
        public readonly Dictionary<string, Session> Sessions = manifest.Sessions.ToDictionary(s => s.Id);
        public readonly Dictionary<string, Drill> Drills = manifest.Drills.ToDictionary(d => d.Id);
        public readonly HashSet<(string, string)> Cards = manifest.Sessions
            .SelectMany(s => s.Cards.Select(id => (s.Id, id)))
            .Concat(manifest.Reading.SelectMany(r => r.Cards.Select(id => (r.Id, id))))
            .Concat(manifest.Reference.Select(id => ("reference", id))).ToHashSet();

        public bool Accepts(LearningEvent e)
        {
            if (e.Type == "review") return Cards.Contains((e.SessionId, e.CardId!));
            if (e.SessionId == "reference")
                return e.Type == "attempt" && e.TurnId == null &&
                    Drills.TryGetValue(e.ActivityId!, out var drill) && drill.Skills.Contains(e.SkillId);
            if (!Sessions.TryGetValue(e.SessionId, out var session)) return false;
            return e.Type switch
            {
                "complete" or "active" => true,
                "practice" or "help" or "attempt" => session.Activities.Any(a =>
                    a.Id == e.ActivityId && (e.TurnId == null || a.Turns.Contains(e.TurnId)) &&
                    (e.Type != "attempt" || a.Skills.Contains(e.SkillId))),
                "checkpoint" or "listen" => session.Chapters.Any(c =>
                    c.Id == e.ChapterId && c.Deliveries.Contains(e.Delivery) &&
                    (e.CueId == null || c.Cues.Contains(e.CueId))),
                // No published word sense registry yet.
                _ => false
            };
        }
    }

    private static readonly JsonSerializerOptions Wire = new(JsonSerializerDefaults.Strict)
        { PropertyNamingPolicy = JsonNamingPolicy.CamelCase };
    private readonly Dictionary<string, Release> releases = new(StringComparer.Ordinal);
    private readonly string language;
    private readonly string courseId;

    public JournalCatalogue(params string[] manifests)
    {
        if (manifests.Length == 0) throw new ArgumentException("Missing sync catalogue.");
        var approved = manifests.Select(json =>
            JsonSerializer.Deserialize<Manifest>(json, Wire) ?? throw new InvalidDataException()).ToArray();
        language = approved[0].Language;
        courseId = approved[0].CourseId;
        foreach (var m in approved)
        {
            if (string.IsNullOrWhiteSpace(m.Revision) || string.IsNullOrWhiteSpace(language) ||
                string.IsNullOrWhiteSpace(courseId) || m.Language != language || m.CourseId != courseId ||
                m.Sessions.Length == 0 || !releases.TryAdd(m.Revision, new Release(m)))
                throw new InvalidDataException("Invalid sync catalogue.");
        }
    }

    public bool Includes(string language, string courseId) =>
        this.language.Equals(language, StringComparison.OrdinalIgnoreCase) && this.courseId == courseId;

    public bool Accepts(IReadOnlyList<LearningEvent> events, GuestSeed? seed)
    {
        foreach (var e in events)
            if (!Includes(e.Language, e.CourseId) || !releases.TryGetValue(e.Revision, out var release) ||
                !release.Accepts(e)) return false;

        // A v1 guest summary has no revision. Retain stable IDs from any
        // approved release, always checking a card together with its owner.
        return seed == null ||
            seed.Completed.All(id => releases.Values.Any(r => r.Sessions.ContainsKey(id))) &&
            seed.Cards.All(c => releases.Values.Any(r => r.Cards.Contains((c.SessionId, c.CardId))));
    }
}
