using System.Text.Json.Nodes;
using Xunit;

namespace Learner.Storage.Tests;

public class ReplayTests
{
    private const string Badge = "B01-E01-S009";
    private const string Practice = """ "type":"practice","activityId":"A01","turnId":"T02" """;
    private const string Complete = """ "type":"complete" """;
    private const string Audio = """ "type":"checkpoint","chapterId":"C02","delivery":"clear","offsetMs":250 """;

    private static LearningEvent Event(string id, long time, string evidence, string session = Badge,
        string device = "phone", long sequence = 1) => LearningEvent.Parse($$"""
        {"version":1,"language":"ja","courseId":"ja-aobane","revision":"rev1","sessionId":"{{session}}",
         "eventId":"{{id}}","occurredAt":{{time}},"deviceId":"{{device}}","sequence":{{sequence}},{{evidence}}}
        """);

    private static LearningEvent Review(string id, long time, long due, string session = Badge, string card = "word") =>
        Event(id, time, $$""" "type":"review","grade":2,"cardId":"{{card}}","stage":3,"dueAt":{{due}} """, session);

    [Fact]
    public void LateTurnBeforeCompletionDoesNotReopenAnExercise()
    {
        var progress = new CourseProgress();
        progress.Apply(Event("audio", 5, Audio));
        progress.Apply(Event("done", 3, Complete));
        var restored = CourseProgress.Restore(progress.Snapshot());
        restored.Apply(Event("late-turn", 2, Practice));
        restored.Apply(Event("late-audio", 4, Audio));
        Assert.True(restored.Completed(Badge));
        Assert.Null(restored.Practice(Badge));
        Assert.Equal("audio", restored.Audio(Badge)?.EventId);
        Assert.Null(restored.ActiveMs);

        restored.Apply(Event("rehearsal", 6, Practice));
        restored.Apply(Event("older-completion", 1, Complete));
        var reopened = CourseProgress.Restore(restored.Snapshot());
        Assert.True(reopened.Completed(Badge));
        Assert.Equal("rehearsal", reopened.Practice(Badge)?.EventId);
    }

    [Fact]
    public void EqualTimesUseOrdinalDeviceThenNumericSequenceThenOrdinalEventId()
    {
        var entries = new[]
        {
            Event("z", 99, Audio, device: "z", sequence: 200),
            Event("y", 100, Audio, device: "Z", sequence: 200),
            Event("x", 100, Audio, device: "a", sequence: 9),
            Event("B", 100, Audio, device: "a", sequence: 10),
            Event("a", 100, Audio, device: "a", sequence: 10)
        };
        var progress = new CourseProgress();
        var reverse = new CourseProgress();
        foreach (var item in entries) progress.Apply(item);
        foreach (var item in entries.Reverse()) reverse.Apply(item);
        Assert.Equal("a", progress.Audio(Badge)?.EventId);
        Assert.Equal(progress.Snapshot(), reverse.Snapshot());
    }

    [Fact]
    public void OlderGradesCountOnceWithoutReplacingTheWinningSchedule()
    {
        var progress = new CourseProgress();
        progress.Apply(Review("old", 2, 7));
        progress.Apply(Review("new", 4, 30));
        progress.Apply(Review("shorter", 1, 20, "A"));
        progress.Apply(Review("longer", 1, 20, "A1"));
        progress.Apply(Review("first", 1, 20, "A", "Word"));
        progress.Apply(Review("earliest", 1, 19, "a"));
        var restored = CourseProgress.Restore(progress.Snapshot());
        restored.Apply(Review("late", 3, 8));
        Assert.Equal(7, restored.ReviewCount);
        Assert.Equal("new", restored.Review(Badge, "word")?.EventId);
        Assert.Empty(restored.Due(18));
        Assert.Equal(new[] { "earliest", "first", "shorter", "longer" }, restored.Due(20).Select(e => e.EventId));
        Assert.Equal("new", restored.Due(30)[^1].EventId);
        Assert.Throws<ArgumentOutOfRangeException>(() => restored.Due(-1));
    }

    [Fact]
    public void SnapshotKeepsTotalsAndDistinctSensesWithoutTheHistory()
    {
        var progress = new CourseProgress();
        progress.Apply(Event("word", 1, """ "type":"save-word","senseId":"ren.name" """));
        progress.Apply(Event("again", 2, """ "type":"save-word","senseId":"ren.name" """));
        for (var i = 1; i <= 100; i++)
        {
            progress.Apply(Review($"review-{i}", i, i));
            progress.Apply(Event($"activity-{i}", i, """ "type":"active","durationMs":3000 """));
            progress.Apply(Event($"help-{i}", i, """ "type":"help","activityId":"A01","source":"example" """));
        }
        var json = progress.Snapshot();
        Assert.Single(JsonNode.Parse(json)!["latest"]!.AsArray());
        Assert.DoesNotContain("activity-", json);
        Assert.DoesNotContain("help-", json);
        var restored = CourseProgress.Restore(json);
        Assert.True(restored.SavedWord("ren.name"));
        Assert.False(restored.SavedWord("Ren.name"));
        Assert.Equal(100, restored.ReviewCount);
        Assert.Equal(300_000, restored.ActiveMs);
        Assert.Equal(json, restored.Snapshot());
        restored.Apply(Event("later", 1, """ "type":"active","durationMs":20 """));
        Assert.Equal(300_020, restored.ActiveMs);
    }

    [Fact]
    public void RestoreRejectsUnknownAndInconsistentSnapshots()
    {
        var progress = new CourseProgress();
        Assert.Equal(progress.Snapshot(), CourseProgress.Restore(progress.Snapshot()).Snapshot());
        progress.Apply(Review("a", 1, 2));
        progress.Apply(Event("b", 1, Complete));
        var snapshot = progress.Snapshot();
        void Reject(Action<JsonNode> corrupt)
        {
            var copy = JsonNode.Parse(snapshot)!;
            corrupt(copy);
            var ex = Assert.Throws<InvalidDataException>(() => CourseProgress.Restore(copy.ToJsonString()));
            Assert.DoesNotContain("private", ex.Message);
        }
        Reject(copy => copy["version"] = 2);
        Reject(copy => copy["activeMs"] = -4);
        Reject(copy => copy["transcript"] = "private");
        Reject(copy => copy["latest"]![0]!["speech"] = "private");
        Reject(copy => copy["latest"]![0] = null);
        Reject(copy => copy["latest"]!.AsArray().RemoveAt(1));
        Reject(copy => copy["reviewCount"] = 0);
        Reject(copy => copy["latest"]!.AsArray().Add(copy["latest"]![0]!.DeepClone()));
    }
}
