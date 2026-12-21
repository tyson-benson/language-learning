-- Drain journal users first. Retire access without deleting any evidence,
-- the immutability guard, derived state or registered devices.
SET XACT_ABORT ON;
BEGIN TRANSACTION;
DECLARE @lock int;
EXEC @lock = sys.sp_getapplock @Resource = 'learner-schema', @LockMode = 'Exclusive',
    @LockOwner = 'Transaction', @LockTimeout = 10000;
IF @lock < 0 THROW 51000, 'Migration lock unavailable.', 1;
IF EXISTS (SELECT 1 FROM dbo.LearnerMigration WHERE VersionNumber > 2 AND RetiredAt IS NULL)
    THROW 51001, 'A later migration is active.', 1;
UPDATE dbo.LearnerMigration SET RetiredAt = SYSUTCDATETIME()
WHERE VersionNumber = 2 AND RetiredAt IS NULL;
COMMIT;
