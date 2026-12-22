// Generates one Azure SQL query for the profile-only staging DB. No connection
// strings or credentials are accepted. An ordinary run rolls everything back.
import {createHash} from 'node:crypto'
import {readFileSync} from 'node:fs'

const migrations = [
  ['002-journal', 'd879d428afac5f62e9cf55cc14d4694ea96556c85e61555ed3bfd76132d578e0'],
  ['003-sync', '549cb1175df9a9f5d51205f65db48e95658b4c507e82e80527e5d46fa43a06a3'],
  ['004-reset', '19678357637e9b04dca68576c4db6b557c5195c74aee574b6abbcc779dd2337c'],
  ['005-devices', '983d133b77b9d07ad570186f470b2c214dad9f7a434e8c983bcf5582dec37320'],
  ['006-sessions', '97716848be5892c88c19b4a1c1d407213862b488686f7945ed230786f6b6d3f1'],
  ['007-journal-role', 'b08d84b0b240582c60cb2dfe485d922b26433f447fe3bb7cb01ab41c71bcb990']
]

// Preserve the batch boundaries required by CREATE PROCEDURE and TRIGGER.
// The outer transaction owns all DDL. Leave procedure-internal transactions intact.
function batches([name, pin]) {
  const file = new URL(name + '.up.sql', import.meta.url)
  const sql = readFileSync(file, 'utf8').replaceAll('\r\n','\n')
  if (createHash('sha256').update(sql).digest('hex') !== pin)
    throw Error('Review migration before packaging ' + name)
  return sql.replace(/^BEGIN TRANSACTION;$/m, '').replace(/\nCOMMIT;\s*$/, '')
    .split(/^GO$/m).map(s => s.trim()).filter(Boolean)
    .map(s => "EXEC sys.sp_executesql N'" + s.replaceAll("'", "''") + "';").join('\n')
}

export function stagingJournal(worker, mode = '--preview') {
  if (typeof worker !== 'string' || !/^[a-zA-Z0-9_-]{1,128}$/.test(worker) ||
      !['--preview', '--apply'].includes(mode))
    throw Error('Usage: node database/staging-journal.mjs <existing-worker-name> [--preview|--apply]')
  const apply = mode === '--apply'
  return `-- Staging journal ${apply ? 'APPLY' : 'PREVIEW (roll back)'}. Keep hosted sync off while running this batch.
SET NOCOUNT ON;
SET XACT_ABORT ON;
IF @@TRANCOUNT <> 0 THROW 51030, 'Use a fresh connection.', 1;
IF NOT (ISNULL(CONVERT(int, SERVERPROPERTY('EngineEdition')), 0) = 5
        AND DB_NAME() = N'learner-stage'
        AND ISNULL(LOWER(CONVERT(nvarchar(256), SERVERPROPERTY('ServerName'))), N'')
            IN (N'sql-learn-stage-3mlwzpgyj3hei', N'sql-learn-stage-3mlwzpgyj3hei.database.windows.net'))
    THROW 51030, 'Expected the Aobane staging database.', 1;
BEGIN TRY
    BEGIN TRANSACTION;
    DECLARE @lock int;
    EXEC @lock = sys.sp_getapplock @Resource = 'learner-schema', @LockMode = 'Exclusive',
        @LockOwner = 'Transaction', @LockTimeout = 10000;
    IF @lock < 0 THROW 51000, 'Migration lock unavailable.', 1;
    IF (SELECT COUNT(*) FROM dbo.LearnerMigration) <> 1 OR NOT EXISTS
        (SELECT 1 FROM dbo.LearnerMigration WHERE VersionNumber = 1 AND RetiredAt IS NULL)
        THROW 51031, 'Expected profile migration 001 only. Inspect current state.', 1;

    DECLARE @worker int = (SELECT principal_id FROM sys.database_principals
        WHERE name COLLATE Latin1_General_100_BIN2 = N'${worker}' AND type = 'E');
    DECLARE @proc int = OBJECT_ID(N'dbo.LearnerProfileV1', N'P');
    IF @worker IS NULL OR @proc IS NULL OR NOT EXISTS
        (SELECT 1 FROM sys.database_permissions WHERE grantee_principal_id = @worker
         AND class = 1 AND major_id = @proc AND permission_name = 'EXECUTE' AND state = 'G')
        OR EXISTS (SELECT 1 FROM sys.database_role_members WHERE member_principal_id = @worker)
        OR EXISTS (SELECT 1 FROM sys.database_permissions WHERE grantee_principal_id = @worker
                   AND NOT (state = 'G' AND ((class = 0 AND permission_name = 'CONNECT')
                     OR (class = 1 AND major_id = @proc AND permission_name = 'EXECUTE'))))
        THROW 51032, 'Expected the existing profile-only worker.', 1;

${migrations.map(batches).join('\n\n')}

    IF @@TRANCOUNT <> 1 OR (SELECT COUNT(*) FROM dbo.LearnerMigration
        WHERE VersionNumber IN (1,2,4,5,6,7) AND RetiredAt IS NULL) <> 6 OR NOT EXISTS
        (SELECT 1 FROM dbo.LearnerMigration WHERE VersionNumber = 3 AND RetiredAt IS NOT NULL)
        THROW 51033, 'Unexpected migration result.', 1;
    EXEC sys.sp_executesql N'ALTER ROLE LearnerJournalRuntime ADD MEMBER [${worker}];';
    IF NOT EXISTS (SELECT 1 FROM sys.database_role_members
        WHERE role_principal_id = DATABASE_PRINCIPAL_ID(N'LearnerJournalRuntime') AND member_principal_id = @worker)
        OR NOT EXISTS (SELECT 1 FROM sys.database_permissions WHERE grantee_principal_id = @worker
              AND class = 1 AND major_id = @proc AND permission_name = 'EXECUTE' AND state = 'G')
        THROW 51034, 'Worker permission check failed.', 1;
    ${apply ? 'COMMIT' : 'ROLLBACK'} TRANSACTION;
    SELECT N'${apply ? 'Applied' : 'Preview rolled back'}' AS Result, DB_NAME() AS DatabaseName,
        (SELECT COUNT(*) FROM dbo.LearnerMigration WHERE RetiredAt IS NULL) AS ActiveMigrations;
END TRY
BEGIN CATCH
    IF XACT_STATE() <> 0 ROLLBACK TRANSACTION;
    THROW;
END CATCH;
`
}

if (import.meta.main) {
  if (process.argv.length > 4) throw Error('Unexpected arguments')
  process.stdout.write(stagingJournal(...process.argv.slice(2)))
}
