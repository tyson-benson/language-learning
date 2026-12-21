using Xunit;

namespace Learner.Storage.Tests;

public class GuestSeedTests
{
    private const string Key = "guest:42-7:0";
    private const long Day = 86_400_000;
    private const string Json = """
        {"cards":[{"cardId":"R1","sessionId":"S","dueAt":5,"stage":2}],
         "reviewCount":3,"completed":["S","A"],"key":"guest:42-7:0"}
        """;

    private static LearningEvent Review(string id, long at) => LearningEvent.Parse($$"""
        {"version":1,"eventId":"{{id}}","deviceId":"laptop","occurredAt":{{at}},"sequence":1,
         "language":"ja","courseId":"ja-aobane","revision":"a","sessionId":"S",
         "type":"review","cardId":"R1","grade":2,"stage":1,"dueAt":500}
        """);

    [Fact]
    public void GuestSummaryPreservesArrayOrderAndRequiresTheRegisteredSource()
    {
        var seed = GuestSeed.Parse(Json, "42-7");
        var canonical = seed.CanonicalJson();
        Assert.Equal(canonical, GuestSeed.Parse(canonical).CanonicalJson());
        Assert.Equal(new[] { "S", "A" }, GuestSeed.Parse(canonical).Completed);
        Assert.NotEqual(canonical, (seed with { Completed = ["A", "S"] }).CanonicalJson());
        Assert.Throws<ArgumentException>(() => GuestSeed.Parse(canonical, "42-8"));
        seed.Cards[0] = seed.Cards[0] with { Stage = -1 };
        Assert.Throws<ArgumentException>(() => seed.CanonicalJson());
    }

    [Fact]
    public void RejectsDamagedOrForeignFieldsWithoutEchoingInput()
    {
        void Reject(string json)
        {
            var ex = Assert.Throws<ArgumentException>(() => GuestSeed.Parse(json));
            Assert.DoesNotContain("private", ex.Message);
        }
        Reject("null");
        Reject(Json.Replace("guest:42-7:0", "guest:42-7:01"));
        Reject(Json.Replace(Key, "guest:private:0"));
        Reject(Json.Replace(Key, "guest:42-7:9007199254740992"));
        Reject(Json.Replace("\"reviewCount\":3,", ""));
        Reject(Json.Replace("\"reviewCount\":3", "\"reviewCount\":3,\"reviewCount\":3"));
        Reject(Json.Replace("\"reviewCount\":3", "\"reviewCount\":9007199254740992"));
        Reject(Json.Replace("\"completed\":", "\"learnerId\":\"private\",\"completed\":"));
        Reject(Json.Replace("\"stage\":2", "\"stage\":2,\"notes\":\"private\""));
        Reject(Json.Replace("\"stage\":2", "\"stage\":2,\"stage\":1"));
        Reject(Json.Replace("\"stage\":2", "\"stage\":-1"));
        Reject(Json.Replace("\"dueAt\":5", "\"dueAt\":0.5"));
        Reject(Json.Replace("\"S\",\"A\"", "\"S\",\"S\""));
        Reject(Json.Replace("\"S\",\"A\"", "null"));
        Reject(Json.Replace("cardId", "CardId"));
        Reject(Json.Replace("R1", "private text"));
        var summary = GuestSeed.Parse(Json);
        var duplicate = summary with { Cards = [summary.Cards[0], summary.Cards[0]] };
        Assert.Throws<ArgumentException>(() => duplicate.CanonicalJson());
    }

    [Fact]
    public void LegacyCardsKeepDueOrderAcrossTiesAndDoNotInventEvents()
    {
        var progress = new CourseProgress();
        var seed = new GuestSeed(Key, ["Old"],
            [new("A1", "R1", 0, 5), new("A", "R2", 1, 5), new("A", "R1", 2, 5)], 12);
        progress.ApplySeed(seed);
        seed.Cards[0] = new("Other", "R1", 3, 9);
        Assert.True(progress.Completed("Old"));
        Assert.Equal(12, progress.ReviewCount);
        Assert.Null(progress.ActiveMs);
        Assert.Empty(progress.Due(4));
        Assert.Equal(new[]
        {
            new CardSchedule("A", "R1", null, 2, 5),
            new CardSchedule("A", "R2", null, 1, 5),
            new CardSchedule("A1", "R1", null, 0, 5)
        }, progress.Due(5));
        Assert.Throws<InvalidOperationException>(() => progress.Snapshot());
        Assert.Throws<InvalidOperationException>(() => progress.ApplySeed(seed));
        Assert.Throws<InvalidOperationException>(() => progress.Apply(Review("later", 10)));
    }

    [Fact]
    public void LateSummaryReplaysEveryGradeFromItsInitialStageAcrossRestore()
    {
        var original = new CourseProgress();
        original.Apply(Review("later", 20));
        var progress = CourseProgress.Restore(original.Snapshot());
        progress.Apply(Review("earlier", 10));
        Assert.Equal(new CardSchedule("S", "R1", "later", 2, 20 + 3 * Day), progress.Review("S", "R1"));
        progress.ApplySeed(GuestSeed.Parse(Json));
        Assert.Equal(new CardSchedule("S", "R1", "later", 4, 20 + 14 * Day), progress.Review("S", "R1"));
        Assert.Equal(5, progress.ReviewCount);
        Assert.True(progress.Completed("A"));
        Assert.False(original.Completed("A"));
        Assert.Equal(1, original.ReviewCount);
    }

    [Fact]
    public void CombinedCountAndRescheduledDatesMustStayRepresentable()
    {
        var progress = new CourseProgress();
        progress.Apply(Review("near-limit", LearningEvent.MaxSafeInteger - Day));
        var before = progress.Snapshot();
        var seed = GuestSeed.Parse(Json);
        Assert.Throws<InvalidDataException>(() =>
            progress.ApplySeed(seed with { ReviewCount = LearningEvent.MaxSafeInteger }));
        Assert.Throws<InvalidDataException>(() => progress.ApplySeed(seed));
        Assert.False(progress.Completed("A"));
        Assert.Equal(before, progress.Snapshot());
    }
}
