using System.Text.Json;
using Xunit;

namespace Learner.Storage.Tests;

public class ParityTests
{
    private record Card(string SessionId, string CardId, long Stage, long DueAt);
    private record Session(string Id, bool Completed, string? Audio, string? Practice);
    private record Expected(long? ActiveMs, long ReviewCount, Session[] Sessions, Card[] Cards, Card[] Due, string[] Senses);
    private record Fixture(long Now, JsonElement[] Initial, JsonElement[] Late, Expected Before, Expected After);

    [Fact]
    public void SnapshotAndLateArrivalsMatchBrowserReplay()
    {
        var path = Environment.GetEnvironmentVariable("LEARNER_REPLAY_FIXTURE");
        Assert.SkipWhen(string.IsNullOrEmpty(path), "Generate LEARNER_REPLAY_FIXTURE with database/compare-replay.mjs.");
        var fixture = JsonSerializer.Deserialize<Fixture>(File.ReadAllText(path!), JsonSerializerOptions.Web)!;
        var progress = new CourseProgress();
        foreach (var item in fixture.Initial) progress.Apply(LearningEvent.Parse(item.GetRawText()));
        Check(progress, fixture.Before, fixture.Now);
        var restored = CourseProgress.Restore(progress.Snapshot());
        Check(restored, fixture.Before, fixture.Now);
        foreach (var item in fixture.Late) restored.Apply(LearningEvent.Parse(item.GetRawText()));
        Check(restored, fixture.After, fixture.Now);
    }

    private static void Check(CourseProgress progress, Expected state, long now)
    {
        static Card Schedule(LearningEvent e) =>
            new(e.SessionId, e.CardId!, e.Stage!.Value, e.DueAt!.Value);

        Assert.Equal(state.ActiveMs, progress.ActiveMs);
        Assert.Equal(state.ReviewCount, progress.ReviewCount);
        foreach (var session in state.Sessions)
        {
            Assert.Equal(session.Completed, progress.Completed(session.Id));
            Assert.Equal(session.Audio, progress.Audio(session.Id)?.EventId);
            Assert.Equal(session.Practice, progress.Practice(session.Id)?.EventId);
        }
        foreach (var card in state.Cards)
        {
            var review = progress.Review(card.SessionId, card.CardId);
            Assert.NotNull(review);
            Assert.Equal(card, Schedule(review));
        }
        Assert.Equal(state.Due, progress.Due(now).Select(Schedule).ToArray());
        foreach (var senseId in state.Senses) Assert.True(progress.SavedWord(senseId));
    }
}
