-- Activate only on a disposable journal database. Reactivation preserves
-- previously imported summaries and cannot re-enable a retired device.
SET XACT_ABORT ON;
BEGIN TRANSACTION;
DECLARE @lock int;
EXEC @lock = sys.sp_getapplock @Resource = 'learner-schema', @LockMode = 'Exclusive',
    @LockOwner = 'Transaction', @LockTimeout = 10000;
IF @lock < 0 THROW 51000, 'Migration lock unavailable.', 1;
IF NOT EXISTS (SELECT 1 FROM dbo.LearnerMigration WHERE VersionNumber = 2 AND RetiredAt IS NULL)
    THROW 51001, 'The journal migration must be active.', 1;
IF EXISTS (SELECT 1 FROM dbo.LearnerMigration WHERE VersionNumber > 3 AND RetiredAt IS NULL)
    THROW 51001, 'A later migration is active.', 1;

IF NOT EXISTS (SELECT 1 FROM dbo.LearnerMigration WHERE VersionNumber = 3)
BEGIN
    -- Device authorisation is per learner and course. A removed enrolment
    -- must not cascade to devices, receipts or the original guest summary.
    CREATE TABLE dbo.LearnerSyncDevice (
        LearnerId uniqueidentifier NOT NULL,
        LanguageTag nvarchar(35) COLLATE Latin1_General_100_BIN2 NOT NULL,
        CourseId nvarchar(64) COLLATE Latin1_General_100_BIN2 NOT NULL,
        DeviceId nvarchar(160) COLLATE Latin1_General_100_BIN2 NOT NULL,
        Generation bigint NOT NULL CHECK (Generation > 0),
        RetiredAt datetime2(3) NULL,
        PRIMARY KEY (LearnerId, LanguageTag, CourseId, DeviceId),
        FOREIGN KEY (LearnerId, DeviceId) REFERENCES dbo.LearnerDevice (LearnerId, DeviceId)
    );

    -- A guest summary is a starting state, never a synthetic receipt.
    CREATE TABLE dbo.LearnerGuestSeed (
        LearnerId uniqueidentifier NOT NULL,
        LanguageTag nvarchar(35) COLLATE Latin1_General_100_BIN2 NOT NULL,
        CourseId nvarchar(64) COLLATE Latin1_General_100_BIN2 NOT NULL,
        DeviceId nvarchar(160) COLLATE Latin1_General_100_BIN2 NOT NULL,
        SeedJson nvarchar(max) NOT NULL CHECK (ISJSON(SeedJson) = 1),
        PRIMARY KEY (LearnerId, LanguageTag, CourseId),
        FOREIGN KEY (LearnerId, LanguageTag, CourseId, DeviceId)
            REFERENCES dbo.LearnerSyncDevice (LearnerId, LanguageTag, CourseId, DeviceId)
    );
    INSERT dbo.LearnerMigration (VersionNumber, AppliedAt) VALUES (3, SYSUTCDATETIME());
END
ELSE
    UPDATE dbo.LearnerMigration SET AppliedAt = SYSUTCDATETIME(), RetiredAt = NULL
    WHERE VersionNumber = 3 AND RetiredAt IS NOT NULL;
COMMIT;
