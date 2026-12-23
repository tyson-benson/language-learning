using System.Globalization;
using System.Text.Json;
using System.Text.Json.Nodes;
using System.Text.Json.Serialization;
using System.Text.RegularExpressions;
using Learner.Storage;
using Microsoft.AspNetCore.Authentication;
using Microsoft.AspNetCore.Http;
using Microsoft.Data.SqlClient;

namespace Learner.Api;

internal sealed class JournalApi(LearnerAccess access, string connectionString, JournalCatalogue catalogue, JournalDevices devices)
{
    internal JournalDevices Devices { get; } = devices;
    private const int MaxBytes = 512 * 1024;
    private const int BatchLimit = 64;
    private const long MaxSafeInteger = 9_007_199_254_740_991;
    private static readonly JsonSerializerOptions Wire = new(JsonSerializerDefaults.Strict)
    {
        PropertyNamingPolicy = JsonNamingPolicy.CamelCase,
        DefaultIgnoreCondition = JsonIgnoreCondition.WhenWritingNull,
        MaxDepth = 8
    };
    private record Partition(int Version, string Language, string CourseId, long Generation);
    private sealed record Course(int Version, string Language, string CourseId);
    private record Start(int Version, string Language, string CourseId, long Generation, string DeviceId)
        : Partition(Version, Language, CourseId, Generation);
    private sealed record Proof(int Version, string Language, string CourseId, long Generation, string DeviceId,
        string Challenge, string PublicKey, string Signature) : Start(Version, Language, CourseId, Generation, DeviceId);
    private sealed record Push(int Version, string Language, string CourseId, long Generation,
        long After, JsonElement[] Events, JsonElement Seed = default) : Partition(Version, Language, CourseId, Generation);
    private sealed record Words(int Version, string Language, string CourseId, long Generation,
        long After, WordChange[] Changes) : Partition(Version, Language, CourseId, Generation);
    private sealed record Pull(int Version, string Language, string CourseId, long Generation,
        long After, int Limit) : Partition(Version, Language, CourseId, Generation);

    private static IResult Error(int status, string issue = "invalid") => Results.Json(new { issue }, statusCode: status);

    public async Task<IResult> Handle(HttpRequest request, string operation)
    {
        request.HttpContext.Response.Headers.CacheControl = "no-store";
        if (!access.Enabled) return Error(503, "offline");
        if (!HttpMethods.IsPost(request.Method)) return Error(405);
        if (operation is not ("status" or "challenge" or "register" or "retire" or "push" or "pull" or "words")) return Error(404);
        try
        {
            var auth = await request.HttpContext.AuthenticateAsync(LearnerAccess.Scheme);
            if (!auth.Succeeded)
            {
                if (auth.Failure is InvalidOperationException or HttpRequestException or TimeoutException)
                    return Error(503, "offline");
                request.HttpContext.Response.Headers.WWWAuthenticate = "Bearer";
                return Error(401, "expired");
            }
            var identity = access.Authorize(auth.Principal);
            if (identity == null || auth.Principal.FindAll("scp").ToArray() is not [var scopes] ||
                scopes.Subject != auth.Principal.Identity || !scopes.Value.Split(' ').Contains("journal.sync"))
                return Error(403);

            if (!request.HasJsonContentType()) return Error(415);
            if (request.ContentLength > MaxBytes) return Error(413);
            var ct = request.HttpContext.RequestAborted;
            var buffer = new byte[MaxBytes + 1];
            var length = await request.Body.ReadAtLeastAsync(buffer, buffer.Length, false, ct);
            if (length > MaxBytes) return Error(413);
            var ticket = request.Headers["X-Learner-Device-Ticket"].ToString();
            return await Exchange(operation, identity, ticket, buffer.AsMemory(0, length), ct);
        }
        catch (JournalConflictException) { return Error(409, "conflict"); }
        catch (JournalStaleException) { return Error(409, "stale"); }
        catch (DeviceRetiredException) { return Error(410, "deleted"); }
        catch (UnauthorizedAccessException) { return Error(403); }
        catch (Exception e) when (e is JsonException or ArgumentException) { return Error(400); }
        catch (Exception e) when (e is SqlException or InvalidDataException or InvalidOperationException
                                  or HttpRequestException or TimeoutException) { return Error(503, "offline"); }
    }

