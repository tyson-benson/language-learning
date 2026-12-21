using System.Text.Json;
using Xunit;

namespace Learner.Storage.Tests;

public class ParityTests
{
    private record Card(string SessionId, string CardId, long Stage, long DueAt);
    private record Session(string Id, bool Completed, string? Audio, string? Practice);
    private record Expected(long? ActiveMs, long ReviewCount, Session[] Sessions, Card[] Cards, Card[] Due, string[] Senses);
    private record Fixture(long Now, JsonElement[] Initial, JsonElement[] Late, Expected Before, Expected After);

    private static Fixture LoadFixture()
    {
        var path = Environment.GetEnvironmentVariable("LEARNER_REPLAY_FIXTURE");
        Assert.SkipWhen(string.IsNullOrEmpty(path), "Generate LEARNER_REPLAY_FIXTURE with database/compare-replay.mjs.");
        return JsonSerializer.Deserialize<Fixture>(File.ReadAllText(path!), JsonSerializerOptions.Web)!;
    }

    [Fact]
    public void SnapshotAndLateArrivalsMatchBrowserReplay()
    {
        var fixture = LoadFixture();
        var progress = new CourseProgress();
        foreach (var item in fixture.Initial) progress.Apply(LearningEvent.Parse(item.GetRawText()));
        Check(progress, fixture.Before, fixture.Now);
        var restored = CourseProgress.Restore(progress.Snapshot());
        Check(restored, fixture.Before, fixture.Now);
        foreach (var item in fixture.Late) restored.Apply(LearningEvent.Parse(item.GetRawText()));
        Check(restored, fixture.After, fixture.Now);
        var reversed = new CourseProgress();
        foreach (var item in fixture.Initial.Concat(fixture.Late).Reverse())
            reversed.Apply(LearningEvent.Parse(item.GetRawText()));
        Assert.Equal(restored.Snapshot(), reversed.Snapshot());
        Check(CourseProgress.Restore(reversed.Snapshot()), fixture.After, fixture.Now);
    }

    [Fact]
    public async Task JournalAndBothRebuildPathsMatchBrowserReplay()
    {
        var ct = TestContext.Current.CancellationToken;
        var fixture = LoadFixture();
        await using var db = await LocalDatabase.CreateAsync();
        var journal = new SqlJournal(db.ConnectionString, "issuer-A", "Alice", "ja", "ja-aobane");
        async Task Upload(JsonElement[] items)
        {
            var events = items.Select(item => LearningEvent.Parse(item.GetRawText()));
            foreach (var group in events.GroupBy(e => e.DeviceId))
            {
                await journal.RegisterDeviceAsync(group.Key, ct);
                await journal.AppendAsync(group.Key, group.ToArray(), ct);
            }
        }

        await Upload(fixture.Initial);
        Check(await journal.ProgressAsync(ct), fixture.Before, fixture.Now);
        Assert.Equal(fixture.Initial.Length, await journal.RebuildAsync(fromStart: true, ct));
        await Upload(fixture.Late);
        Check(await journal.ProgressAsync(ct), fixture.After, fixture.Now);
        Assert.Equal(fixture.Late.Length, await journal.RebuildAsync(ct: ct));
        Check(await journal.ProgressAsync(ct), fixture.After, fixture.Now);
        Assert.Equal(fixture.Initial.Length + fixture.Late.Length, await journal.RebuildAsync(fromStart: true, ct));
        Check(await journal.ProgressAsync(ct), fixture.After, fixture.Now);
    }

    private static void Check(CourseProgress progress, Expected state, long now)
    {
        static Card Schedule(CardSchedule e) => new(e.SessionId, e.CardId, e.Stage, e.DueAt);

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
