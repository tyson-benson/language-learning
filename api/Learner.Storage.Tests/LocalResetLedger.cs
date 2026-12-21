using System.Data;
using Microsoft.Data.SqlClient;

namespace Learner.Storage.Tests;

// LocalDB only. Both database names come from the fixture's private GUID
// generator. No linked server, distributed transaction or Azure credentials.
internal sealed partial class LocalDatabase
{
    internal async Task<LocalDatabase> AttachResetLedgerAsync(bool includeDevices = false)
    {
        if (!created) throw new InvalidOperationException();
        var ledger = await CreateEmptyAsync();
        try
        {
            await ledger.ExecuteAsync("""
                CREATE TABLE dbo.ResetReceipt (
                    LearnerId uniqueidentifier NOT NULL,
                    Generation bigint NOT NULL CHECK (Generation BETWEEN 2 AND 9007199254740991),
                    PRIMARY KEY (LearnerId, Generation)
                );
                GO
                CREATE TRIGGER dbo.ImmutableResetReceipt ON dbo.ResetReceipt
                INSTEAD OF UPDATE, DELETE AS
                BEGIN
                    THROW 51025, 'Reset receipts are append only.', 1;
                END;
                """);

            // The initial copy and trigger installation commit together.
            // Thereafter each receipt shares the source reset transaction.
            // The trigger travels with a backup, so a restored copy may
            // only apply the latest recorded generation, never emit one.
            await ExecuteAsync($"""
                SET XACT_ABORT ON;
                BEGIN TRANSACTION;
                GO
                CREATE TRIGGER dbo.RecordStudyReset ON dbo.LearnerStudyReset
                AFTER INSERT AS
                BEGIN
                    SET NOCOUNT ON;
                    IF DB_NAME() = N'{name}'
                    BEGIN
                        INSERT [{ledger.name}].dbo.ResetReceipt (LearnerId, Generation)
                        SELECT LearnerId, Generation FROM inserted;
                    END
                    ELSE IF EXISTS (
                        SELECT LearnerId, Generation FROM inserted
                        EXCEPT
                        SELECT LearnerId, MAX(Generation) FROM [{ledger.name}].dbo.ResetReceipt
                        GROUP BY LearnerId
                        HAVING COUNT_BIG(*) = MAX(Generation) - 1
                    )
                        THROW 51026, 'Missing or stale reset receipt.', 1;
                END;
                GO
                INSERT [{ledger.name}].dbo.ResetReceipt (LearnerId, Generation)
                SELECT LearnerId, Generation FROM dbo.LearnerStudyReset;
                COMMIT;
                """);
            if (includeDevices) await TrackRetirementsAsync(ledger);
            return ledger;
        }
        catch
        {
            await ledger.DisposeAsync();
            throw;
        }
    }

    // The caller can select the learner, never the target generation.
    // A fresh connection reads the companion database after the restore.
    // The key and minimum of two make the count a check for missing rows.
    internal async Task<long> ReadResetGenerationAsync(Guid owner, CancellationToken ct)
    {
        await using var connection = new SqlConnection(ConnectionString);
        await connection.OpenAsync(ct);
        using var command = connection.CreateCommand();
        command.CommandText = """
            SELECT MAX(Generation) FROM dbo.ResetReceipt WHERE LearnerId = @owner
            HAVING COUNT_BIG(*) = MAX(Generation) - 1;
            """;
        command.Parameters.Add("@owner", SqlDbType.UniqueIdentifier).Value = owner;
        return await command.ExecuteScalarAsync(ct) is long generation
            ? generation : throw new InvalidDataException("Missing or incomplete reset history.");
    }

    internal async Task<long> ReconcileFromLedgerAsync(SqlJournal target, Guid owner, CancellationToken ct) =>
        await target.ReconcileStudyAsync(owner, await ReadResetGenerationAsync(owner, ct), ct);
}
