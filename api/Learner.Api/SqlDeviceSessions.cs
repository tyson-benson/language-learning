using System.Data;
using System.Security.Cryptography;
using System.Text.Json;
using Microsoft.Data.SqlClient;

namespace Learner.Api;

// Shared only by workers of the same deployment. A restored database gets
// a new deployment ID. Never persist a ticket, challenge or bearer token.
internal sealed class SqlDeviceSessions : IDeviceSessions
{
    private readonly string connectionString;
    private readonly Guid clusterId;

    internal SqlDeviceSessions(string connectionString, Guid clusterId)
    {
        ArgumentException.ThrowIfNullOrWhiteSpace(connectionString);
        if (clusterId == Guid.Empty) throw new ArgumentException("Missing deployment ID.");
        this.connectionString = connectionString;
        this.clusterId = clusterId;
    }

    private SqlCommand Command(SqlConnection connection, string procedure, DeviceTarget target, string token)
    {
        var command = new SqlCommand(procedure, connection) { CommandType = CommandType.StoredProcedure };
        // Use unambiguous, case-sensitive fields. The authenticated principal
        // and the stored binding are still rechecked by the journal transaction.
        command.Parameters.Add("@TokenHash", SqlDbType.Binary, 32).Value =
            SHA256.HashData(JsonSerializer.SerializeToUtf8Bytes(new { clusterId, token }));
        command.Parameters.Add("@TargetHash", SqlDbType.Binary, 32).Value =
            SHA256.HashData(JsonSerializer.SerializeToUtf8Bytes(target));
        return command;
    }

    public async Task StoreAsync(DeviceTarget target, string token, DeviceSession session, CancellationToken ct)
    {
        await using var connection = new SqlConnection(connectionString);
        using var command = Command(connection, "dbo.IssueLearnerDeviceSession", target, token);
        command.Parameters.Add("@Owner", SqlDbType.UniqueIdentifier).Value = session.Owner;
        command.Parameters.Add("@Device", SqlDbType.NVarChar, 160).Value = session.Device;
        command.Parameters.Add("@Key", SqlDbType.VarBinary, 91).Value = session.PublicKey == null
            ? DBNull.Value : Convert.FromBase64String(session.PublicKey);
        await connection.OpenAsync(ct);
        await command.ExecuteNonQueryAsync(ct);
    }

    public async Task<DeviceSession> ReadAsync(DeviceTarget target, string token, bool challenge, CancellationToken ct)
    {
        if (token is not { Length: 64 }) throw new UnauthorizedAccessException();
        await using var connection = new SqlConnection(connectionString);
        using var command = Command(connection, "dbo.ReadLearnerDeviceSession", target, token);
        command.Parameters.Add("@Challenge", SqlDbType.Bit).Value = challenge;
        await connection.OpenAsync(ct);
        await using var reader = await command.ExecuteReaderAsync(ct);
        if (!await reader.ReadAsync(ct) || reader.IsDBNull(2) != challenge)
            throw new UnauthorizedAccessException();
        return new(reader.GetGuid(0), reader.GetString(1),
            challenge ? null : Convert.ToBase64String(reader.GetFieldValue<byte[]>(2)));
    }
}
