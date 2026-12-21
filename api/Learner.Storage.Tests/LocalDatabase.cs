using System.Data;
using System.Text.RegularExpressions;
using Microsoft.Data.SqlClient;
using Xunit;

namespace Learner.Storage.Tests;

// No configurable address, credentials or persistent connection pool. Each test
// owns a randomly named database on the runner's private LocalDB instance.
internal sealed partial class LocalDatabase : IAsyncDisposable
{
    private const string Server = @"Data Source=(localdb)\MSSQLLocalDB;Integrated Security=True;TrustServerCertificate=True;Pooling=False;Connect Timeout=60;";
    private readonly string name = "LearnerJournal_" + Guid.NewGuid().ToString("N");
    private readonly SqlConnection master = new(Server + "Initial Catalog=master");
    private bool created;

    private LocalDatabase() { }

    internal string ConnectionString => Server + "Initial Catalog=" + name;

    private static async Task<LocalDatabase> CreateEmptyAsync()
    {
        Assert.SkipWhen(!OperatingSystem.IsWindows(), "Requires Windows LocalDB.");
        var db = new LocalDatabase();
        try
        {
            await db.master.OpenAsync();
            using var admin = db.master.CreateCommand();
            admin.CommandText = "SELECT CONVERT(int, SERVERPROPERTY('IsLocalDB'))";
            if (await admin.ExecuteScalarAsync() is not 1) throw new InvalidOperationException("Expected LocalDB.");
            admin.CommandText = $"CREATE DATABASE [{db.name}] COLLATE Latin1_General_100_CI_AS";
            await admin.ExecuteNonQueryAsync();
            db.created = true;
            return db;
        }
        catch
        {
            await db.DisposeAsync();
            throw;
        }
    }

    internal static async Task<LocalDatabase> CreateAsync()
    {
        var db = await CreateEmptyAsync();
        try
        {
            await db.MigrateAsync("001-profiles.up.sql");
            await db.EnrolAsync("Alice");
            await db.EnrolAsync("alice");
            await db.MigrateAsync("002-journal.up.sql");
            await db.MigrateAsync("002-journal.up.sql");
            return db;
        }
        catch
        {
            await db.DisposeAsync();
            throw;
        }
    }

    // Use the actual profile procedure, including its first-read precondition.
    internal async Task EnrolAsync(string subject, string primaryCourse = "ja-aobane",
        string chineseTag = "zh", string japaneseEnrolmentTag = "ja")
    {
        await using var connection = new SqlConnection(ConnectionString);
        await connection.OpenAsync();
        using var command = new SqlCommand("dbo.LearnerProfileV1", connection) { CommandType = CommandType.StoredProcedure };
        command.Parameters.Add("@Issuer", SqlDbType.NVarChar, -1).Value = "issuer-A";
        command.Parameters.Add("@Subject", SqlDbType.NVarChar, -1).Value = subject;
        string tag;
        await using (var reader = await command.ExecuteReaderAsync())
        {
            Assert.True(await reader.ReadAsync());
            tag = reader.GetString(1);
        }
        command.Parameters.Add("@ExpectedTag", SqlDbType.NVarChar, -1).Value = tag;
        command.Parameters.Add("@Profile", SqlDbType.NVarChar, -1).Value = $$"""
            {
              "version":1,"displayName":"Ren","timeZone":"Australia/Sydney","dailyMinutes":25,
              "languages":[
                {"language":"{{chineseTag}}","readingAid":"none","speechSpeed":"natural","level":"intermediate","dailyMinutes":10},
                {"language":"ja","readingAid":"kana","speechSpeed":"slow","level":"beginner","dailyMinutes":15}
              ],
              "enrolments":[
                {"language":"ja","course":"ja-other","resume":"B01-E01-S002"},
                {"language":"{{japaneseEnrolmentTag}}","course":"{{primaryCourse}}","resume":"B01-E01-S009"},
                {"language":"{{chineseTag.ToLowerInvariant()}}","course":"zh-market","resume":null}
              ]
            }
            """;
        await command.ExecuteNonQueryAsync();
    }

    internal Task MigrateAsync(string file)
    {
        var path = Path.Combine(AppContext.BaseDirectory, "database", file);
        return ExecuteAsync(File.ReadAllText(path));
    }

    internal async Task ExecuteAsync(string sql)
    {
        await using var connection = new SqlConnection(ConnectionString);
        await connection.OpenAsync();
        using var command = connection.CreateCommand();
        foreach (var batch in Regex.Split(sql, @"(?im)^[ \t]*GO[ \t]*\r?$"))
        {
            if (string.IsNullOrWhiteSpace(batch)) continue;
            command.CommandText = batch;
            await command.ExecuteNonQueryAsync();
        }
    }

    // Only a database created by this fixture can be backed up. Restore
    // to a second random database with new files, never over the original.
    internal async Task RestoreCopyAsync(Func<Task> afterBackup, Func<LocalDatabase, Task> inspect)
    {
        if (!created) throw new InvalidOperationException();
        var folder = Directory.CreateTempSubdirectory("learner-restore-");
        try
        {
            await using var copy = new LocalDatabase();
            await copy.master.OpenAsync();
            using var command = copy.master.CreateCommand();
            command.CommandText = "SELECT CONVERT(int, SERVERPROPERTY('IsLocalDB'))";
            if (await command.ExecuteScalarAsync() is not 1) throw new InvalidOperationException("Expected LocalDB.");
            command.CommandTimeout = 90;
            command.Parameters.Add("@backup", SqlDbType.NVarChar, 4000).Value = Path.Combine(folder.FullName, "source.bak");
            command.CommandText = $"BACKUP DATABASE [{name}] TO DISK = @backup WITH COPY_ONLY, CHECKSUM";
            await command.ExecuteNonQueryAsync();
            await afterBackup();

            // The two logical names are assigned by CREATE DATABASE above.
            var path = folder.FullName.Replace("'", "''");
            command.CommandText = $"""
                RESTORE DATABASE [{copy.name}] FROM DISK = @backup WITH CHECKSUM,
                    MOVE N'{name}' TO N'{path}\copy.mdf',
                    MOVE N'{name}_log' TO N'{path}\copy_log.ldf';
                """;
            await command.ExecuteNonQueryAsync();
            copy.created = true;
            await inspect(copy);
        }
        finally { folder.Delete(recursive: true); }
    }

    internal async Task WhileOfflineAsync(Func<Task> attempt)
    {
        using var command = master.CreateCommand();
        command.CommandText = $"ALTER DATABASE [{name}] SET OFFLINE";
        await command.ExecuteNonQueryAsync();
        try
        {
            await attempt();
        }
        finally
        {
            command.CommandText = $"ALTER DATABASE [{name}] SET ONLINE";
            await command.ExecuteNonQueryAsync();
        }
    }

    public async ValueTask DisposeAsync()
    {
        try
        {
            if (created)
            {
                using var remove = new SqlCommand($"DROP DATABASE [{name}]", master);
                await remove.ExecuteNonQueryAsync();
                created = false;
            }
        }
        finally { await master.DisposeAsync(); }
    }
}
