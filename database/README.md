# Durable learner profiles and progress

These migrations for [#1291](https://github.com/tyson-benson/language-learning/issues/1291)
run on temporary SQL Server LocalDB databases in [CI](../.github/workflows/learner-database.yml).
[Staging](../docs/learner-storage.md#deployment-decision) uses migration 001 for
authenticated profiles. The [journal Function](../docs/learner-api.md#study-history) defaults to disabled.

## Run the rehearsal

Use Windows PowerShell from the repository root with SQL Server LocalDB,
Node 24 and the .NET 10 SDK. Stop at the first failure.

```powershell
.\database\check-profiles.ps1
$env:LEARNER_REPLAY_FIXTURE = Join-Path $env:TEMP ("replay-" + [guid]::NewGuid() + ".json")
node database/compare-replay.mjs $env:LEARNER_REPLAY_FIXTURE
if ($LASTEXITCODE -ne 0) { throw "Failed to generate replay fixture" }
dotnet test api/Learner.Storage.Tests -c Release --logger "console;verbosity=detailed"
```

The script checks the engine before creating a new database with a random
name. It accepts no connection string. It uses synthetic learners, opens fresh
connections, tests two racing first visits and replacements, and checks that
an invalid language reference rolls the entire edit back. It applies the
migration twice, retires it and reapplies it. It drops only its own test
database on exit.

The .NET tests create separate disposable databases on the same local
instance. A generated reference compares .NET and SQL replay with the
studio's [shared projection](../platform/sync/projection.ts) and
[review scheduler](../web/shared/platform.js). On other operating systems the LocalDB tests are skipped.
The comparison is skipped if the fixture variable is missing.

## Enable the staging journal

The Azure SQL portal editor accepts one batch. The [staging generator](staging-journal.mjs)
checks the six migration files against reviewed hashes and preserves the SQL
batch boundaries inside one transaction. It opens no database connection.
Keep journal clients and the journal Function switch off until the worker,
course catalogue and delegated permission are ready.

1. Verify the target is the staging server and database. Confirm the Function's
   existing external database user has only the profile procedure grant and
   optional database CONNECT. Use its exact name for `WORKER` below.
2. Run `node database/staging-journal.mjs WORKER`. Review and execute the
   resulting SQL on a fresh connection. Expect **Preview rolled back** and
   one active migration. This preview executes and rolls back both the DDL
   and the proposed role membership.
3. Run `node database/staging-journal.mjs WORKER --apply` and execute that
   batch once. Expect **Applied** and six active migrations (001, 002, 004–007).
   Migration 004 retires 003. The sole new role membership is
   `LearnerJournalRuntime` for the existing worker. No profile is copied,
   reset or enrolled by this step.
4. If the connection drops, check `dbo.LearnerMigration` and the role
   membership before taking any further action. The batch refuses partial
   upgrades and repeats. To stop uploads, disable the journal switch. Keep
   the profile grant and existing study data intact.

The Windows rehearsal rejects non-staging targets, then runs preview, apply
and repeat checks with a loginless worker on a disposable LocalDB database.

## Profile contract

Only a trusted API should execute `dbo.LearnerProfileV1`. Take the exact
issuer and subject from the [verified principal](../api/Learner.Api/Authentication.cs).
The procedure rejects an issuer longer than 384 UTF-16 code units or a
subject longer than 255 before conversion. Both values are private identity
data. Keep them out of logs. Never accept a learner ID as an ownership claim.

- A read takes the issuer and subject. The result contains the stable learner
  ID, a quoted revision tag and a nullable v1 profile. Concurrent first reads
  for a single identity share one allocation.
- A replacement also requires the current tag and the JSON serialization of a
  validated [Profile](../api/Learner.Api/Profile.cs). Validate incoming fields
  and time zones in the API before this call. SQL error 51004 means the client
  must reload the profile before submitting another edit. Do not retry with
  another tag automatically.
- A successful edit rotates the revision and replaces the preferences and
  enrolments together. Enrolments reference a language owned by that learner.
  Their order, course positions and explicit nulls survive a round trip.
  A saved profile always includes both `languages` and `enrolments` arrays.
  An empty child query can yield SQL NULL. Return `[]` to avoid dropping a
  required property after a successful commit.

## Profile migration and recovery

Run the [up script](001-profiles.up.sql) in order on one connection, splitting
only at the GO lines. Stop on any error and dispose of that connection.
The [down script](001-profiles.down.sql) retires the stored procedure and
retains all identities, revisions and settings. Reapplying the up script
restores access. Coordinate any future rollout with the caller so that the
API reports temporary unavailability while the procedure is retired. Never
fall back to a fresh identity when durable storage fails.

## Journal contract

Apply [002-journal.up.sql](002-journal.up.sql) after migration 001 with the
same connection and batch rules. Create a [SqlJournal](../api/Learner.Storage/SqlJournal.cs)
for the verified issuer and subject and the selected language and course.
Every operation checks the active migration, exact identity and current
enrolment. Language keys are case insensitive as in the profile. Course,
device and event IDs are case sensitive. Removing an enrolment suspends
access and retains the history.

1. Register the device for this learner. A device ID alone grants no access.
2. Parse [v1 events](../docs/learning-events.md) without the browser's
   `learnerId` field. Reject unknown fields, private content and invalid
   types. Validate the catalogue and resolve device conflicts in the caller
   before appending.
3. Append 1–256 events from one registered device in one course. A learner
   lock serializes writers. Each new event, its receipt and the live
   progress commit together. The database blocks updates and deletes of
   event rows. An identical retry returns the original receipt, even after
   an uncertain commit. Different evidence under the same learner and event
   ID rejects the whole batch, including across courses.
4. Pull up to 256 events after the previous course cursor, starting at zero.
   Persist the returned cursor only with the consumed page. One extra row
   tells the caller whether more events are available. Late evidence gets
   a fresh receipt. Replay uses study time, ordinal device ID, numeric
   sequence and ordinal event ID to order bookmarks and reviews.
5. Read progress from the live course record. It includes completions,
   distinct saved senses, active time, audio and practice positions, review
   totals and the shared schedule per session and card. Every distinct
   grade contributes in study order, starting at stage zero. SQL has no
   imported summary baseline. Pulls preserve the device's original stage
   and due time. A completion keeps its ordering information so an earlier
   practice turn cannot reopen the session.

## Journal recovery

At the first batch boundary after at least 1,024 new receipts, the same
transaction refreshes a separate snapshot. Both records carry their learner,
language, course and cursor. A missing or stale live record with existing
history blocks new writes until it is rebuilt.

- Before using an existing v1 course projection, run
  `RebuildAsync(fromStart: true)` for that learner and course. The old
  projection retained just the last review per card. Reading it or writing
  new events against it fails closed. A full replay replaces both projection
  records and leaves all v1 events and receipts untouched.
- Version 2 stores each card's grades and ordering keys. This lets an
  earlier grade change later intervals across a snapshot boundary. Both
  projection records grow with the number of grades.
- Use `RebuildAsync()` to replay events after the snapshot, or all events if
  there is no snapshot. A failed rebuild leaves the prior live state intact.
- If a snapshot is invalid or suspect, use `RebuildAsync(fromStart: true)`
  to replace both records from the immutable evidence. Never infer a new
  learner or empty course from a database failure.
- To roll back, drain callers, retire 005 first if active, then 004 or 003 if active, then run [002-journal.down.sql](002-journal.down.sql)
  before retiring 001. It marks the journal inactive, retains receipts and
  keeps the immutability trigger. Reapply 001 and 002, then the most
  recent device migration used on that database. Verify receipts and
  progress before reopening access.

See the [storage rehearsal](../docs/learner-storage.md) for query measurements
and the checks still required before production writes.

## 003 · Local device sync

Apply [003-sync.up.sql](003-sync.up.sql) to a disposable 002 database.
Use the same connection for each script. A registered device is scoped to a
learner, language and course. Only generation 1 is supported. Self-retirement
leaves a permanent record and preserves all accepted events. A replacement
device needs a different ID. Its first pull returns the frozen guest summary
and up to 64 events. Subsequent pages include the summary even when there
are no new events.

- Use `RegisterSyncDeviceAsync`, `PushAsync`, `ReadSyncAsync`,
  `SyncProgressAsync` and `RetireSyncDeviceAsync` for the sync path. Once
  003 has been applied the earlier device and append methods reject writes,
  including during rollback. Direct journal reads and rebuilds are for
  storage maintenance. Only the sync view includes the baseline.
- The first distinct batch or summary requires the current cursor.
  Identical retries return the original receipts. A summary has no cursor
  of its own. A conflicting summary or reused ID rejects the transaction.
  Requests are limited to 512 KiB, including any baseline. A larger import
  must remain local until a bounded import protocol exists.
- To disable sync, stop the local host and run
  [003-sync.down.sql](003-sync.down.sql). Reapply 003 to resume. Never
  roll back to a writer that ignores retired devices. To test the legacy
  002 writer use a separate disposable database.

See the [browser and SQL checks](../docs/device-sync.md#recover-through-the-local-sql-api).

## 004 · Account-wide study reset

Stop the test host. Apply [004-reset.up.sql](004-reset.up.sql) to a
disposable database with 003 active. This supersedes 003 and retains its
tables. Only migration 001 runs on Azure staging.

[ResetStudyAsync](../api/Learner.Storage/StudyReset.cs) uses the verified
identity and expected account generation. Generation 1 is the original
journal. The reset takes an exclusive lock on the learner and commits
the following changes together.

- Increment the generation and record each course's last stored cursor,
  including courses no longer in the profile.
- Retire the learner's device IDs, remove imported summaries and derived
  progress, clear all resume positions and change the profile revision.
  Keep the account, preferences and enrolments.
- Start each device view at zero. New receipts count from one. Stored
  cursors keep increasing. Both incremental and full replay skip every
  event up to the boundary. Previous event IDs remain reserved.

This is a logical reset. Earlier event evidence stays in SQL. No account
deletion, retention period, undo or permanent erasure is implemented here.
The [browser check](../docs/device-sync.md#recover-through-the-local-sql-api)
uses a test-only controller. Never send a real learner to that host.

To stop access, drain callers, retire 005 if active, then run [004-reset.down.sql](004-reset.down.sql).
Reapply 004 to resume. The down migration retains boundaries and leaves
003 inactive. Keep older binaries and migration scripts away from this
database because a reader unaware of resets could reveal historical work.

### Restore a disposable copy

Run `dotnet test api/Learner.Storage.Tests -c Release --filter FullyQualifiedName~StudyResetTests`
on Windows with LocalDB. The [restore test](../api/Learner.Storage.Tests/StudyResetTests.cs)
attaches a [second disposable database](../api/Learner.Storage.Tests/LocalResetLedger.cs)
to the same LocalDB instance. It copies existing reset receipts and records
each later reset in the same transaction as the learner update. An outage
or a later write failure rolls back the reset. The receipts contain only
the internal learner ID and generation. Updates and deletes are rejected.

The test backs up the learner database, resets twice and restores an isolated
copy under a new name. A fresh connection reads the latest uninterrupted
sequence of receipts. Reconciliation checks the owner and applies the latest
generation before rebuilding progress. It rejects a missing history, a gap
or a mismatched learner. Repeating it preserves new work. The copy cannot
issue a new reset against the original ledger. The test removes all three
databases and the backup.

A backup alone cannot establish which resets occurred after it was taken.
Keep the restored database isolated from all clients until a trusted,
independent record of every affected learner and generation has been
reconciled. Never infer the latest generation from a device. If a record
is missing, ambiguous or belongs to another identity, keep the restore
offline. This rehearsal cannot recover post-backup grades or prove
Azure recovery time. Both LocalDB databases share one failure domain.
Hosted recovery still needs an independently protected record of resets
and device revocations, plus a plan for work saved after the backup.

## 005 · Device keys for the loopback API

Stop journal traffic before applying [005-devices.up.sql](005-devices.up.sql)
to a disposable database with 004 active. Only the [loopback host](../docs/device-sync.md#recover-through-the-local-sql-api)
exercises this protocol. Keep staging on the profile procedure.

- First registration binds a public key to one learner, language, course
  and device ID under the learner lock. Each sync request rechecks the key,
  account generation, course membership and retirement status. A retry with
  the same key preserves the binding.
- A browser that has lost its key or has an older unkeyed registration
  needs a new ID. Never replace a binding or let a pre-005 writer connect.
  Maintenance reads and the test controller remain separate from browser access.
- To suspend journal access, drain callers, retire 008, 007 and 006 in descending order if active and run [005-devices.down.sql](005-devices.down.sql).
  The keys and retirement records stay in place. Reapply 005 before resuming.

Run `dotnet test api/Learner.Storage.Tests -c Release --filter FullyQualifiedName~DeviceBindingTests`
on Windows with LocalDB to check concurrent registration, upgrades,
retirement, rollback and recovery after a restore.

### Reconcile device retirements

The [LocalDB exercise](../api/Learner.Storage.Tests/LocalDeviceLedger.cs)
adds course-specific retirement receipts to the reset ledger for a fixed
set of synthetic learners. Attach the ledger after enrolment and before
backup. The receipt, per-learner count and retirement commit together.
A missing ledger prevents a successful retirement. An offline or incomplete
ledger prevents verification of the restored copy.

Reconcile account resets first. The isolated copy checks the learner,
generation, device ID, course and public key against recorded retirements.
For a device registered and retired after backup it inserts an already
retired registration. The original ID stays reserved. Running the check
again preserves the result. A course retirement leaves other courses
available. An account reset retires old IDs across courses.

The companion database shares the LocalDB instance. The tests do not
establish recovery from loss of that instance, restore post-backup grades
or track new learners after the exercise starts. Keep a real restore
isolated until the complete affected population has been verified.

## 006 · Shared device sessions

Apply [006-sessions.up.sql](006-sessions.up.sql) to a disposable database
with 005 active and workers stopped. The [loopback API](../api/Learner.Api/SqlDeviceSessions.cs)
uses the same deployment ID on each worker. Keep this ID in server
configuration. Choose a new ID for each restored environment. No hosted
route, permissions or worker configuration are installed by this exercise.

- SQL records hashes of the random tokens and their authenticated scope,
  the database name, learner ID, device ID and expiry. A ticket also carries
  the registered public key. Bearer tokens and private keys stay out of SQL.
- A worker atomically consumes a challenge before verifying the response.
  It expires after 60 seconds. A ticket expires after five minutes. A new
  worker in the same deployment can resume the request. The journal still
  checks enrolment, generation, key and retirement in its transaction.
- SQL time controls expiry. Each learner may have up to 64 outstanding
  challenges and 64 active tickets. Issuance removes up to 128 expired rows.
  Expired rows grant no access even if the database is idle.
- To suspend shared sessions, drain all workers, retire 008 and 007 in descending order if active and run
  [006-sessions.down.sql](006-sessions.down.sql). This clears temporary
  sessions and retains bindings and history. Reapply 006 before reconnecting.
  Use a new deployment ID and clear temporary sessions on any restore,
  including one that reuses a database name.

Run `dotnet test api/Learner.Api.Tests -c Release --filter FullyQualifiedName~Workers`
for the worker handover and outage checks. The full API suite adds capacity,
restored-session rejection and the [browser journey](../docs/device-sync.md#recover-through-the-local-sql-api).

## 007 · Journal worker role

Run [007-journal-role.up.sql](007-journal-role.up.sql) after 006 with workers
stopped. It creates the empty `LearnerJournalRuntime` role. Membership is
separate from profile access. No account is added by a migration.

- `ResolveLearnerJournal` checks identity, enrolment and generation under the
  learner lock. The worker uses it for every request. `RetireLearnerDeviceV1`
  checks the owner, course, generation and key before a one-way retirement.
  The role also executes the two temporary session procedures.
- The worker can read and insert journal rows across learners. It can update
  two projection fields. The API enforces learner isolation. There is no
  direct identity or profile table grant, event update, device reactivation,
  reset, delete, schema management or database-wide role.
- The [impersonation test](../api/Learner.Storage.Tests/JournalRoleTests.cs)
  exercises a disposable database user with the profile and journal grants.
  It checks denied operations, rollback and reactivation.
- For rollback, disable journal clients, stop workers and remove the worker
  from the role. Run [007-journal-role.down.sql](007-journal-role.down.sql),
  then retire 006 to purge tickets. The down script preserves memberships,
  independently granted rights and study data. Recheck membership before
  reapplying 006 and 007. Use a fresh deployment ID.

## 008 · Personal dictionary

After 007, run [008-words.up.sql](008-words.up.sql) on a single connection
with a client that supports `GO`. The migration runs in one transaction.
It adds `dbo.LearnerWord` and grants the existing journal role permission
to execute `dbo.ExchangeLearnerWords`. The worker receives no direct table
grant. Verify version 8 is active and the role can execute the procedure
before publishing the account study client. Existing profile and progress
clients can keep using their previous operations during this upgrade.

For rollback, first restore the previous client and worker. Run
[008-words.down.sql](008-words.down.sql) before retiring 007. It revokes the
procedure grant and preserves saved words. Reapplying 008 restores access.
The LocalDB role test reads a note from a second enrolled Japanese course
and checks that direct reads and deletes are denied.
