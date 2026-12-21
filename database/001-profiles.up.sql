-- Use one connection, stop at the first failed batch and close on failure.
-- Migration 1 retains all profile data when its procedures are retired.
SET XACT_ABORT ON;
BEGIN TRANSACTION;
DECLARE @lock int;
EXEC @lock = sys.sp_getapplock @Resource = 'learner-schema', @LockMode = 'Exclusive',
    @LockOwner = 'Transaction', @LockTimeout = 10000;
IF @lock < 0 THROW 51000, 'Migration lock unavailable.', 1;

IF OBJECT_ID(N'dbo.LearnerMigration', N'U') IS NULL
    CREATE TABLE dbo.LearnerMigration (
        VersionNumber int NOT NULL PRIMARY KEY,
        AppliedAt datetime2(3) NOT NULL,
        RetiredAt datetime2(3) NULL
    );

IF EXISTS (SELECT 1 FROM dbo.LearnerMigration WHERE VersionNumber > 1 AND RetiredAt IS NULL)
    THROW 51001, 'A later migration is active.', 1;

IF NOT EXISTS (SELECT 1 FROM dbo.LearnerMigration WHERE VersionNumber = 1)
BEGIN
    CREATE TABLE dbo.Learner (
        LearnerId uniqueidentifier NOT NULL PRIMARY KEY,
        ProfileTag uniqueidentifier NOT NULL DEFAULT NEWID()
    );

    -- Exact UTF-16 bytes preserve ordinal identity, including case and
    -- trailing spaces. The pair fits a 1,700-byte nonclustered index.
    CREATE TABLE dbo.LearnerIdentity (
        IssuerBytes varbinary(768) NOT NULL,
        SubjectBytes varbinary(510) NOT NULL,
        LearnerId uniqueidentifier NOT NULL REFERENCES dbo.Learner (LearnerId),
        PRIMARY KEY NONCLUSTERED (IssuerBytes, SubjectBytes)
    );
    CREATE INDEX IX_LearnerIdentity_Learner ON dbo.LearnerIdentity (LearnerId);

    -- No profile row means a new identity with an empty profile and its own tag.
    CREATE TABLE dbo.LearnerProfile (
        LearnerId uniqueidentifier NOT NULL PRIMARY KEY REFERENCES dbo.Learner (LearnerId),
        DisplayName nvarchar(60) NOT NULL,
        TimeZoneId nvarchar(100) NOT NULL,
        DailyMinutes smallint NOT NULL CHECK (DailyMinutes BETWEEN 1 AND 1440)
    );

    CREATE TABLE dbo.LearnerLanguage (
        LearnerId uniqueidentifier NOT NULL REFERENCES dbo.LearnerProfile (LearnerId),
        LanguageTag nvarchar(35) COLLATE Latin1_General_100_CI_AS NOT NULL,
        Position tinyint NOT NULL CHECK (Position < 32),
        ReadingAid varchar(6) NOT NULL CHECK (ReadingAid IN ('none','kana','romaji')),
        SpeechSpeed varchar(7) NOT NULL CHECK (SpeechSpeed IN ('natural','slow')),
        Proficiency varchar(12) NOT NULL CHECK (Proficiency IN ('beginner','intermediate','advanced')),
        DailyMinutes smallint NOT NULL CHECK (DailyMinutes BETWEEN 1 AND 1440),
        PRIMARY KEY (LearnerId, LanguageTag),
        UNIQUE (LearnerId, Position)
    );

    CREATE TABLE dbo.LearnerEnrolment (
        LearnerId uniqueidentifier NOT NULL,
        CourseId nvarchar(64) COLLATE Latin1_General_100_BIN2 NOT NULL,
        LanguageTag nvarchar(35) COLLATE Latin1_General_100_CI_AS NOT NULL,
        Position tinyint NOT NULL CHECK (Position < 128),
        ResumeSession nvarchar(128) COLLATE Latin1_General_100_BIN2 NULL,
        PRIMARY KEY (LearnerId, CourseId),
        UNIQUE (LearnerId, Position),
        FOREIGN KEY (LearnerId, LanguageTag) REFERENCES dbo.LearnerLanguage (LearnerId, LanguageTag)
    );
    INSERT dbo.LearnerMigration (VersionNumber, AppliedAt) VALUES (1, SYSUTCDATETIME());
END
ELSE
    UPDATE dbo.LearnerMigration SET AppliedAt = SYSUTCDATETIME(), RetiredAt = NULL
    WHERE VersionNumber = 1 AND RetiredAt IS NOT NULL;
GO

-- Trusted API boundary only. Supply the verified issuer and subject, never
-- a learner ID. For PUT serialize the already-validated Profile v1 record.
CREATE OR ALTER PROCEDURE dbo.LearnerProfileV1
    @Issuer nvarchar(max),
    @Subject nvarchar(max),
    @ExpectedTag nvarchar(max) = NULL,
    @Profile nvarchar(max) = NULL
