using System.Data;
using Microsoft.Data.SqlClient;

namespace Learner.Storage;

public sealed record StoredProfile(Guid LearnerId, string ETag, string? Json);
public sealed class ProfileUnavailableException() : Exception("Profile storage unavailable.");

public sealed class SqlProfiles
{
    private readonly string connectionString;

    public SqlProfiles(string connectionString)
    {
        var settings = new SqlConnectionStringBuilder(connectionString);
        if (string.IsNullOrWhiteSpace(settings.DataSource) || string.IsNullOrWhiteSpace(settings.InitialCatalog))
            throw new ArgumentException("A server and database are required.");
        settings.ConnectRetryCount = 0;
        settings.PersistSecurityInfo = false;
        this.connectionString = settings.ConnectionString;
    }

    // Only the verified principal can select a learner. A write must supply
    // the exact revision returned by the original read, including the quotes.
    public async Task<StoredProfile> GetAsync(string issuer, string subject, CancellationToken ct) =>
        await ExecuteAsync(issuer, subject, null, null, ct) ?? throw new ProfileUnavailableException();

    public Task<StoredProfile?> ReplaceAsync(string issuer, string subject, string tag, string json, CancellationToken ct)
    {
        ArgumentNullException.ThrowIfNull(tag);
        ArgumentNullException.ThrowIfNull(json);
        return ExecuteAsync(issuer, subject, tag, json, ct);
    }

    private async Task<StoredProfile?> ExecuteAsync(string issuer, string subject, string? tag,
        string? json, CancellationToken ct)
    {
        // The browser gives a profile request ten seconds. Leave time to
        // report an outage, without silently retrying an uncertain write.
        using var budget = CancellationTokenSource.CreateLinkedTokenSource(ct);
        budget.CancelAfter(TimeSpan.FromSeconds(8));
        var token = budget.Token;
        try
        {
            await using var connection = new SqlConnection(connectionString);
            await connection.OpenAsync(token);
            using var command = new SqlCommand("dbo.LearnerProfileV1", connection)
            {
                CommandType = CommandType.StoredProcedure
            };
            command.Parameters.Add("@Issuer", SqlDbType.NVarChar, -1).Value = issuer;
            command.Parameters.Add("@Subject", SqlDbType.NVarChar, -1).Value = subject;
            if (json != null)
            {
                command.Parameters.Add("@ExpectedTag", SqlDbType.NVarChar, -1).Value = tag;
                command.Parameters.Add("@Profile", SqlDbType.NVarChar, -1).Value = json;
            }
            await using var reader = await command.ExecuteReaderAsync(token);
            if (!await reader.ReadAsync(token)) throw new ProfileUnavailableException();
            var id = reader.GetGuid(0);
            var revision = reader.GetString(1);
            var saved = reader.IsDBNull(2) ? null : reader.GetString(2);
            if (id == Guid.Empty || revision.Length != 34 || revision[0] != '"' || revision[^1] != '"' ||
                !Guid.TryParseExact(revision[1..^1], "N", out _) || (json != null && saved == null) ||
                await reader.ReadAsync(token) || await reader.NextResultAsync(token))
                throw new ProfileUnavailableException();
            return new(id, revision, saved);
        }
        catch (SqlException ex) when (ex.Number == 51004 && json != null) { return null; }
        catch (OperationCanceledException) when (!ct.IsCancellationRequested) { throw new ProfileUnavailableException(); }
        catch (Exception ex) when (ex is SqlException or TimeoutException or InvalidOperationException or
            InvalidCastException or IndexOutOfRangeException or ArgumentException or IOException or NotSupportedException)
        {
            // Driver errors can contain server, account and rejected values.
            throw new ProfileUnavailableException();
        }
    }
}
