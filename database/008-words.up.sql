-- Additive, online upgrade. Run all batches in one connection.
SET XACT_ABORT ON;
BEGIN TRANSACTION;
DECLARE @lock int;
EXEC @lock = sys.sp_getapplock @Resource = 'learner-schema', @LockMode = 'Exclusive',
    @LockOwner = 'Transaction', @LockTimeout = 10000;
IF @lock < 0 THROW 51000, 'Migration lock unavailable.', 1;
IF NOT EXISTS (SELECT 1 FROM dbo.LearnerMigration WHERE VersionNumber = 7 AND RetiredAt IS NULL)
    OR EXISTS (SELECT 1 FROM dbo.LearnerMigration WHERE VersionNumber > 8 AND RetiredAt IS NULL)
    THROW 51001, 'Expected the active journal worker.', 1;
IF NOT EXISTS (SELECT 1 FROM dbo.LearnerMigration WHERE VersionNumber = 8)
BEGIN
    IF OBJECT_ID(N'dbo.LearnerWord') IS NOT NULL OR OBJECT_ID(N'dbo.ExchangeLearnerWords') IS NOT NULL
        THROW 51001, 'Unexpected dictionary objects.', 1;
    CREATE TABLE dbo.LearnerWord (
        LearnerId uniqueidentifier NOT NULL REFERENCES dbo.Learner (LearnerId),
        LanguageTag nvarchar(35) COLLATE Latin1_General_100_BIN2 NOT NULL,
        Generation bigint NOT NULL,
        WordKey nvarchar(1024) COLLATE Latin1_General_100_BIN2 NOT NULL,
        KeyHash binary(32) NOT NULL,
        ValueJson nvarchar(max) NOT NULL CHECK (ISJSON(ValueJson) = 1 AND DATALENGTH(ValueJson) <= 16384),
        Revision bigint NOT NULL CHECK (Revision > 0),
        CONSTRAINT PK_LearnerWord PRIMARY KEY (LearnerId, LanguageTag, Generation, Revision),
        CONSTRAINT UQ_LearnerWord UNIQUE (LearnerId, LanguageTag, Generation, KeyHash)
    );
    INSERT dbo.LearnerMigration (VersionNumber, AppliedAt) VALUES (8, SYSUTCDATETIME());
END
ELSE
    UPDATE dbo.LearnerMigration SET AppliedAt = SYSUTCDATETIME(), RetiredAt = NULL
    WHERE VersionNumber = 8 AND RetiredAt IS NOT NULL;
GO

-- The caller already holds the learner update lock. All of this learner's
-- courses in one language share a cursor. Only the latest edit is retained.
CREATE OR ALTER PROCEDURE dbo.ExchangeLearnerWords
    @owner uniqueidentifier, @language nvarchar(35), @course nvarchar(64),
    @device nvarchar(160), @generation bigint, @key varbinary(91),
    @after bigint, @changes nvarchar(max)
AS
BEGIN
    SET NOCOUNT ON;
    IF @@TRANCOUNT = 0 OR NOT EXISTS (SELECT 1 FROM dbo.LearnerMigration WITH (HOLDLOCK)
        WHERE VersionNumber = 8 AND RetiredAt IS NULL)
        THROW 51020, 'Word exchange unavailable.', 1;
    IF NOT EXISTS (SELECT 1 FROM dbo.LearnerSyncDevice d JOIN dbo.LearnerDeviceKey k
        ON d.LearnerId = k.LearnerId AND d.LanguageTag = k.LanguageTag
        AND d.CourseId = k.CourseId AND d.DeviceId = k.DeviceId
        WHERE d.LearnerId = @owner AND d.LanguageTag = @language AND d.CourseId = @course
        AND d.DeviceId = @device AND d.Generation = @generation AND d.RetiredAt IS NULL AND k.PublicKey = @key)
        THROW 51022, 'Device unavailable.', 1;

    DECLARE @last bigint = ISNULL((SELECT MAX(Revision) FROM dbo.LearnerWord
        WHERE LearnerId = @owner AND LanguageTag = @language AND Generation = @generation), 0);
    IF @after > @last THROW 51040, 'Word cursor is stale.', 1;
    DECLARE @edits TABLE (Id int IDENTITY PRIMARY KEY, WordKey nvarchar(1024), ValueJson nvarchar(max), BaseRevision bigint);
    INSERT @edits (WordKey, ValueJson, BaseRevision)
        SELECT WordKey, ValueJson, BaseRevision FROM OPENJSON(@changes)
        WITH (WordKey nvarchar(1024) '$.Key', ValueJson nvarchar(max) '$.Value', BaseRevision bigint '$.Base');
    DECLARE @n int = @@ROWCOUNT, @i int = 1;
    DECLARE @conflicts TABLE (WordKey nvarchar(1024), ValueJson nvarchar(max), Revision bigint);
    WHILE @i <= @n
    BEGIN
        DECLARE @name nvarchar(1024), @value nvarchar(max), @base bigint;
        SELECT @name = WordKey, @value = ValueJson, @base = BaseRevision FROM @edits WHERE Id = @i;
        DECLARE @current bigint = 0, @old nvarchar(max) = NULL;
        SELECT @current = Revision, @old = ValueJson FROM dbo.LearnerWord
        WHERE LearnerId = @owner AND LanguageTag = @language AND Generation = @generation
            AND KeyHash = HASHBYTES('SHA2_256', @name) AND WordKey = @name;
        IF @current = 0 AND @base <> 0 THROW 51040, 'Word revision is stale.', 1;
        IF @old IS NULL OR CONVERT(varbinary(max), @old) <> CONVERT(varbinary(max), @value)
        BEGIN
            IF @base <> @current
                INSERT @conflicts VALUES (@name, @old, @current);
            ELSE
            BEGIN
                SET @last += 1;
                IF @current = 0
                    INSERT dbo.LearnerWord (LearnerId, LanguageTag, Generation, WordKey, KeyHash, ValueJson, Revision)
                    VALUES (@owner, @language, @generation, @name, HASHBYTES('SHA2_256', @name), @value, @last);
                ELSE
                    UPDATE dbo.LearnerWord SET ValueJson = @value, Revision = @last
                    WHERE LearnerId = @owner AND LanguageTag = @language AND Generation = @generation
                        AND Revision = @current;
            END;
        END;
        SET @i += 1;
    END;
    SELECT WordKey, ValueJson, Revision FROM @conflicts;
    SELECT TOP (17) WordKey, ValueJson, Revision FROM dbo.LearnerWord
    WHERE LearnerId = @owner AND LanguageTag = @language AND Generation = @generation
        AND Revision > @after ORDER BY Revision;
END;
GO
GRANT EXECUTE ON OBJECT::dbo.ExchangeLearnerWords TO LearnerJournalRuntime;
COMMIT;
