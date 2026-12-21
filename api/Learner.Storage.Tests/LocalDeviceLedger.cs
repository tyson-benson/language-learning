using System.Data;
using Microsoft.Data.SqlClient;

namespace Learner.Storage.Tests;

internal sealed partial class LocalDatabase
{
    // Only fixture-generated database names enter the SQL. The restore
    // inherits its original companion address, never one chosen by a device.
    private async Task TrackRetirementsAsync(LocalDatabase ledger)
    {
        await ledger.ExecuteAsync("""
            CREATE TABLE dbo.RetirementCount (
                LearnerId uniqueidentifier PRIMARY KEY,
                Total bigint NOT NULL DEFAULT 0
            );
            CREATE TABLE dbo.Retirement (
                LearnerId uniqueidentifier NOT NULL REFERENCES dbo.RetirementCount (LearnerId),
                LanguageTag nvarchar(35) COLLATE Latin1_General_100_BIN2 NOT NULL,
                CourseId nvarchar(64) COLLATE Latin1_General_100_BIN2 NOT NULL,
                DeviceId nvarchar(160) COLLATE Latin1_General_100_BIN2 NOT NULL,
                Generation bigint NOT NULL,
                RetiredAt datetime2(3) NOT NULL,
                PublicKey varbinary(91) NULL,
                PRIMARY KEY (LearnerId, LanguageTag, CourseId, DeviceId)
            );
            GO
            CREATE TRIGGER dbo.ImmutableRetirement ON dbo.Retirement INSTEAD OF UPDATE, DELETE AS
            BEGIN
                THROW 51025, 'Device receipts are append only.', 1;
            END;
            GO
            CREATE TRIGGER dbo.CountRetirements ON dbo.Retirement AFTER INSERT AS
            BEGIN
                SET NOCOUNT ON;
                UPDATE c SET Total = c.Total + i.Added
                FROM dbo.RetirementCount c
                JOIN (SELECT LearnerId, COUNT_BIG(*) Added FROM inserted GROUP BY LearnerId) i
                    ON i.LearnerId = c.LearnerId;
            END;
            """);

        string ReadRetired(string source) => $"""
            SELECT d.LearnerId, d.LanguageTag, d.CourseId, d.DeviceId, d.Generation, d.RetiredAt, k.PublicKey
            FROM {source} d LEFT JOIN dbo.LearnerDeviceKey k ON k.LearnerId = d.LearnerId
                AND k.LanguageTag = d.LanguageTag AND k.CourseId = d.CourseId AND k.DeviceId = d.DeviceId
            WHERE d.RetiredAt IS NOT NULL
            """;

        // Enrol the fixed test cohort before attaching. A missing learner is
        // not evidence of zero retirements. New receipts share the originating
        // transaction, including retirements caused by an account-wide reset.
        await ExecuteAsync($"""
            SET XACT_ABORT ON;
            BEGIN TRANSACTION;
            GO
            CREATE TRIGGER dbo.RecordRetirement ON dbo.LearnerSyncDevice AFTER UPDATE AS
            BEGIN
                SET NOCOUNT ON;
                IF DB_NAME() = N'{name}'
                BEGIN
                    INSERT [{ledger.name}].dbo.Retirement
                    {ReadRetired("inserted")};
                END
                ELSE IF EXISTS (
                    SELECT LearnerId, LanguageTag, CourseId, DeviceId, Generation FROM inserted
                    EXCEPT
                    SELECT LearnerId, LanguageTag, CourseId, DeviceId, Generation FROM [{ledger.name}].dbo.Retirement
                )
                    THROW 51027, 'The copy cannot retire new devices.', 1;
            END;
            GO
            INSERT [{ledger.name}].dbo.RetirementCount (LearnerId) SELECT LearnerId FROM dbo.Learner;
            INSERT [{ledger.name}].dbo.Retirement
            {ReadRetired("dbo.LearnerSyncDevice")};
            GO
            CREATE PROCEDURE dbo.RestoreRetirements @owner uniqueidentifier AS
            BEGIN
                SET NOCOUNT ON;
                SET XACT_ABORT ON;
                BEGIN TRANSACTION;
                IF DB_NAME() = N'{name}' OR NOT EXISTS
                    (SELECT 1 FROM dbo.Learner WITH (XLOCK, HOLDLOCK) WHERE LearnerId = @owner)
                    THROW 51028, 'Expected a known learner in an isolated copy.', 1;
                DECLARE @current bigint = ISNULL((SELECT MAX(Generation) FROM dbo.LearnerStudyReset
                    WHERE LearnerId = @owner), 1);
                IF NOT EXISTS (
                    SELECT COUNT_BIG(*) FROM [{ledger.name}].dbo.ResetReceipt WITH (HOLDLOCK)
                    WHERE LearnerId = @owner
                    HAVING COUNT_BIG(*) = @current - 1 AND ISNULL(MAX(Generation), 1) = @current
                )
                    THROW 51029, 'Reconcile study resets first.', 1;

                SELECT * INTO #retired FROM [{ledger.name}].dbo.Retirement WITH (HOLDLOCK)
                WHERE LearnerId = @owner;
                IF NOT EXISTS (SELECT 1 FROM [{ledger.name}].dbo.RetirementCount WITH (HOLDLOCK)
                    WHERE LearnerId = @owner AND Total = (SELECT COUNT_BIG(*) FROM #retired))
                    OR EXISTS (SELECT 1 FROM #retired WHERE Generation > @current)
                    THROW 51030, 'Incomplete device receipts.', 1;

                -- A receipt cannot change a binding or undo a retirement.
                IF EXISTS (
                    SELECT d.LanguageTag, d.CourseId, d.DeviceId, d.Generation, k.PublicKey
                    FROM dbo.LearnerSyncDevice d LEFT JOIN dbo.LearnerDeviceKey k
                        ON k.LearnerId = d.LearnerId AND k.LanguageTag = d.LanguageTag
                        AND k.CourseId = d.CourseId AND k.DeviceId = d.DeviceId
                    WHERE d.LearnerId = @owner AND (d.RetiredAt IS NOT NULL OR EXISTS (
                        SELECT 1 FROM #retired r WHERE r.LanguageTag = d.LanguageTag
                        AND r.CourseId = d.CourseId AND r.DeviceId = d.DeviceId))
                    EXCEPT SELECT LanguageTag, CourseId, DeviceId, Generation, PublicKey FROM #retired
                )
                    THROW 51031, 'Inconsistent device history.', 1;

                UPDATE d SET RetiredAt = r.RetiredAt FROM dbo.LearnerSyncDevice d
                JOIN #retired r ON r.LearnerId = d.LearnerId AND r.LanguageTag = d.LanguageTag
                    AND r.CourseId = d.CourseId AND r.DeviceId = d.DeviceId
                WHERE d.RetiredAt IS NULL;

                -- Reserve devices registered AND retired after backup. Never
                -- create an active registration, even inside this transaction.
                DELETE r FROM #retired r JOIN dbo.LearnerSyncDevice d ON r.LearnerId = d.LearnerId
                    AND r.LanguageTag = d.LanguageTag AND r.CourseId = d.CourseId AND r.DeviceId = d.DeviceId;
                INSERT dbo.LearnerDevice (LearnerId, DeviceId, RetiredGeneration)
                SELECT @owner, r.DeviceId, CASE WHEN MIN(r.Generation) < @current THEN @current END
                FROM #retired r WHERE NOT EXISTS (SELECT 1 FROM dbo.LearnerDevice d
                    WHERE d.LearnerId = @owner AND d.DeviceId = r.DeviceId)
                GROUP BY r.DeviceId;
                INSERT dbo.LearnerSyncDevice (LearnerId, LanguageTag, CourseId, DeviceId, Generation, RetiredAt)
                SELECT LearnerId, LanguageTag, CourseId, DeviceId, Generation, RetiredAt FROM #retired;
                INSERT dbo.LearnerDeviceKey (LearnerId, LanguageTag, CourseId, DeviceId, PublicKey)
                SELECT LearnerId, LanguageTag, CourseId, DeviceId, PublicKey FROM #retired WHERE PublicKey IS NOT NULL;
                COMMIT;
            END;
            GO
            COMMIT;
            """);
    }

    internal async Task ReconcileRetirementsAsync(Guid owner, CancellationToken ct)
    {
        await using var connection = new SqlConnection(ConnectionString);
        await connection.OpenAsync(ct);
        using var command = new SqlCommand("dbo.RestoreRetirements", connection) { CommandType = CommandType.StoredProcedure };
        command.Parameters.Add("@owner", SqlDbType.UniqueIdentifier).Value = owner;
        await command.ExecuteNonQueryAsync(ct);
    }
}
