using System.Data;
using System.Text.Json;
using Microsoft.Data.SqlClient;

namespace Learner.Storage;

public sealed record WordChange(string Key, string Value, long Base);
public sealed record NotebookRow(string Key, string Value, long Revision);
public sealed record NotebookPage(long Next, bool More, List<NotebookRow> Items, List<NotebookRow> Conflicts);

public sealed partial class SqlJournal
{
    // Private, editable text belongs to the language notebook, never the immutable event log.
    private bool ValidWord(WordChange edit)
    {
        if (edit is not { Key.Length: > 0 and <= 1024, Value.Length: > 0 and <= 8192,
            Base: >= 0 and <= LearningEvent.MaxSafeInteger }) return false;
        var prefix = $"learning.account.words.v1.{language}:";
        var note = edit.Key.StartsWith(prefix + "notes:", StringComparison.Ordinal);
        if (!note && !edit.Key.StartsWith(prefix + "example:", StringComparison.Ordinal)) return false;
        var options = new JsonDocumentOptions { MaxDepth = 4 };
        using var id = JsonDocument.Parse(edit.Key[(prefix.Length + (note ? 6 : 8))..], options);
        var key = id.RootElement;
        if (key.ValueKind != JsonValueKind.Array) return false;
        var length = key.GetArrayLength();
        if (note ? length != 5 : length is not (7 or 9)) return false;
        for (var i = 0; i < length; i++)
        {
            if (length == 9 && i == 4)
            {
                if (!Slot(key[i])) return false;
            }
            else if (key[i].ValueKind != JsonValueKind.String) return false;
        }
        if (key[0].GetString() != (note ? language : courseId)) return false;
        using var json = JsonDocument.Parse(edit.Value, options);
        var value = json.RootElement;
        static bool Shape(JsonElement el, params string[] fields) =>
            el.ValueKind == JsonValueKind.Object && el.EnumerateObject().Count() == fields.Length
            && fields.All(f => el.TryGetProperty(f, out _));
        static bool Strings(JsonElement el, params string[] fields) =>
            fields.All(f => el.TryGetProperty(f, out var item) && item.ValueKind == JsonValueKind.String);
        static bool Millis(JsonElement el, long min) => el.ValueKind == JsonValueKind.Number &&
            el.TryGetInt64(out long n) && n >= min && n <= LearningEvent.MaxSafeInteger;
        static bool Slot(JsonElement el) => el.ValueKind == JsonValueKind.Number &&
            el.TryGetInt32(out var n) && n is >= 0 and <= 4095;

        if (note)
        {
            if (!Shape(value, "notes", "tags", "archivedAt") || !Strings(value, "notes") ||
                value.GetProperty("notes").GetString()!.Length > 2000 || !Millis(value.GetProperty("archivedAt"), 0))
                return false;
            var tags = value.GetProperty("tags");
            return tags.ValueKind == JsonValueKind.Array && tags.GetArrayLength() <= 20 &&
                tags.EnumerateArray().All(t => t.ValueKind == JsonValueKind.String && t.GetString()!.Length <= 40);
        }
        if (!Shape(value, "word", "source", "savedAt") || !Millis(value.GetProperty("savedAt"), 1)) return false;
        var word = value.GetProperty("word");
        var src = value.GetProperty("source");
        if (word.ValueKind != JsonValueKind.Object || word.EnumerateObject().Count() != 8 ||
            !Strings(word, "text", "role", "kana", "roman", "label", "meaning", "usage", "note") ||
            src.ValueKind != JsonValueKind.Object ||
            !Strings(src, "course", "track", "title", "example", "translation", "kind") ||
            src.GetProperty("course").GetString() != courseId) return false;
        var kind = src.GetProperty("kind").GetString();
        if (kind != key[2].GetString()) return false;
        if (kind == "reference")
            return length == 7 && src.EnumerateObject().Count() == 7 && Strings(src, "reference")
                && src.GetProperty("reference").GetString() == key[1].GetString();
        return length == 9 && kind is "practice" or "transcript" && src.EnumerateObject().Count() == 10 &&
            Strings(src, "session", "lesson", "model") && src.TryGetProperty("slot", out var slot) && Slot(slot) &&
            slot.GetInt32() == key[4].GetInt32() && src.GetProperty("session").GetString() == key[1].GetString() &&
            src.GetProperty("model").GetString() == key[3].GetString();
    }

    public Task<NotebookPage> ExchangeWordsAsync(string deviceId, long generation, long after,
        WordChange[] changes, CancellationToken ct = default)
    {
        if (changes is null or { Length: > 8 } || after is < 0 or > LearningEvent.MaxSafeInteger)
            throw new ArgumentException("Invalid notebook request.");
        var edits = changes.ToArray();
        if (!edits.All(ValidWord) || edits.Select(e => e.Key).Distinct().Count() != edits.Length)
            throw new ArgumentException("Invalid notebook entry.");
        if (publicKey == null) throw new UnauthorizedAccessException();
        return RunAsync(true, async session =>
        {
            await CheckDevice(session, deviceId, generation, ct, write: true);
            using var query = session.Command("dbo.ExchangeLearnerWords");
            query.CommandType = CommandType.StoredProcedure;
            query.Parameters.Add("@device", SqlDbType.NVarChar, 160).Value = deviceId;
            query.Parameters.Add("@generation", SqlDbType.BigInt).Value = generation;
            query.Parameters.Add("@key", SqlDbType.VarBinary, 91).Value = publicKey;
            query.Parameters.Add("@after", SqlDbType.BigInt).Value = after;
            query.Parameters.Add("@changes", SqlDbType.NVarChar, -1).Value = JsonSerializer.Serialize(edits);
            try
            {
                await using var reader = await query.ExecuteReaderAsync(ct);
                NotebookRow Row() => new(reader.GetString(0), reader.GetString(1), reader.GetInt64(2));
                var conflicts = new List<NotebookRow>();
                while (await reader.ReadAsync(ct)) conflicts.Add(Row());
                if (!await reader.NextResultAsync(ct)) throw new InvalidDataException();
                var items = new List<NotebookRow>();
                while (await reader.ReadAsync(ct))
                {
                    if (items.Count == 16) return new NotebookPage(items[^1].Revision, true, items, conflicts);
                    items.Add(Row());
                }
                return new NotebookPage(items.LastOrDefault()?.Revision ?? after, false, items, conflicts);
            }
            catch (SqlException e) when (e.Number == 51040) { throw new JournalStaleException(); }
        }, ct, deviceId: deviceId);
    }
}
