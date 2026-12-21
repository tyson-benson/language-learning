using System.Text.Json.Nodes;
using Xunit;

namespace Learner.Storage.Tests;

public class ReplayTests
{
    private const string Badge = "B01-E01-S009";
    private const long Day = 86_400_000;
    private const string Practice = """ "type":"practice","activityId":"A01","turnId":"T02" """;
    private const string Complete = """ "type":"complete" """;
    private const string Audio = """ "type":"checkpoint","chapterId":"C02","delivery":"clear","offsetMs":250 """;

    private static LearningEvent Event(string id, long time, string evidence, string session = Badge,
        string device = "phone", long sequence = 1) => LearningEvent.Parse($$"""
        {"version":1,"language":"ja","courseId":"ja-aobane","revision":"rev1","sessionId":"{{session}}",
         "eventId":"{{id}}","occurredAt":{{time}},"deviceId":"{{device}}","sequence":{{sequence}},{{evidence}}}
        """);

    private static LearningEvent Review(string id, long time, long due, string session = Badge, string card = "word",
        int grade = 2) => Event(id, time,
        $$""" "type":"review","grade":{{grade}},"cardId":"{{card}}","stage":3,"dueAt":{{due}} """, session);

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
    public void LateGradesChangeTheSharedScheduleAndPreserveTheDeviceObservations()
    {
        var progress = new CourseProgress();
        progress.Apply(Review("old", 2, 7));
        var latest = Review("new", 4, 30);
        progress.Apply(latest);
        Assert.Equal(new CardSchedule(Badge, "word", "new", 2, 4 + 3 * Day), progress.Review(Badge, "word"));
        Assert.Equal(3L, latest.Stage);
        Assert.Equal(30L, latest.DueAt);
        progress.Apply(Review("shorter", 1, 20, "A"));
        progress.Apply(Review("longer", 1, 20, "A1"));
        progress.Apply(Review("first", 1, 20, "A", "Word"));
        progress.Apply(Review("earliest", 0, 19, "a"));
        var restored = CourseProgress.Restore(progress.Snapshot());
        restored.Apply(Review("late", 3, 8));
        Assert.Equal(7, restored.ReviewCount);
        Assert.Equal(new CardSchedule(Badge, "word", "new", 3, 4 + 7 * Day), restored.Review(Badge, "word"));
        Assert.Empty(restored.Due(Day - 1));
        Assert.Equal(new[] { "earliest", "first", "shorter", "longer" }, restored.Due(Day + 1).Select(e => e.EventId));
        Assert.Equal("new", restored.Due(4 + 7 * Day)[^1].EventId);
        Assert.Throws<ArgumentOutOfRangeException>(() => restored.Due(-1));
    }

    [Fact]
    public void GradesResetStepBackAndCapUsingTheStageBeforeEachGrade()
    {
        var progress = new CourseProgress();
        void Check(int grade, int expectedStage, long interval)
        {
            var at = progress.ReviewCount + 1;
            var id = $"g-{at}";
            progress.Apply(Review(id, at, 0, grade: grade));
            Assert.Equal(new CardSchedule(Badge, "word", id, expectedStage, at + interval),
                progress.Review(Badge, "word"));
        }
        Check(1, 0, Day);
        Check(2, 1, Day);
        Check(2, 2, 3 * Day);
        Check(2, 3, 7 * Day);
        Check(2, 4, 14 * Day);
        Check(2, 5, 30 * Day);
        Check(2, 5, 60 * Day);
        Check(1, 4, Day);
        Check(0, 0, 600_000);
        Check(2, 1, Day);
    }

    [Fact]
    public void InvalidIntermediateDueTimeCannotBeHiddenByALaterReset()
    {
        var progress = new CourseProgress();
        progress.Apply(Review("good", LearningEvent.MaxSafeInteger - Day + 1, 0));
        progress.Apply(Review("reset", LearningEvent.MaxSafeInteger - 600_000, 0, grade: 0));
        Assert.Throws<InvalidDataException>(() => progress.Snapshot());
        Assert.Throws<InvalidDataException>(() => progress.Due(0));
    }

    [Fact]
    public void SnapshotKeepsOnlyTheGradeInputsTotalsAndDistinctSenses()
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
        var trail = Assert.Single(JsonNode.Parse(json)!["reviews"]!.AsArray());
        Assert.Equal(100, trail!["grades"]!.AsArray().Count);
        Assert.DoesNotContain("dueAt", json);
        Assert.DoesNotContain("stage", json);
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
        Reject(copy => copy["version"] = 1);
        Reject(copy => copy["version"] = 3);
        Reject(copy => copy["activeMs"] = -4);
        Reject(copy => copy["transcript"] = "private");
        Reject(copy => copy["latest"]![0]!["speech"] = "private");
        Reject(copy => copy["latest"]![0] = null);
        Reject(copy => copy["latest"]!.AsArray().Clear());
        Reject(copy => copy["reviewCount"] = 0);
        Reject(copy => copy["reviewCount"] = 2);
        Reject(copy => copy["reviews"]![0] = null);
        Reject(copy => copy["reviews"]![0]!["grades"]!.AsArray().Clear());
        Reject(copy => copy["reviews"]![0]!["grades"]![0]!["grade"] = 3);
        Reject(copy => copy["reviews"]![0]!["grades"]![0]!.AsObject().Remove("grade"));
        Reject(copy => copy["reviews"]![0]!["grades"]![0]!["order"]!["eventId"] = "b");
        Reject(copy => copy["reviews"]![0]!["grades"]![0]!["order"]!["sequence"] = 0);
        Reject(copy => copy["reviews"]![0]!["grades"]![0]!["order"]!["occurredAt"] = -1);
        Reject(copy => copy["reviews"]![0]!["grades"]![0]!["order"]!.AsObject().Remove("occurredAt"));
        Reject(copy => copy["latest"]!.AsArray().Add(copy["latest"]![0]!.DeepClone()));
    }
}
