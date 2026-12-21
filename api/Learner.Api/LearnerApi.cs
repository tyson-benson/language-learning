using System.Diagnostics;
using System.Text.Json;
using System.Text.Json.Serialization;
using Learner.Storage;
using Microsoft.AspNetCore.Authentication;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Mvc;
using Microsoft.Azure.Functions.Worker;
using Microsoft.Extensions.Logging;

namespace Learner.Api;

public sealed class LearnerApi(LearnerAccess access, ILogger<LearnerApi> logger, IProfileStore? store = null)
{
    private const int MaxBytes = 64 * 1024;
    internal static readonly JsonSerializerOptions ProfileJson = new()
    {
        PropertyNamingPolicy = JsonNamingPolicy.CamelCase,
        UnmappedMemberHandling = JsonUnmappedMemberHandling.Disallow,
        RespectNullableAnnotations = true,
        RespectRequiredConstructorParameters = true,
        AllowDuplicateProperties = false,
        MaxDepth = 8
    };

    internal static string SetHeaders(HttpRequest request)
    {
        var headers = request.HttpContext.Response.Headers;
        headers.CacheControl = "no-store";
        headers.AccessControlExposeHeaders = "ETag, X-Request-Id";
        var requestId = Guid.NewGuid().ToString("N");
        headers["X-Request-Id"] = requestId;
        return requestId;
    }

    [Function("Health")]
    public IActionResult Health([HttpTrigger(AuthorizationLevel.Anonymous, "get", Route = "v1/health")] HttpRequest request)
    {
        SetHeaders(request);
        var profiles = !access.Enabled || store == null ? "disabled" : store is SqlProfileStore ? "sql" : "test";
        return new JsonResult(new { status = "ok", version = 1, profiles });
    }

    [Function("LearnerProfile")]
    public async Task<IActionResult> ProfileRequest(
        [HttpTrigger(AuthorizationLevel.Anonymous, "get", "put", Route = "v1/profile")] HttpRequest request)
    {
        var started = Stopwatch.GetTimestamp();
        var requestId = SetHeaders(request);
        JsonResult result;
        try { result = await Handle(request, requestId); }
        catch (ProfileUnavailableException)
        {
            result = new JsonResult(new { error = new { code = "unavailable", requestId } }) { StatusCode = 503 };
        }
        logger.LogInformation("Profile request {RequestId} returned {Status} in {DurationMs} ms",
            requestId, result.StatusCode ?? 200, Stopwatch.GetElapsedTime(started).TotalMilliseconds);
        return result;
    }

    private async Task<JsonResult> Handle(HttpRequest request, string requestId)
    {
        JsonResult Error(int status, string code) =>
            new(new { error = new { code, requestId } }) { StatusCode = status };

        if (!access.Enabled || store == null) return Error(503, "unavailable");
        AuthenticateResult auth;
        try
        {
            auth = await request.HttpContext.AuthenticateAsync(LearnerAccess.Scheme);
        }
        catch (Exception ex) when (ex is InvalidOperationException or HttpRequestException or TimeoutException)
        {
            return Error(503, "unavailable");
        }
        if (!auth.Succeeded)
        {
            if (auth.Failure is InvalidOperationException or HttpRequestException or TimeoutException)
                return Error(503, "unavailable");
            request.HttpContext.Response.Headers.WWWAuthenticate = "Bearer";
            return Error(401, "unauthorized");
        }
        var identity = access.Authorize(auth.Principal);
        if (identity == null) return Error(403, "forbidden");

        ProfileEntry? entry;
        if (HttpMethods.IsGet(request.Method))
            entry = await store.GetAsync(identity, request.HttpContext.RequestAborted);
        else if (HttpMethods.IsPut(request.Method))
        {
            var expected = request.Headers.IfMatch.ToString();
            if (expected.Length == 0) return Error(428, "precondition_required");
            if (!request.HasJsonContentType()) return Error(415, "json_required");
            if (request.ContentLength > MaxBytes) return Error(413, "too_large");

            var body = new byte[MaxBytes + 1];
            var size = await request.Body.ReadAtLeastAsync(body, body.Length, false, request.HttpContext.RequestAborted);
            if (size > MaxBytes) return Error(413, "too_large");
            try
            {
                var profile = JsonSerializer.Deserialize<Profile>(body.AsSpan(0, size), ProfileJson);
                if (profile?.IsValid() != true) return Error(400, "invalid_profile");
                entry = await store.ReplaceAsync(identity, expected, profile, request.HttpContext.RequestAborted);
            }
            catch (JsonException)
            {
                return Error(400, "invalid_profile");
            }
            if (entry == null) return Error(412, "profile_changed");
        }
        else return Error(405, "method_not_allowed");

        request.HttpContext.Response.Headers.ETag = entry.ETag;
        return new JsonResult(new { learnerId = entry.LearnerId, profile = entry.Profile });
    }
}
