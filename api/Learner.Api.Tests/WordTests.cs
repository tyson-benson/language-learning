using System.Security.Cryptography;
using System.Text.Json;
using Learner.Storage.Tests;
using Xunit;

namespace Learner.Api.Tests;

public partial class ProfileTests
{
    private const string NoteId = """learning.account.words.v1.ja:notes:["ja","こんにちは","phrase","こんにちは","@hello"]""";
    private const string NoteValue = """{"notes":"station","tags":["greeting"],"archivedAt":0}""";
    private static string WordsRequest(string id = NoteId, string value = NoteValue, long revision = 0,
        long after = 0, bool read = false) =>
        JsonSerializer.Serialize(new { version = 1, language = "ja", courseId = "ja-aobane", generation = 1,
            after, changes = read ? Array.Empty<object>() : new object[] { new { key = id, value, @base = revision } } });

    [Fact]
    public async Task RejectForeignOrMalformedNotebookDataBeforeOpeningSql()
    {
        var (handler, ticket) = await ParserSession();
        var token = JournalToken("a");
        Assert.Equal(403, (await JournalRequest(Token("a"), "words", WordsRequest(), handler, ticket)).Status);
        Assert.Equal(403, (await JournalRequest(token, "words", WordsRequest(), handler)).Status);
        foreach (var body in new[] {
            WordsRequest(NoteId.Replace("account", "guest")), WordsRequest(NoteId.Replace(".ja:", ".zh:")),
            WordsRequest(value: "private"), WordsRequest(after: -1), WordsRequest(revision: -1),
            WordsRequest(value: NoteValue.Replace("station", new string('a', 2001))),
            WordsRequest(value: NoteValue.Replace("station", "station\",\"audio\":\"private"))
        })
            Assert.Equal(400, (await JournalRequest(token, "words", body, handler, ticket)).Status);
    }

    [Fact]
    public async Task NotesRetryWithoutDuplicatesRejectStaleEditsAndSurviveRollback()
    {
        await using var db = await LocalDatabase.CreateAsync();
        foreach (var file in new[] { "003-sync", "004-reset", "005-devices", "006-sessions", "007-journal-role",
            "008-words", "008-words" }) await db.MigrateAsync(file + ".up.sql");
        var handler = JournalHandler(db.ConnectionString);
        var tickets = new Dictionary<string,string>();
        foreach (var subject in new[] { "Alice", "alice" })
        {
            var profile = SqlWorker(db);
            var tag = (await Send(Token(subject), handler: profile)).Tag;
            Assert.Equal(200, (await Send(Token(subject), Body, tag, handler: profile)).Status);
            using var key = ECDsa.Create(ECCurve.NamedCurves.nistP256);
            tickets.Add(subject, await EnrolDevice(handler, JournalToken(subject), key));
        }
        async Task<JsonElement> Exchange(string body, string user = "Alice")
        {
            var (status, data) = await JournalRequest(JournalToken(user), "words", body, handler, tickets[user]);
            Assert.Equal(200, status);
            return data;
        }
        var saved = await Exchange(WordsRequest());
        Assert.Equal(1, saved.GetProperty("next").GetInt32());
        Assert.Equal(NoteValue, saved.GetProperty("items")[0].GetProperty("value").GetString());
        Assert.True(JsonElement.DeepEquals(saved, await Exchange(WordsRequest())));
        var other = await Exchange(WordsRequest(read: true), "alice");
        Assert.Equal(0, other.GetProperty("items").GetArrayLength());
        var edit = NoteValue.Replace("station", "lodge");
        var rejected = await Exchange(WordsRequest(value: edit));
        Assert.Equal(NoteValue, rejected.GetProperty("conflicts")[0].GetProperty("value").GetString());
        var accept = await Exchange(WordsRequest(value: edit, after: 1, revision: 1));
        Assert.Equal(2, accept.GetProperty("next").GetInt32());
        const string exampleKey = """learning.account.words.v1.ja:example:["ja-aobane","B01-E01-S009","transcript","emiHello",0,"こんにちは","phrase","こんにちは","@hello"]""";
        const string example = """
            {"word":{"text":"こんにちは","kana":"こんにちは","roman":"konnichiwa","role":"phrase","label":"Expression","meaning":"Hello","usage":"Daytime","note":""},"source":{"kind":"transcript","course":"ja-aobane","track":"Core","title":"Meet Ren","example":"こんにちは。","translation":"Hello.","session":"B01-E01-S009","lesson":"B01-E01-S009","model":"emiHello","slot":0},"savedAt":1}
            """;
        var result = await Exchange(WordsRequest(exampleKey, example, after: 2));
        Assert.Equal(3, result.GetProperty("next").GetInt32());
        await db.MigrateAsync("008-words.down.sql");
        await db.MigrateAsync("008-words.up.sql");
        var restored = await Exchange(WordsRequest(read: true));
        Assert.Equal(edit, restored.GetProperty("items")[0].GetProperty("value").GetString());
        Assert.Equal(example, restored.GetProperty("items")[1].GetProperty("value").GetString());
        Assert.Equal(200, (await JournalRequest(JournalToken("Alice"), "retire", PartitionJson, handler, tickets["Alice"])).Status);
        Assert.Equal(410, (await JournalRequest(JournalToken("Alice"), "words", WordsRequest(), handler, tickets["Alice"])).Status);
    }
}
