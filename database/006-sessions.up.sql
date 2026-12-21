-- Only for the isolated sync host. Drain workers before a schema change.
SET XACT_ABORT ON;
BEGIN TRANSACTION;
DECLARE @lock int;
EXEC @lock = sys.sp_getapplock @Resource = 'learner-schema', @LockMode = 'Exclusive',
    @LockOwner = 'Transaction', @LockTimeout = 10000;
IF @lock < 0 THROW 51000, 'Migration lock unavailable.', 1;
IF NOT EXISTS (SELECT 1 FROM dbo.LearnerMigration WHERE VersionNumber = 5 AND RetiredAt IS NULL)
    THROW 51001, 'The device key migration must be active.', 1;
IF EXISTS (SELECT 1 FROM dbo.LearnerMigration WHERE VersionNumber > 6 AND RetiredAt IS NULL)
    THROW 51001, 'A later migration is active.', 1;

IF NOT EXISTS (SELECT 1 FROM dbo.LearnerMigration WHERE VersionNumber = 6)
BEGIN
    CREATE TABLE dbo.LearnerDeviceSession (
        TokenHash binary(32) NOT NULL PRIMARY KEY,
        TargetHash binary(32) NOT NULL,
        SourceDatabase sysname NOT NULL,
        LearnerId uniqueidentifier NOT NULL REFERENCES dbo.Learner (LearnerId),
        DeviceId nvarchar(160) COLLATE Latin1_General_100_BIN2 NOT NULL,
        -- A challenge precedes proof, a ticket carries the verified public key.
        PublicKey varbinary(91) NULL CHECK (PublicKey IS NULL OR DATALENGTH(PublicKey) = 91),
        ExpiresAt datetime2(3) NOT NULL
    );
    CREATE INDEX IX_LearnerDeviceSessionExpiry ON dbo.LearnerDeviceSession(ExpiresAt);
    CREATE INDEX IX_LearnerDeviceSessionOwner ON dbo.LearnerDeviceSession(LearnerId, ExpiresAt);
    INSERT dbo.LearnerMigration (VersionNumber, AppliedAt) VALUES (6, SYSUTCDATETIME());
END
ELSE
    UPDATE dbo.LearnerMigration SET AppliedAt = SYSUTCDATETIME(), RetiredAt = NULL
    WHERE VersionNumber = 6 AND RetiredAt IS NOT NULL;
GO

CREATE OR ALTER PROCEDURE dbo.IssueLearnerDeviceSession
    @TokenHash binary(32), @TargetHash binary(32), @Owner uniqueidentifier,
    @Device nvarchar(160), @Key varbinary(91)
AS
BEGIN
    SET NOCOUNT ON;
    SET XACT_ABORT ON;
    BEGIN TRANSACTION;
    IF NOT EXISTS (SELECT 1 FROM dbo.LearnerMigration WITH (HOLDLOCK)
                   WHERE VersionNumber = 6 AND RetiredAt IS NULL)
        THROW 51020, 'Device sessions are inactive.', 1;

    -- Limit outstanding challenges and tickets separately per learner. The
    -- same learner lock serialises issuance, including on different workers.
    IF NOT EXISTS (SELECT 1 FROM dbo.Learner WITH (UPDLOCK, HOLDLOCK) WHERE LearnerId = @Owner)
        THROW 51020, 'Device session unavailable.', 1;
    DECLARE @now datetime2(3) = SYSUTCDATETIME();
    IF (SELECT COUNT(*) FROM dbo.LearnerDeviceSession
        WHERE LearnerId = @Owner AND ExpiresAt > @now AND
        ((PublicKey IS NULL AND @Key IS NULL) OR (PublicKey IS NOT NULL AND @Key IS NOT NULL))) >= 64
        THROW 51020, 'Device session capacity reached.', 1;

    -- Bounded cleanup on issuance avoids a periodic job waking an idle database.
    DELETE TOP (128) FROM dbo.LearnerDeviceSession WHERE ExpiresAt <= @now;
    INSERT dbo.LearnerDeviceSession (TokenHash, TargetHash, SourceDatabase, LearnerId, DeviceId, PublicKey, ExpiresAt)
    VALUES (@TokenHash, @TargetHash, DB_NAME(), @Owner, @Device, @Key,
            DATEADD(second, CASE WHEN @Key IS NULL THEN 60 ELSE 300 END, @now));
    COMMIT;
END;
GO

CREATE OR ALTER PROCEDURE dbo.ReadLearnerDeviceSession
    @TokenHash binary(32), @TargetHash binary(32), @Challenge bit
AS
BEGIN
    SET NOCOUNT ON;
    SET XACT_ABORT ON;
    BEGIN TRANSACTION;
    IF NOT EXISTS (SELECT 1 FROM dbo.LearnerMigration WITH (HOLDLOCK)
                   WHERE VersionNumber = 6 AND RetiredAt IS NULL)
        THROW 51020, 'Device sessions are inactive.', 1;

    DECLARE @found TABLE (LearnerId uniqueidentifier, DeviceId nvarchar(160), PublicKey varbinary(91),
                          TargetHash binary(32), ExpiresAt datetime2(3));
    IF @Challenge = 1
    BEGIN
        -- Consume at most once. Even a rejected proof needs a new challenge.
        DELETE FROM dbo.LearnerDeviceSession
        OUTPUT deleted.LearnerId, deleted.DeviceId, deleted.PublicKey, deleted.TargetHash, deleted.ExpiresAt
            INTO @found
        WHERE TokenHash = @TokenHash AND PublicKey IS NULL AND SourceDatabase = DB_NAME();
    END
    ELSE
        INSERT @found
        SELECT LearnerId, DeviceId, PublicKey, TargetHash, ExpiresAt FROM dbo.LearnerDeviceSession
        WHERE TokenHash = @TokenHash AND PublicKey IS NOT NULL AND SourceDatabase = DB_NAME();
    COMMIT;
    SELECT LearnerId, DeviceId, PublicKey FROM @found
    WHERE TargetHash = @TargetHash AND ExpiresAt > SYSUTCDATETIME();
END;
GO
COMMIT;
