using System.Security.Cryptography;
using System.Text;
using System.Text.Json;
using System.Text.RegularExpressions;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Mvc;
using Microsoft.Azure.Functions.Worker;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.Logging;

namespace Learner.Api;

// Load the packaged catalogue once per worker. No database connections
// or identity discovery during startup, health checks or anonymous probes.
public sealed class JournalRuntime
{
    internal JournalApi? Handler { get; }

    internal JournalRuntime(LearnerAccess access, IProfileStore? profiles, IConfiguration config,
        string directory, ILogger<JournalRuntime> logger)
    {
        if (!access.Enabled || profiles is not SqlProfileStore sql ||
            !bool.TryParse(config["LearnerEnableJournal"], out var enabled) || !enabled ||
            !Guid.TryParseExact(config["LearnerJournalDeploymentId"], "D", out var id) || id == Guid.Empty)
            return;

        try
        {
            Handler = new JournalApi(access, sql.Connection, ReadCatalogues(directory),
                new JournalDevices(new SqlDeviceSessions(sql.Connection, id)));
        }
        catch (Exception ex) when (ex is IOException or InvalidDataException or UnauthorizedAccessException
            or ArgumentException or InvalidOperationException or JsonException or NullReferenceException)
        {
            logger.LogError("Study history disabled. Check the packaged course catalogues.");
        }
    }

    private static JournalCatalogue ReadCatalogues(string directory)
    {
        var files = new List<string>();
        foreach (var line in File.ReadLines(Path.Combine(directory, "approved.txt")))
        {
            if (!Regex.IsMatch(line, @"\A[a-f0-9]{64}  ja-aobane-[a-f0-9]{16}\.json\z"))
                throw new InvalidDataException();
            var name = line[66..];
            var path = Path.Combine(directory, name);
            if (new FileInfo(path).Length is < 1 or > 4 * 1024 * 1024) throw new InvalidDataException();
            var bytes = File.ReadAllBytes(path);
            if (Convert.ToHexStringLower(SHA256.HashData(bytes)) != line[..64]) throw new InvalidDataException();
            using var json = JsonDocument.Parse(bytes);
            if (!json.RootElement.TryGetProperty("revision", out var revision) ||
                name != $"ja-aobane-{revision.GetString()}.json") throw new InvalidDataException();
            files.Add(Encoding.UTF8.GetString(bytes));
        }
        var catalogue = new JournalCatalogue(files.ToArray());
        if (!catalogue.Includes("ja", "ja-aobane")) throw new InvalidDataException();
        return catalogue;
    }
}

public sealed class JournalFunction(JournalRuntime runtime)
{
    // The isolated worker consumes MVC results. Keep serialization identical
    // to the multi-worker SQL rehearsal.
    private sealed class Response(IResult result) : IActionResult
    {
        public Task ExecuteResultAsync(ActionContext context) => result.ExecuteAsync(context.HttpContext);
    }

    [Function("LearnerJournal")]
    public async Task<IActionResult> Sync(
        [HttpTrigger(AuthorizationLevel.Anonymous, "post", Route = "v1/sync/{operation}")] HttpRequest request,
        string operation)
    {
        LearnerApi.SetHeaders(request);
        if (runtime.Handler is not { } handler)
            return new JsonResult(new { issue = "offline" }) { StatusCode = 503 };
        return new Response(await handler.Handle(request, operation));
    }
}
