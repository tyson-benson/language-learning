-- Run the batches on one connection. Reapplying a retired migration keeps
-- the original receipts and projections, even if the profile has changed.
SET XACT_ABORT ON;
BEGIN TRANSACTION;
DECLARE @lock int;
EXEC @lock = sys.sp_getapplock @Resource = 'learner-schema', @LockMode = 'Exclusive',
    @LockOwner = 'Transaction', @LockTimeout = 10000;
IF @lock < 0 THROW 51000, 'Migration lock unavailable.', 1;
IF NOT EXISTS (SELECT 1 FROM dbo.LearnerMigration WHERE VersionNumber = 1 AND RetiredAt IS NULL)
    THROW 51001, 'The profile migration must be active.', 1;
IF EXISTS (SELECT 1 FROM dbo.LearnerMigration WHERE VersionNumber > 2 AND RetiredAt IS NULL)
    THROW 51001, 'A later migration is active.', 1;

IF NOT EXISTS (SELECT 1 FROM dbo.LearnerMigration WHERE VersionNumber = 2)
BEGIN
    CREATE TABLE dbo.LearnerDevice (
        LearnerId uniqueidentifier NOT NULL REFERENCES dbo.Learner (LearnerId),
        DeviceId nvarchar(160) COLLATE Latin1_General_100_BIN2 NOT NULL,
        RegisteredAt datetime2(3) NOT NULL DEFAULT SYSUTCDATETIME(),
        PRIMARY KEY (LearnerId, DeviceId)
    );

    -- Enrolments can be replaced or removed without erasing evidence.
    -- The clustered key supports a bounded cursor seek within one course.
    CREATE TABLE dbo.LearnerEvent (
        LearnerId uniqueidentifier NOT NULL,
        LanguageTag nvarchar(35) COLLATE Latin1_General_100_BIN2 NOT NULL,
        CourseId nvarchar(64) COLLATE Latin1_General_100_BIN2 NOT NULL,
        ReceiptCursor bigint NOT NULL CHECK (ReceiptCursor > 0),
        ReceivedAt bigint NOT NULL CHECK (ReceivedAt >= 0),
        EventId nvarchar(160) COLLATE Latin1_General_100_BIN2 NOT NULL,
        DeviceId nvarchar(160) COLLATE Latin1_General_100_BIN2 NOT NULL,
        Revision nvarchar(160) COLLATE Latin1_General_100_BIN2 NOT NULL,
        OccurredAt bigint NOT NULL CHECK (OccurredAt >= 0),
        DeviceSequence bigint NOT NULL CHECK (DeviceSequence > 0),
        EventJson nvarchar(2048) NOT NULL CHECK (ISJSON(EventJson) = 1),
        CONSTRAINT PK_LearnerEvent PRIMARY KEY CLUSTERED (LearnerId, LanguageTag, CourseId, ReceiptCursor),
        CONSTRAINT UQ_LearnerEvent UNIQUE (LearnerId, EventId),
        FOREIGN KEY (LearnerId, DeviceId) REFERENCES dbo.LearnerDevice (LearnerId, DeviceId)
    );

    -- One live view and at most one independent recovery snapshot per course.
    CREATE TABLE dbo.LearnerProjection (
        LearnerId uniqueidentifier NOT NULL,
        LanguageTag nvarchar(35) COLLATE Latin1_General_100_BIN2 NOT NULL,
        CourseId nvarchar(64) COLLATE Latin1_General_100_BIN2 NOT NULL,
        IsSnapshot bit NOT NULL,
        ThroughCursor bigint NOT NULL,
        ProgressJson nvarchar(max) NOT NULL CHECK (ISJSON(ProgressJson) = 1),
        PRIMARY KEY (LearnerId, LanguageTag, CourseId, IsSnapshot),
        FOREIGN KEY (LearnerId, LanguageTag, CourseId, ThroughCursor)
            REFERENCES dbo.LearnerEvent (LearnerId, LanguageTag, CourseId, ReceiptCursor)
    );

    INSERT dbo.LearnerMigration (VersionNumber, AppliedAt) VALUES (2, SYSUTCDATETIME());
END
ELSE
    UPDATE dbo.LearnerMigration SET AppliedAt = SYSUTCDATETIME(), RetiredAt = NULL
    WHERE VersionNumber = 2 AND RetiredAt IS NOT NULL;
GO

CREATE OR ALTER TRIGGER dbo.ImmutableLearnerEvent ON dbo.LearnerEvent
INSTEAD OF UPDATE, DELETE AS
BEGIN
    THROW 51021, 'Journal evidence is append only.', 1;
END;
GO
COMMIT;
