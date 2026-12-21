using System.Security.Cryptography;
using System.Text;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Mvc;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Logging.Abstractions;
using Xunit;

namespace Learner.Api.Tests;

public partial class ProfileTests
{
    [Fact]
    public async Task FunctionRequiresSqlOptInAndAnIntactCoursePackageBeforeAuthentication()
    {
        var directory = Directory.CreateTempSubdirectory("journal-");
        try
        {
            var access = services.GetRequiredService<LearnerAccess>();
            var sql = new SqlProfileStore("Server=127.0.0.1,1;Database=unused;Connect Timeout=1");
            var config = new ConfigurationBuilder().AddInMemoryCollection().Build();
            JournalRuntime Runtime(IProfileStore? store) => new(access, store, config, directory.FullName,
                NullLogger<JournalRuntime>.Instance);

            var file = Path.Combine(directory.FullName, "ja-aobane-1234567890abcdef.json");
            var list = Path.Combine(directory.FullName, "approved.txt");
            var bytes = Encoding.UTF8.GetBytes(FirstRelease.Replace("first", "1234567890abcdef"));
            File.WriteAllBytes(file, bytes);
            var pin = Convert.ToHexStringLower(SHA256.HashData(bytes)) + "  " + Path.GetFileName(file);
            File.WriteAllText(list, pin + "\n");
            config["LearnerJournalDeploymentId"] = Guid.NewGuid().ToString();
            var disabled = Runtime(sql);
            Assert.Null(disabled.Handler);
            config["LearnerEnableJournal"] = "true";
            Assert.Null(Runtime(null).Handler);
            Assert.Null(Runtime(new TestProfileStore()).Handler);
            var enabled = Runtime(sql);
            Assert.NotNull(enabled.Handler);

            async Task<int> Status(JournalRuntime runtime, string? token)
            {
                using var scope = services.CreateScope();
                var context = new DefaultHttpContext { RequestServices = scope.ServiceProvider };
                context.Response.Body = new MemoryStream();
                context.Request.Method = "POST";
                if (token != null) context.Request.Headers.Authorization = "Bearer " + token;
                var result = await new JournalFunction(runtime).Sync(context.Request, "status");
                await result.ExecuteResultAsync(new ActionContext { HttpContext = context });
                Assert.Equal("no-store", context.Response.Headers.CacheControl.ToString());
                Assert.True(Guid.TryParseExact(context.Response.Headers["X-Request-Id"], "N", out _));
                return context.Response.StatusCode;
            }

            Assert.Equal(503, await Status(disabled, JournalToken("River")));
            Assert.Equal(401, await Status(enabled, null));
            Assert.Equal(403, await Status(enabled, Token("River")));
            Assert.Equal(415, await Status(enabled, JournalToken("River")));

            config["LearnerJournalDeploymentId"] = Guid.Empty.ToString();
            Assert.Null(Runtime(sql).Handler);
            config["LearnerJournalDeploymentId"] = Guid.NewGuid().ToString();
            File.AppendAllText(file, " ");
            Assert.Null(Runtime(sql).Handler);
            File.WriteAllBytes(file, bytes);
            File.WriteAllText(list, pin + "\n" + pin);
            Assert.Null(Runtime(sql).Handler);
            File.WriteAllText(list, pin.Replace("ja-aobane", "../outside"));
            Assert.Null(Runtime(sql).Handler);
            File.Delete(list);
            Assert.Null(Runtime(sql).Handler);
        }
        finally { directory.Delete(true); }
    }
}
