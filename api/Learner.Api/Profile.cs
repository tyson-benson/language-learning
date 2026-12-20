using System.Collections.Concurrent;
using System.Text.RegularExpressions;

namespace Learner.Api;

public sealed record LanguagePreferences(string Language, string ReadingAid, string SpeechSpeed,
    string Level, int DailyMinutes);
public sealed record Enrolment(string Language, string Course, string? Resume);
public sealed record Profile(int Version, string DisplayName, string TimeZone, int DailyMinutes,
    LanguagePreferences[] Languages, Enrolment[] Enrolments)
{
    public bool IsValid()
    {
        if (Version != 1 || DisplayName.Length > 60 || DisplayName.Any(char.IsControl) ||
            DailyMinutes is < 1 or > 1440 || Languages.Length > 32 || Enrolments.Length > 128 ||
            !Regex.IsMatch(TimeZone, @"\A[A-Za-z][A-Za-z0-9_+./-]{0,99}\z") || TimeZone.Contains("..") ||
            !TimeZoneInfo.TryFindSystemTimeZoneById(TimeZone, out var zone) ||
            !(zone.HasIanaId || TimeZone == "UTC")) return false;

        var languages = new HashSet<string>(StringComparer.OrdinalIgnoreCase);
        var courses = new HashSet<string>();
        return Languages.All(l => l != null && l.Language.Length <= 35 &&
            Regex.IsMatch(l.Language, @"\A[a-z]{2,3}(-[A-Za-z0-9]{1,8})*\z") && languages.Add(l.Language) &&
            l.ReadingAid is "none" or "kana" or "romaji" && l.SpeechSpeed is "natural" or "slow" &&
            l.Level is "beginner" or "intermediate" or "advanced" && l.DailyMinutes is >= 1 and <= 1440) &&
            Enrolments.All(e => e != null && languages.Contains(e.Language) &&
                Regex.IsMatch(e.Course, @"\A[a-z0-9-]{1,64}\z") && courses.Add(e.Course) &&
                (e.Resume == null || Regex.IsMatch(e.Resume, @"\A[A-Za-z0-9._:-]{1,128}\z")));
    }
}

// Test fixture only. Each worker process owns an independent set of learners.
public sealed class TestProfileStore
{
    public sealed record Entry(Guid LearnerId, Profile? Profile)
    {
        public string ETag { get; } = $"\"{Guid.NewGuid():N}\"";
    }

    private readonly ConcurrentDictionary<ExternalIdentity, Entry> learners = new();

    public Entry Get(ExternalIdentity identity) =>
        learners.GetOrAdd(identity, _ => new(Guid.NewGuid(), null));

    public Entry? Replace(ExternalIdentity identity, string expected, Profile profile)
    {
        if (!learners.TryGetValue(identity, out var current) || current.ETag != expected) return null;
        var updated = new Entry(current.LearnerId, profile);
        return learners.TryUpdate(identity, updated, current) ? updated : null;
    }
}
