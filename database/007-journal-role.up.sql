-- The isolated worker's role starts empty. Membership is an operator decision.
-- Drain workers and run all batches on one connection, stopping on any error.
SET XACT_ABORT ON;
BEGIN TRANSACTION;
DECLARE @lock int;
EXEC @lock = sys.sp_getapplock @Resource = 'learner-schema', @LockMode = 'Exclusive',
    @LockOwner = 'Transaction', @LockTimeout = 10000;
IF @lock < 0 THROW 51000, 'Migration lock unavailable.', 1;
IF NOT EXISTS (SELECT 1 FROM dbo.LearnerMigration WHERE VersionNumber = 6 AND RetiredAt IS NULL)
    THROW 51001, 'The device session migration must be active.', 1;
IF EXISTS (SELECT 1 FROM dbo.LearnerMigration WHERE VersionNumber > 7 AND RetiredAt IS NULL)
    THROW 51001, 'A later migration is active.', 1;

IF NOT EXISTS (SELECT 1 FROM dbo.LearnerMigration WHERE VersionNumber = 7)
BEGIN
    IF DATABASE_PRINCIPAL_ID(N'LearnerJournalRuntime') IS NOT NULL
       OR OBJECT_ID(N'dbo.ResolveLearnerJournal') IS NOT NULL
       OR OBJECT_ID(N'dbo.RetireLearnerDeviceV1') IS NOT NULL
        THROW 51001, 'Unexpected journal runtime objects.', 1;
    CREATE ROLE LearnerJournalRuntime AUTHORIZATION dbo;
    INSERT dbo.LearnerMigration (VersionNumber, AppliedAt) VALUES (7, SYSUTCDATETIME());
END
ELSE
BEGIN
    IF NOT EXISTS (SELECT 1 FROM sys.database_principals WHERE name = N'LearnerJournalRuntime'
                   AND type = 'R' AND owning_principal_id = DATABASE_PRINCIPAL_ID(N'dbo'))
        THROW 51001, 'Unexpected journal runtime role.', 1;
    UPDATE dbo.LearnerMigration SET AppliedAt = SYSUTCDATETIME(), RetiredAt = NULL
    WHERE VersionNumber = 7 AND RetiredAt IS NOT NULL;
END;
GO

-- Exact identity lookup without giving the host a directory of learners.
-- Keep the learner lock until the caller commits all journal reads and writes.
CREATE OR ALTER PROCEDURE dbo.ResolveLearnerJournal
    @issuer nvarchar(384), @subject nvarchar(255), @language nvarchar(35), @course nvarchar(64)
AS
BEGIN
    SET NOCOUNT ON;
    IF @@TRANCOUNT = 0 THROW 51020, 'Journal transaction required.', 1;
    -- Migration 4 supersedes 3. Hosted requests always require keys and sessions.
    IF (SELECT COUNT(*) FROM dbo.LearnerMigration WITH (HOLDLOCK)
        WHERE VersionNumber IN (1, 2, 4, 5, 6, 7) AND RetiredAt IS NULL) <> 6
        THROW 51020, 'Journal runtime is inactive.', 1;

    DECLARE @id uniqueidentifier;
    SELECT @id = LearnerId FROM dbo.LearnerIdentity WITH (HOLDLOCK)
    WHERE IssuerBytes = CONVERT(varbinary(768), @issuer)
      AND SubjectBytes = CONVERT(varbinary(510), @subject);
    SELECT @id = LearnerId FROM dbo.Learner WITH (UPDLOCK, HOLDLOCK)
    WHERE LearnerId = @id;

    DECLARE @generation bigint = ISNULL((SELECT MAX(Generation)
        FROM dbo.LearnerStudyReset WHERE LearnerId = @id), 1);
    SELECT LearnerId, @generation, ISNULL((SELECT ThroughCursor FROM dbo.LearnerStudyBoundary
        WHERE LearnerId = @id AND LanguageTag = @language AND CourseId = @course
          AND Generation = @generation), CONVERT(bigint, 0))
    FROM dbo.LearnerEnrolment WITH (HOLDLOCK)
    WHERE LearnerId = @id AND LanguageTag = @language AND CourseId = @course;
END;
GO

-- No table UPDATE permission that could clear a retirement or change a key.
CREATE OR ALTER PROCEDURE dbo.RetireLearnerDeviceV1
    @owner uniqueidentifier, @language nvarchar(35), @course nvarchar(64),
    @device nvarchar(160), @generation bigint, @key varbinary(91)
AS
BEGIN
    SET NOCOUNT ON;
    IF @@TRANCOUNT = 0 THROW 51020, 'Journal transaction required.', 1;
    IF NOT EXISTS (SELECT 1 FROM dbo.LearnerMigration WITH (HOLDLOCK)
                   WHERE VersionNumber = 7 AND RetiredAt IS NULL)
        THROW 51020, 'Journal runtime is inactive.', 1;

    UPDATE d SET RetiredAt = SYSUTCDATETIME()
    FROM dbo.LearnerSyncDevice d JOIN dbo.LearnerDeviceKey k
      ON d.LearnerId = k.LearnerId AND d.LanguageTag = k.LanguageTag
     AND d.CourseId = k.CourseId AND d.DeviceId = k.DeviceId
    WHERE d.LearnerId = @owner AND d.LanguageTag = @language AND d.CourseId = @course
      AND d.DeviceId = @device AND d.Generation = @generation AND d.RetiredAt IS NULL
      AND k.PublicKey = @key;
    IF @@ROWCOUNT <> 1 THROW 51022, 'Device unavailable.', 1;
END;
GO

GRANT EXECUTE ON OBJECT::dbo.ResolveLearnerJournal TO LearnerJournalRuntime;
GRANT EXECUTE ON OBJECT::dbo.RetireLearnerDeviceV1 TO LearnerJournalRuntime;
GRANT EXECUTE ON OBJECT::dbo.IssueLearnerDeviceSession TO LearnerJournalRuntime;
GRANT EXECUTE ON OBJECT::dbo.ReadLearnerDeviceSession TO LearnerJournalRuntime;

GRANT SELECT, INSERT ON OBJECT::dbo.LearnerDevice TO LearnerJournalRuntime;
GRANT SELECT, INSERT ON OBJECT::dbo.LearnerSyncDevice TO LearnerJournalRuntime;
GRANT SELECT, INSERT ON OBJECT::dbo.LearnerDeviceKey TO LearnerJournalRuntime;
GRANT SELECT, INSERT ON OBJECT::dbo.LearnerGuestSeed TO LearnerJournalRuntime;
GRANT SELECT, INSERT ON OBJECT::dbo.LearnerEvent TO LearnerJournalRuntime;
GRANT SELECT, INSERT ON OBJECT::dbo.LearnerProjection TO LearnerJournalRuntime;
GRANT UPDATE ON OBJECT::dbo.LearnerProjection (ThroughCursor, ProgressJson) TO LearnerJournalRuntime;
COMMIT;
