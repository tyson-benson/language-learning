using System.Text.Json;
using Xunit;

namespace Learner.Storage.Tests;

public class EventContractTests
{
    private const string Header = """
        {"version":1,"eventId":"phone:43","deviceId":"phone","sequence":43,"occurredAt":1797674400000,
         "language":"ja","courseId":"ja-aobane","revision":"7d090dda73cf","sessionId":"B01-E01-S009",
        """;

    private static string Event(string evidence) => Header + "\"type\":" + evidence + "}";

    [Theory]
    [InlineData("\"complete\"")]
    [InlineData("\"checkpoint\",\"chapterId\":\"C01\",\"delivery\":\"clear\",\"offsetMs\":0")]
    [InlineData("\"listen\",\"chapterId\":\"C02\",\"cueId\":\"Q001\",\"delivery\":\"guided\",\"replay\":false")]
    [InlineData("\"active\",\"durationMs\":9007199254740991")]
    [InlineData("\"practice\",\"activityId\":\"A009\"")]
    [InlineData("\"attempt\",\"activityId\":\"A008\",\"turnId\":\"T002\",\"skillId\":\"listening\",\"outcome\":\"supported\"")]
    [InlineData("\"help\",\"activityId\":\"A008\",\"source\":\"transcript\"")]
    [InlineData("\"review\",\"cardId\":\"R001\",\"stage\":1,\"dueAt\":0,\"grade\":2")]
    [InlineData("\"save-word\",\"senseId\":\"ren.name\"")]
    public void AllEvidenceSurvivesCanonicalRoundTrip(string evidence)
    {
        var original = Event(evidence);
        var item = LearningEvent.Parse(original);
        Assert.Equal("phone:43", item.EventId);
        Assert.Equal("phone", item.DeviceId);
        Assert.Equal(43, item.Sequence);
        Assert.Equal(1797674400000, item.OccurredAt);
        Assert.Equal("ja", item.Language);
        Assert.Equal("ja-aobane", item.CourseId);
        Assert.Equal("7d090dda73cf", item.Revision);
        Assert.Equal("B01-E01-S009", item.SessionId);
        Assert.True(JsonElement.DeepEquals(JsonElement.Parse(original), JsonElement.Parse(item.CanonicalJson)));
        Assert.Equal(item.CanonicalJson, LearningEvent.Parse(item.CanonicalJson).CanonicalJson);
    }

    [Fact]
    public void CanonicalFormIgnoresFormattingAndPreservesCaseAndEvidence()
    {
        var original = LearningEvent.Parse(Event("\"active\",\"durationMs\":1200"));
        var retry = LearningEvent.Parse("""
            { "durationMs":1.2e3, "type":"active", "version":1.0, "sequence":43.00,
              "event\u0049d":"phone\u003a43", "deviceId":"phone", "occurredAt":1797674400000,
              "language":"ja","courseId":"ja-aobane","revision":"7d090dda73cf","sessionId":"B01-E01-S009" }
            """);
        Assert.Equal(1200L, retry.DurationMs);
        Assert.Equal(original.CanonicalJson, retry.CanonicalJson);
        Assert.NotEqual(original.CanonicalJson, LearningEvent.Parse(original.CanonicalJson.Replace("phone", "Phone")).CanonicalJson);
        Assert.NotEqual(original.CanonicalJson, LearningEvent.Parse(Event("\"active\",\"durationMs\":1201")).CanonicalJson);
    }

    private static void Reject(string body)
    {
        var error = Assert.Throws<ArgumentException>(() => LearningEvent.Parse(body));
        Assert.Equal("Invalid learning event.", error.Message);
        Assert.Null(error.InnerException);
    }

    [Fact]
    public void RejectsMissingMismatchedOrMalformedEnvelopeFields()
    {
        var body = Event("\"complete\"");
        foreach (var invalid in new[] {
            "", "[]", "null", "42", "{}", "{secret", body + "{}", body + "\ud800",
            body.Replace("\"version\":1,", ""), body.Replace("\"version\":1", "\"version\":2"),
            body.Replace("\"sequence\":43", "\"sequence\":0"), body.Replace("1797674400000", "-1"),
            body.Replace("phone:43", ""), body.Replace("phone:43", "秘密"), body.Replace("phone:43", @"private\n"),
            body.Replace("phone:43", @"\ud800"), body.Replace("phone:43", new string('x', 161)),
            body.Replace("ja-aobane", new string('a', 65)), body.Replace("ja-aobane", "ja_Aobane"),
            body.Replace("\"ja\"", "\"JA\""), body.Replace("\"ja\"", "\"ja-123456789\""),
            body.Replace("\"ja\"", "\"ja-12345678-12345678-12345678-12345678\""),
            body.Replace("\"revision\"", "\"Revision\""), body.Replace("\"phone\"", "null")
        }) Reject(invalid);
    }

    [Theory]
    [InlineData("\"unknown\"")]
    [InlineData("\"complete\",\"learnerId\":\"private\"")]
    [InlineData("\"complete\",\"event\\u0049d\":\"phone:43\"")]
    [InlineData("\"complete\",\"type\":\"complete\"")]
    [InlineData("\"complete\",\"__proto__\":{}")]
    [InlineData("\"complete\",\"transcript\":\"private\"")]
    [InlineData("\"complete\",\"recording\":[1,2]")]
    [InlineData("\"checkpoint\",\"chapterId\":\"C01\",\"delivery\":\"slow\",\"offsetMs\":5")]
    [InlineData("\"listen\",\"chapterId\":\"C01\",\"delivery\":\"practice\",\"replay\":0")]
    [InlineData("\"listen\",\"chapterId\":\"C01\",\"cueId\":null,\"delivery\":\"natural\",\"replay\":true")]
    [InlineData("\"practice\",\"activityId\":\"A009\",\"turnId\":null")]
    [InlineData("\"attempt\",\"activityId\":\"A008\",\"skillId\":\"x\",\"outcome\":\"correct\"")]
    [InlineData("\"help\",\"activityId\":\"A008\",\"source\":\"private\"")]
    [InlineData("\"review\",\"cardId\":\"R001\",\"stage\":1,\"dueAt\":0,\"grade\":3")]
    [InlineData("\"save-word\",\"senseId\":\"x\",\"word\":\"private\"")]
    public void RejectsUnexpectedOrInvalidEvidence(string evidence) => Reject(Event(evidence));

    [Theory]
    [InlineData("0")]
    [InlineData("1.5")]
    [InlineData("1.000000000000000000000000000001")]
    [InlineData("9007199254740992")]
    [InlineData("1e1000")]
    [InlineData("\"1\"")]
    [InlineData("true")]
    public void RequiresPositiveSafeIntegerDuration(string value) => Reject(Event("\"active\",\"durationMs\":" + value));
}
