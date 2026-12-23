using System.Diagnostics;
using System.Net;
using System.Security.Cryptography;
using System.Text.Json;
using Learner.Storage;
using Learner.Storage.Tests;
using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Mvc;
using Microsoft.Extensions.Logging.Abstractions;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Logging;
using Xunit;

namespace Learner.Api.Tests;

public partial class ProfileTests
{
    [Fact]
    public async Task BrowserRecoveryMatchesSqlAfterGuestImportReplyLossAndRetirement()
    {
        var root = Environment.GetEnvironmentVariable("LEARNER_SYNC_ROOT");
        Assert.SkipWhen(string.IsNullOrEmpty(root), "Set LEARNER_SYNC_ROOT to run the LocalDB browser check.");
        await using var db = await LocalDatabase.CreateAsync();
        await db.MigrateAsync("003-sync.up.sql");
        await db.MigrateAsync("004-reset.up.sql");
        await db.MigrateAsync("005-devices.up.sql");
        await db.MigrateAsync("006-sessions.up.sql");
        await db.MigrateAsync("007-journal-role.up.sql");
        await db.MigrateAsync("008-words.up.sql");
        var worker = SqlWorker(db);
        async Task<Guid> Enrol(string subject)
        {
            var first = await Send(Token(subject), handler: worker);
            var saved = await Send(Token(subject), Body, first.Tag, handler: worker);
            Assert.Equal(200, saved.Status);
            return saved.Data.GetProperty("learnerId").GetGuid();
        }
        var learnerId = await Enrol("River");
        var otherId = await Enrol("Fern");
        Assert.NotEqual(learnerId, otherId);
        var previewId = await Enrol("Maple");
        var concurrentId = await Enrol("Reed");

        // Never use inherited endpoints, external discovery or a supplied database.
        var builder = WebApplication.CreateSlimBuilder();
        builder.Configuration.Sources.Clear();
        builder.Logging.ClearProviders();
        builder.WebHost.ConfigureKestrel(server => server.Listen(IPAddress.Loopback, 0));
        AddTestIdentity(builder.Services);
        await using var host = builder.Build();
        // Package the approved releases just as the Functions build does.
        var releases = Directory.CreateTempSubdirectory("learner-releases-");
        var clusterId = Guid.NewGuid();
        var config = new ConfigurationBuilder().AddInMemoryCollection(new Dictionary<string, string?>
        {
            ["LearnerEnableJournal"] = "true", ["LearnerJournalDeploymentId"] = clusterId.ToString()
        }).Build();
        JournalFunction Worker()
        {
            var runtime = new JournalRuntime(host.Services.GetRequiredService<LearnerAccess>(),
                new SqlProfileStore(db.ConnectionString), config, releases.FullName, NullLogger<JournalRuntime>.Instance);
            Assert.NotNull(runtime.Handler);
            return new JournalFunction(runtime);
        }
        JournalFunction challenges, registrations, activity;
        try
        {
            await RunNode(root!, "database/sync-catalogue.mjs", "", TestContext.Current.CancellationToken,
                "--package", releases.FullName);
            File.Copy(Path.Combine(root!, "database", "sync-releases", "approved.txt"),
                Path.Combine(releases.FullName, "approved.txt"));
            // Independent workers share SQL and deployment ID, never memory.
            challenges = Worker();
            registrations = Worker();
            activity = Worker();
        }
        finally { releases.Delete(true); }
        host.MapGet("/", () => Results.Content("<!doctype html><link rel='icon' href='data:,'><title>Local sync test</title>", "text/html"));
        host.MapPost("/v1/sync/{operation}", async (HttpRequest request, string operation) =>
        {
            var worker = operation switch { "challenge" => challenges, "register" => registrations, _ => activity };
            var result = await worker.Sync(request, operation);
            await result.ExecuteResultAsync(new ActionContext { HttpContext = request.HttpContext });
        });
        // Only the fixture controller can expire tickets or reset Fern.
        // This key stays in the Node process and never reaches a browser.
        var resetKey = Convert.ToHexString(RandomNumberGenerator.GetBytes(32));
        var fern = new SqlJournal(db.ConnectionString, Issuer, "Fern", "ja", "ja-aobane");
        host.MapPost("/fixture/expire-tickets", async Task<IResult> (HttpRequest request) =>
        {
            if (request.Headers["X-Fixture-Reset"] != resetKey) return Results.Unauthorized();
            await db.ExecuteAsync("""
                UPDATE dbo.LearnerDeviceSession SET ExpiresAt = DATEADD(second, -1, SYSUTCDATETIME())
                WHERE PublicKey IS NOT NULL;
                IF @@ROWCOUNT < 2 THROW 51032, 'Expected two connected devices.', 1;
                """);
            return Results.NoContent();
        });
        host.MapPost("/fixture/reset-fern", async Task<IResult> (HttpRequest request) =>
        {
            if (request.Headers["X-Fixture-Reset"] != resetKey) return Results.Unauthorized();
            var generation = await fern.ResetStudyAsync(1, request.HttpContext.RequestAborted);
            return Results.Json(new { generation });
        });
        var ct = TestContext.Current.CancellationToken;
        await host.StartAsync(ct);
        try
        {
            var origin = Assert.Single(host.Urls);
            Assert.StartsWith("http://127.0.0.1:", origin);
            var sessions = new
            {
                origin, learnerId, otherId, resetKey, previewId, preview = JournalToken("Maple"),
                concurrentId, current = JournalToken("Reed"),
                expired = Token("Reed", scope: "profile.readwrite journal.sync", lifetime: -600),
                phone = JournalToken("River"), laptop = JournalToken("River"),
                replacement = JournalToken("River"), other = JournalToken("Fern"),
                sleeping = JournalToken("Fern"), fresh = JournalToken("Fern"),
                peer = JournalToken("Fern")
            };
            var output = await RunNode(root!, "infra/api/check-sql-sync.mjs", JsonSerializer.Serialize(sessions), ct);
            Assert.Contains("SQL device renewal passed", output);
            Assert.Contains("SQL browser sync passed", output);
            Assert.Contains("SQL consent and recovery passed", output);
            Assert.Contains("SQL concurrent study passed", output);
            Assert.Contains("SQL browser reset passed", output);
            Assert.Contains("SQL device enrolment passed", output);
            Assert.Contains("SQL notebook sync passed", output);
            Console.WriteLine(output);
        }
        finally { await host.StopAsync(CancellationToken.None); }

        // Reopen without the HTTP process. Compare both recovery paths to
        // the same browser expectations, including the original receipt order.
        var journal = new SqlJournal(db.ConnectionString, Issuer, "River", "ja", "ja-aobane");
        await Assert.ThrowsAsync<DeviceRetiredException>(() => journal.ReadSyncAsync("11-22", 1, 0, 64, ct));
        var recovered = await journal.ReadSyncAsync("55-66", 1, 0, 64, ct);
        Assert.Equal("guest:11-22:0", recovered.Seed?.Key);
        Assert.Equal(new[] { "33-44:1", "11-22:1", "11-22:2", "11-22:3" },
            recovered.Page.Events.Select(row => row.Event.EventId));
        Assert.Equal("attempt", recovered.Page.Events[2].Event.Type);
        Assert.Equal(4, await journal.RebuildAsync(fromStart: true, ct));
        Assert.Equal(0, await journal.RebuildAsync(ct: ct));
        var result = await journal.SyncProgressAsync("55-66", 1, ct);
        Assert.True(result.Completed("B01-E01-S001"));
        Assert.Equal(6, result.ReviewCount);
        const string session = "B01-E01-S009";
        Assert.Equal("11-22:3", result.Audio(session)?.EventId);
        Assert.Equal(new CardSchedule(session, "R001", "33-44:1", 3, 1_800_604_860_000),
            result.Review(session, "R001"));

        var concurrent = new SqlJournal(db.ConnectionString, Issuer, "Reed", "ja", "ja-aobane");
        Assert.Equal(4, await concurrent.RebuildAsync(fromStart: true, ct));
        var progress = await concurrent.SyncProgressAsync("21-22", 1, ct);
        Assert.Equal(2, progress.ReviewCount);
        Assert.Equal(90_000L, progress.ActiveMs);
        Assert.Equal(new CardSchedule(session, "R001", "16-17:1", 2, 1_800_260_100_000),
            progress.Review(session, "R001"));

        await Assert.ThrowsAsync<DeviceRetiredException>(() => fern.RegisterSyncDeviceAsync("11-22", 2, ct));
        await Assert.ThrowsAsync<DeviceRetiredException>(() => fern.ReadSyncAsync("33-44", 1, 0, 64, ct));
        var fresh = await fern.ReadSyncAsync("99-00", 2, 0, 64, ct);
        Assert.Null(fresh.Seed);
        var receipt = Assert.Single(fresh.Page.Events).Receipt;
        Assert.Equal("77-88:1", receipt.EventId);
        Assert.Equal(1, receipt.Cursor);
        Assert.Equal(1, await fern.RebuildAsync(fromStart: true, ct));
        Assert.Equal(1, (await fern.SyncProgressAsync("77-88", 2, ct)).ReviewCount);
    }

    private static async Task<string> RunNode(string root, string script, string input, CancellationToken ct, params string[] args)
    {
        // Short-lived fixture credentials stay off the command line and disk.
        using var process = new Process
        {
            StartInfo = new ProcessStartInfo("node")
            {
                WorkingDirectory = root, UseShellExecute = false,
                RedirectStandardInput = true, RedirectStandardOutput = true, RedirectStandardError = true
            }
        };
        process.StartInfo.ArgumentList.Add(script);
        foreach (var arg in args) process.StartInfo.ArgumentList.Add(arg);
        process.Start();
        using var timeout = CancellationTokenSource.CreateLinkedTokenSource(ct);
        timeout.CancelAfter(TimeSpan.FromMinutes(2));
        try
        {
            var output = process.StandardOutput.ReadToEndAsync(timeout.Token);
            var error = process.StandardError.ReadToEndAsync(timeout.Token);
            await process.StandardInput.WriteAsync(input.AsMemory(), timeout.Token);
            process.StandardInput.Close();
            await process.WaitForExitAsync(timeout.Token);
            Assert.True(process.ExitCode == 0, await error);
            return await output;
        }
        finally
        {
            if (!process.HasExited) process.Kill(entireProcessTree: true);
        }
    }
}
