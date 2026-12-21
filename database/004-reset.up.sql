-- LocalDB rehearsal only. Stop journal callers before switching writers.
-- Generation 1 is implicit. The old sync migration stays retired so an
-- earlier client cannot open a session that ignores study resets.
SET XACT_ABORT ON;
BEGIN TRANSACTION;
DECLARE @lock int;
EXEC @lock = sys.sp_getapplock @Resource = 'learner-schema', @LockMode = 'Exclusive',
    @LockOwner = 'Transaction', @LockTimeout = 10000;
IF @lock < 0 THROW 51000, 'Migration lock unavailable.', 1;
IF NOT EXISTS (SELECT 1 FROM dbo.LearnerMigration WHERE VersionNumber = 2 AND RetiredAt IS NULL)
    THROW 51001, 'The journal migration must be active.', 1;
IF EXISTS (SELECT 1 FROM dbo.LearnerMigration WHERE VersionNumber > 4 AND RetiredAt IS NULL)
    THROW 51001, 'A later migration is active.', 1;

IF NOT EXISTS (SELECT 1 FROM dbo.LearnerMigration WHERE VersionNumber = 4)
BEGIN
    IF NOT EXISTS (SELECT 1 FROM dbo.LearnerMigration WHERE VersionNumber = 3 AND RetiredAt IS NULL)
        THROW 51001, 'Upgrade from an active sync migration.', 1;

    CREATE TABLE dbo.LearnerStudyReset (
        LearnerId uniqueidentifier NOT NULL REFERENCES dbo.Learner (LearnerId),
        Generation bigint NOT NULL CHECK (Generation BETWEEN 2 AND 9007199254740991),
        ResetAt datetime2(3) NOT NULL DEFAULT SYSUTCDATETIME(),
        PRIMARY KEY (LearnerId, Generation)
    );
    CREATE TABLE dbo.LearnerStudyBoundary (
        LearnerId uniqueidentifier NOT NULL,
        Generation bigint NOT NULL,
        LanguageTag nvarchar(35) COLLATE Latin1_General_100_BIN2 NOT NULL,
        CourseId nvarchar(64) COLLATE Latin1_General_100_BIN2 NOT NULL,
        ThroughCursor bigint NOT NULL,
        PRIMARY KEY (LearnerId, Generation, LanguageTag, CourseId),
        FOREIGN KEY (LearnerId, Generation) REFERENCES dbo.LearnerStudyReset (LearnerId, Generation),
        FOREIGN KEY (LearnerId, LanguageTag, CourseId, ThroughCursor)
            REFERENCES dbo.LearnerEvent (LearnerId, LanguageTag, CourseId, ReceiptCursor)
    );
    ALTER TABLE dbo.LearnerDevice ADD RetiredGeneration bigint NULL;
    INSERT dbo.LearnerMigration (VersionNumber, AppliedAt) VALUES (4, SYSUTCDATETIME());
END
ELSE
    UPDATE dbo.LearnerMigration SET AppliedAt = SYSUTCDATETIME(), RetiredAt = NULL
    WHERE VersionNumber = 4 AND RetiredAt IS NOT NULL;
UPDATE dbo.LearnerMigration SET RetiredAt = SYSUTCDATETIME()
WHERE VersionNumber = 3 AND RetiredAt IS NULL;
GO

CREATE OR ALTER TRIGGER dbo.ImmutableStudyReset ON dbo.LearnerStudyReset
INSTEAD OF UPDATE, DELETE AS
BEGIN
    THROW 51024, 'Study resets are append only.', 1;
END;
GO
CREATE OR ALTER TRIGGER dbo.ImmutableStudyBoundary ON dbo.LearnerStudyBoundary
INSTEAD OF UPDATE, DELETE AS
BEGIN
    THROW 51024, 'Study boundaries are append only.', 1;
END;
GO
COMMIT;