    private async Task<IResult> Exchange(string operation, ExternalIdentity identity, string ticket,
        ReadOnlyMemory<byte> body, CancellationToken ct)
    {
        if (operation == "status")
        {
            var course = JsonSerializer.Deserialize<Course>(body.Span, Wire);
            if (course is not { Version: 1, Language.Length: > 0, CourseId.Length: > 0 }) return Error(400);
            if (!catalogue.Includes(course.Language, course.CourseId)) return Error(403);
            var current = SqlJournal.ForRuntime(connectionString, identity.Issuer, identity.Subject, course.Language, course.CourseId);
            var status = await current.DeviceStatusAsync(ct);
            return Results.Json(new { course.Version, course.Language, course.CourseId, status.Generation, status.LearnerId }, Wire);
        }

        Partition? request = operation switch
        {
            "challenge" => JsonSerializer.Deserialize<Start>(body.Span, Wire),
            "register" => JsonSerializer.Deserialize<Proof>(body.Span, Wire),
            "words" => JsonSerializer.Deserialize<Words>(body.Span, Wire),
            "push" => JsonSerializer.Deserialize<Push>(body.Span, Wire),
            "pull" => JsonSerializer.Deserialize<Pull>(body.Span, Wire),
            _ => JsonSerializer.Deserialize<Partition>(body.Span, Wire)
        };
        if (request is not { Version: 1, Generation: > 0 and <= MaxSafeInteger, Language.Length: > 0, CourseId.Length: > 0 })
            return Error(400);
        var (version, language, courseId, generation) = request;
        if (!catalogue.Includes(language, courseId)) return Error(403);
        var target = new DeviceTarget(identity, language, courseId, generation);
        if (request is Start start) return await Enrol(target, start, ct);

        DeviceBinding binding;
        try { binding = await Devices.ResolveAsync(target, ticket, ct); }
        catch (UnauthorizedAccessException) when (ticket.Length == 64) { return Error(403, "expired"); }
        var device = binding.DeviceId;
        var journal = SqlJournal.ForRuntime(connectionString, identity.Issuer, identity.Subject, language, courseId, binding);

        if (request is Words words)
        {
            var page = await journal.ExchangeWordsAsync(device, generation, words.After, words.Changes, ct);
            return Results.Json(new { version, language, courseId, generation, words.After,
                page.Next, page.More, page.Items, page.Conflicts }, Wire);
        }
        if (request is Push push)
        {
            if (push.After is < 0 or > MaxSafeInteger || push.Events is null or { Length: > BatchLimit }) return Error(400);
            var seed = push.Seed.ValueKind == JsonValueKind.Undefined ? null : GuestSeed.Parse(push.Seed.GetRawText(), device);
            if (seed == null && push.Events.Length == 0) return Error(400);
            var events = push.Events.Select(e => LearningEvent.Parse(e.GetRawText())).ToArray();
            if (events.Any(e => e.DeviceId != device || e.Language != language || e.CourseId != courseId) ||
                !catalogue.Accepts(events, seed))
                return Error(400);
            var result = await journal.PushAsync(device, generation, push.After, events, seed, ct);
            var receipts = result.Select(r => new { r.EventId, r.ReceivedAt, cursor = r.Cursor.ToString(CultureInfo.InvariantCulture) });
            return Results.Json(new { version, language, courseId, generation, receipts, seedKey = seed?.Key }, Wire);
        }
        if (request is Pull pull)
        {
            if (pull.After is < 0 or > MaxSafeInteger || pull.Limit is < 1 or > BatchLimit) return Error(400);
            var (page, seed) = await journal.ReadSyncAsync(device, generation, pull.After, pull.Limit, ct);
            // Profiles compare language tags case-insensitively. A device
            // verifies the exact spelling it requested. Preserve the original
            // event in SQL and use the caller’s spelling on the wire only.
            var events = page.Events.Select(row =>
            {
                var item = JsonNode.Parse(row.Event.CanonicalJson)!.AsObject();
                item["language"] = language;
                return item;
            }).ToArray();
            return Results.Json(new { version, language, courseId, generation, pull.After,
                next = page.NextCursor, more = page.HasMore, events, seed }, Wire);
        }
        await journal.RetireSyncDeviceAsync(device, generation, ct);
        return Results.Json(request, Wire);
    }

    private async Task<IResult> Enrol(DeviceTarget target, Start request, CancellationToken ct)
    {
        var (version, language, courseId, generation, deviceId) = request;
        if (string.IsNullOrEmpty(deviceId) || !Regex.IsMatch(deviceId, @"\A[a-zA-Z0-9._:-]{1,160}\z"))
            return Error(400);
        var identity = target.Identity;
        try
        {
            if (request is Proof proof)
            {
                var login = await Devices.ProveAsync(target, deviceId, proof.Challenge, proof.PublicKey, proof.Signature, ct);
                var journal = SqlJournal.ForRuntime(connectionString, identity.Issuer, identity.Subject, language, courseId, login.Binding);
                var learnerId = await journal.RegisterSyncDeviceAsync(deviceId, generation, ct);
                var ticket = await Devices.GrantAsync(login, ct);
                return Results.Json(new { version, language, courseId, generation, learnerId, deviceId, ticket }, Wire);
            }

            var current = SqlJournal.ForRuntime(connectionString, identity.Issuer, identity.Subject, language, courseId);
            var status = await current.DeviceStatusAsync(ct);
            if (generation > status.Generation) throw new JournalStaleException();
            if (generation < status.Generation) throw new DeviceRetiredException(status.LearnerId);
            var challenge = await Devices.BeginAsync(target, status.LearnerId, deviceId, ct);
            return Results.Json(new { version, language, courseId, generation, status.LearnerId, deviceId, challenge }, Wire);
        }
        catch (DeviceRetiredException e) when (e.Owner.HasValue)
        {
            // A returning browser verifies the scope before clearing a local copy.
            return Results.Json(new { issue = "deleted", version, language, courseId, generation,
                learnerId = e.Owner.Value, deviceId }, Wire, statusCode: 410);
        }
    }
}