AS
BEGIN
    SET NOCOUNT ON;
    SET XACT_ABORT ON;
    IF @Issuer IS NULL OR DATALENGTH(@Issuer) NOT BETWEEN 2 AND 768 OR
       @Subject IS NULL OR DATALENGTH(@Subject) NOT BETWEEN 2 AND 510
        THROW 51002, 'Invalid identity.', 1;
    IF (@ExpectedTag IS NULL AND @Profile IS NOT NULL) OR
       (@ExpectedTag IS NOT NULL AND @Profile IS NULL)
        THROW 51003, 'A replacement requires both profile and tag.', 1;

    DECLARE @learner uniqueidentifier, @tag uniqueidentifier, @body nvarchar(max);
    BEGIN TRANSACTION;
    -- An update range lock serializes simultaneous first visits for one identity.
    SELECT @learner = LearnerId FROM dbo.LearnerIdentity WITH (UPDLOCK, HOLDLOCK)
    WHERE IssuerBytes = CONVERT(varbinary(768), @Issuer)
      AND SubjectBytes = CONVERT(varbinary(510), @Subject);

    IF @learner IS NULL
    BEGIN
        IF @Profile IS NOT NULL THROW 51004, 'Profile changed.', 1;
        SET @learner = NEWID();
        INSERT dbo.Learner (LearnerId) VALUES (@learner);
        INSERT dbo.LearnerIdentity (IssuerBytes, SubjectBytes, LearnerId)
        VALUES (CONVERT(varbinary(768), @Issuer), CONVERT(varbinary(510), @Subject), @learner);
    END;

    IF @Profile IS NOT NULL
    BEGIN
        UPDATE dbo.Learner SET ProfileTag = NEWID()
        WHERE LearnerId = @learner AND DATALENGTH(@ExpectedTag) = 68
          AND @ExpectedTag COLLATE Latin1_General_100_BIN2 =
              '"' + LOWER(REPLACE(CONVERT(char(36), ProfileTag), '-', '')) + '"';
        IF @@ROWCOUNT <> 1 THROW 51004, 'Profile changed.', 1;

        IF ISNULL(JSON_VALUE(@Profile, '$.version'), '') <> '1' OR
           ISNULL(LEFT(JSON_QUERY(@Profile, '$.languages'), 1), '') <> '[' OR
           ISNULL(LEFT(JSON_QUERY(@Profile, '$.enrolments'), 1), '') <> '['
            THROW 51005, 'Invalid profile document.', 1;

        DELETE dbo.LearnerEnrolment WHERE LearnerId = @learner;
        DELETE dbo.LearnerLanguage WHERE LearnerId = @learner;
        DELETE dbo.LearnerProfile WHERE LearnerId = @learner;
        INSERT dbo.LearnerProfile (LearnerId, DisplayName, TimeZoneId, DailyMinutes)
        VALUES (@learner, JSON_VALUE(@Profile, '$.displayName'), JSON_VALUE(@Profile, '$.timeZone'),
                JSON_VALUE(@Profile, '$.dailyMinutes'));
        INSERT dbo.LearnerLanguage
            (LearnerId, LanguageTag, Position, ReadingAid, SpeechSpeed, Proficiency, DailyMinutes)
        SELECT @learner, JSON_VALUE([value], '$.language'), [key], JSON_VALUE([value], '$.readingAid'),
               JSON_VALUE([value], '$.speechSpeed'), JSON_VALUE([value], '$.level'),
               JSON_VALUE([value], '$.dailyMinutes')
        FROM OPENJSON(@Profile, '$.languages');
        INSERT dbo.LearnerEnrolment (LearnerId, LanguageTag, Position, CourseId, ResumeSession)
        SELECT @learner, JSON_VALUE([value], '$.language'), [key], JSON_VALUE([value], '$.course'),
               JSON_VALUE([value], '$.resume')
        FROM OPENJSON(@Profile, '$.enrolments');
    END;

    -- Hold the profile revision stable across child reads. Return the snapshot
    -- only after the whole transaction commits, including on first GET.
    SELECT @tag = ProfileTag FROM dbo.Learner WITH (HOLDLOCK) WHERE LearnerId = @learner;
    SELECT @body = (
        SELECT 1 AS [version], p.DisplayName AS [displayName],
               p.TimeZoneId AS [timeZone], p.DailyMinutes AS [dailyMinutes],
               JSON_QUERY(ISNULL((SELECT LanguageTag AS [language], ReadingAid AS [readingAid],
                           SpeechSpeed AS [speechSpeed], Proficiency AS [level], DailyMinutes AS [dailyMinutes]
                    FROM dbo.LearnerLanguage WHERE LearnerId = @learner
                    ORDER BY Position FOR JSON PATH), N'[]')) AS [languages],
               JSON_QUERY(ISNULL((SELECT LanguageTag AS [language], CourseId AS [course], ResumeSession AS [resume]
                    FROM dbo.LearnerEnrolment WHERE LearnerId = @learner
                    ORDER BY Position FOR JSON PATH, INCLUDE_NULL_VALUES), N'[]')) AS [enrolments]
        FOR JSON PATH, WITHOUT_ARRAY_WRAPPER
    ) FROM dbo.LearnerProfile AS p WHERE p.LearnerId = @learner;
    COMMIT;
    SELECT @learner AS LearnerId,
           '"' + LOWER(REPLACE(CONVERT(char(36), @tag), '-', '')) + '"' AS ETag,
           @body AS ProfileJson;
END;
GO
COMMIT;
