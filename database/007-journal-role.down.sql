-- Stop workers first. Revoke only this migration's grants. Preserve the
-- dormant role, its memberships, independent grants and all journal evidence.
SET XACT_ABORT ON;
BEGIN TRANSACTION;
DECLARE @lock int;
EXEC @lock = sys.sp_getapplock @Resource = 'learner-schema', @LockMode = 'Exclusive',
    @LockOwner = 'Transaction', @LockTimeout = 10000;
IF @lock < 0 THROW 51000, 'Migration lock unavailable.', 1;
IF EXISTS (SELECT 1 FROM dbo.LearnerMigration WHERE VersionNumber > 7 AND RetiredAt IS NULL)
    THROW 51001, 'A later migration is active.', 1;

IF EXISTS (SELECT 1 FROM dbo.LearnerMigration WHERE VersionNumber = 7 AND RetiredAt IS NULL)
BEGIN
    REVOKE EXECUTE ON OBJECT::dbo.ResolveLearnerJournal FROM LearnerJournalRuntime;
    REVOKE EXECUTE ON OBJECT::dbo.RetireLearnerDeviceV1 FROM LearnerJournalRuntime;
    REVOKE EXECUTE ON OBJECT::dbo.IssueLearnerDeviceSession FROM LearnerJournalRuntime;
    REVOKE EXECUTE ON OBJECT::dbo.ReadLearnerDeviceSession FROM LearnerJournalRuntime;

    REVOKE SELECT, INSERT ON OBJECT::dbo.LearnerDevice FROM LearnerJournalRuntime;
    REVOKE SELECT, INSERT ON OBJECT::dbo.LearnerSyncDevice FROM LearnerJournalRuntime;
    REVOKE SELECT, INSERT ON OBJECT::dbo.LearnerDeviceKey FROM LearnerJournalRuntime;
    REVOKE SELECT, INSERT ON OBJECT::dbo.LearnerGuestSeed FROM LearnerJournalRuntime;
    REVOKE SELECT, INSERT ON OBJECT::dbo.LearnerEvent FROM LearnerJournalRuntime;
    REVOKE SELECT, INSERT ON OBJECT::dbo.LearnerProjection FROM LearnerJournalRuntime;
    REVOKE UPDATE ON OBJECT::dbo.LearnerProjection (ThroughCursor, ProgressJson) FROM LearnerJournalRuntime;

    UPDATE dbo.LearnerMigration SET RetiredAt = SYSUTCDATETIME() WHERE VersionNumber = 7;
END;
COMMIT;
