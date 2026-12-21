-- Opt in on a disposable 004 database with all journal writers stopped.
-- Existing devices have no proof of ownership. Never assign them a key.
SET XACT_ABORT ON;
BEGIN TRANSACTION;
DECLARE @lock int;
EXEC @lock = sys.sp_getapplock @Resource = 'learner-schema', @LockMode = 'Exclusive',
    @LockOwner = 'Transaction', @LockTimeout = 10000;
IF @lock < 0 THROW 51000, 'Migration lock unavailable.', 1;
IF NOT EXISTS (SELECT 1 FROM dbo.LearnerMigration WHERE VersionNumber = 4 AND RetiredAt IS NULL)
    THROW 51001, 'The reset migration must be active.', 1;
IF EXISTS (SELECT 1 FROM dbo.LearnerMigration WHERE VersionNumber > 5 AND RetiredAt IS NULL)
    THROW 51001, 'A later migration is active.', 1;

IF NOT EXISTS (SELECT 1 FROM dbo.LearnerMigration WHERE VersionNumber = 5)
BEGIN
    CREATE TABLE dbo.LearnerDeviceKey (
        LearnerId uniqueidentifier NOT NULL,
        LanguageTag nvarchar(35) COLLATE Latin1_General_100_BIN2 NOT NULL,
        CourseId nvarchar(64) COLLATE Latin1_General_100_BIN2 NOT NULL,
        DeviceId nvarchar(160) COLLATE Latin1_General_100_BIN2 NOT NULL,
        PublicKey varbinary(91) NOT NULL CHECK (DATALENGTH(PublicKey) = 91),
        PRIMARY KEY (LearnerId, LanguageTag, CourseId, DeviceId),
        FOREIGN KEY (LearnerId, LanguageTag, CourseId, DeviceId)
            REFERENCES dbo.LearnerSyncDevice (LearnerId, LanguageTag, CourseId, DeviceId)
    );
    INSERT dbo.LearnerMigration (VersionNumber, AppliedAt) VALUES (5, SYSUTCDATETIME());
END
ELSE
    UPDATE dbo.LearnerMigration SET AppliedAt = SYSUTCDATETIME(), RetiredAt = NULL
    WHERE VersionNumber = 5 AND RetiredAt IS NOT NULL;
GO

CREATE OR ALTER TRIGGER dbo.ImmutableDeviceKey ON dbo.LearnerDeviceKey
INSTEAD OF UPDATE, DELETE AS
BEGIN
    THROW 51025, 'Retire the device before enrolling a new ID.', 1;
END;
GO
COMMIT;
