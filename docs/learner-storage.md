# Learner storage rehearsal

21 December 2026 · [#1291](https://github.com/tyson-benson/language-learning/issues/1291)

## Deployment decision

The public studio remains guest-only. Staging has a separate Entra External ID
sign-in. The [identity release](https://github.com/tyson-benson/language-learning/actions/runs/50773790026)
was checked against the disposable profile store. A learner could register,
load their profile and save settings. These checks establish authentication
and profile access only. Guest activity stays on the device.

On 21 December 2026 Azure provisioned `learner-stage` in Australia East in
`rg-learner-api-stage`. The portal confirmed Free General Purpose serverless
Gen5, two vCores, 32 GB, local backups and **overage billing disabled**.
The existing AU$5 group budget alerts at AU$4. The estimate for database
compute and storage was zero. Group charges can continue after the alert.

The staging server uses Entra-only authentication and TLS 1.2. The Function
uses the dedicated `snet-learner-api` subnet with a Microsoft.Sql service
endpoint. The server permits selected networks and has no blanket Azure
services exception. Keep the SQL firewall restricted to the integration subnet
and any explicitly authorised individual developer addresses. Close query
connections after use to allow idle pause. The [workstation guide](../database/workstation.md)
covers VS Code, a single-address rule and a read-only summary query.

The [staging worker](https://github.com/tyson-benson/language-learning/actions/runs/50780654682)
uses its system-assigned identity. [Migration 001](../database/001-profiles.up.sql)
was the initial hosted schema. The identity has `EXECUTE` on `dbo.LearnerProfileV1`.
A permission check confirmed no direct identity-table read, database ownership
or data-writer membership. That release left journal endpoints off.

An authenticated save with no enrolments exposed a missing JSON array after
the transaction had already committed. We confirmed the row before retrying
any write, corrected the procedure, loaded the saved profile and verified a
new conditional save and fresh read. The test ended with one identity, one
profile and one language. A separate transaction exercised two empty lists
and rolled back its synthetic learner. The final authenticated read worked
after removal of the temporary query-editor IP rule.

| Option | Availability and recovery | Cost decision |
| --- | --- | --- |
| LocalDB | Tests the SQL schema and competing clients in an isolated database. It cannot measure Azure wake-up or restore times. | Use for every change to the schema. |
| Free General Purpose with monthly pause | No SLA. At the limit the database stays offline for the rest of the month. Point-in-time recovery is limited to seven days, with local backup redundancy and no long-term retention. | The [free tier](https://learn.microsoft.com/azure/azure-sql/database/free-tier?view=azuresql) includes 100,000 vCore seconds, 32 GB of data and 32 GB of backup space per month per database. Choose this for disposable staging only. |
| Continue after the free allowance | Avoids the month-end outage. The idle pause still applies. Enabling overage billing permanently removes the monthly pause option for that database. | Obtain a current Australia East estimate and explicit approval first. General Purpose serverless rates apply to excess usage. |
| Paid General Purpose | Compare configurable serverless idle pause with provisioned compute for sustained use. Check the selected [backup retention](https://learn.microsoft.com/azure/azure-sql/database/automated-backups-overview?view=azuresql) and redundancy before storing real learner data. | Compare compute, storage, backups and networking at the observed load. No paid fallback is automatic. |

## Staging measurements on 22 December 2026

The Azure activity log recorded these operations on 21 December in Sydney
time (AEDT). Only one resume was available. Both pauses started and
succeeded within the same displayed second.

| Database operation | Started | Succeeded |
| --- | --- | --- |
| Pause | 21:19:57 | 21:19:57 |
| Resume | 21:27:27 | 21:27:57 |
| Pause | 21:55:55 | 21:55:55 |

The observed resume took **30 seconds**. The activity log measures the
database operation. It excludes the rest of sign-in and profile retrieval.
Keep the initial-read retry window and the explicit retry for ambiguous
saves. Do not infer a latency percentile from a single operation.

The portal showed the database paused with 98,522 free vCore-seconds
remaining and overage billing disabled. Properties reported seven days of
point-in-time retention, locally redundant backup storage and 12-hour
differential backups. The earliest restore point was 21 December at 10:08 UTC.
These settings establish the available recovery window. A restore test is
still required to verify recovery time and reconciliation of later work.

## Cost and recovery checks before production writes

- Check the free monthly vCore balance in the database overview. The portal
  quoted US$0.10/month for a separate metric alert, so it was left off.
  Revisit a warning below 10,000 remaining vCore seconds before production.
  Keep the staging group budget and its 80% alert.
  Reconcile actual usage with the database metrics after billing data arrives.
- Close idle connections. The free tier has a 15-minute inactivity threshold.
  [Microsoft's guidance](https://learn.microsoft.com/azure/azure-sql/database/serverless-tier-auto-pause-resume?view=azuresql)
  puts typical resume time near a minute. A first connection can return
  40613. The browser gives each initial profile request ten seconds.
  On 22 December 2026, the staging activity log showed 99 seconds between
  the start of a resume and the successful database update. The old 90-second
  window could end before the service recovered.
  The initial GET retries 502, 503, 504 and request timeouts for up to
  12 attempts or 150 seconds, whichever comes first. **Try again** repeats
  the read in the same signed-in session. For support, share just the
  request ID shown for a failed server response. Closing the dialog cancels
  the wait. A failed save keeps the draft open and is never replayed.
- Measure cold and warm reads separately, including a connection failure
  during a conditional save. Reopen using the same verified principal and
  inspect the revision before resolving an ambiguous result. Verify the
  guest player continues offline.
- Rehearse point-in-time restore into an isolated target with synthetic data.
  A [restored database cannot use the free offer](https://learn.microsoft.com/azure/azure-sql/database/free-tier-faq?view=azuresql).
  Check the restore destination's charges first. Measure time to recovery
  and lost work, then verify unchanged identities, enrolments and revisions.

## Evidence and next work

[PR #1323](https://github.com/tyson-benson/language-learning/pull/1323)
and the [first LocalDB run](https://github.com/tyson-benson/language-learning/actions/runs/50695929332)
exercised simultaneous first visits, competing saves, issuer and subject case,
foreign keys, independent course bookmarks, rollback and reapplication. The
[migration guide](../database/README.md) describes the trust boundary and
non-destructive rollback.

[PR #1326](https://github.com/tyson-benson/language-learning/pull/1326)
adds the device and event journal. The [LocalDB rehearsal](https://github.com/tyson-benson/language-learning/actions/runs/50705341121)
used three years of synthetic activity, a recording revision and a delayed
review. It exercised concurrent writes and retries, account and course
isolation, database unavailability and a failure between inserting events
and updating progress. Retiring and reapplying migration 002 preserved the
original receipt. Rebuilding from cursor 25,600 plus 681 events gave the
same progress as replaying all 26,281 events.

| Cursor | Page size | Rows examined | Logical reads |
| ---: | ---: | ---: | ---: |
| 0 | 32 | 33 | 7 |
| 26,230 | 32 | 33 | 7 |

These are SQL Server execution plan counters for the page query after a
statistics refresh. Both plans sought the clustered key and read one extra
row to detect another page. The counts exclude identity and cursor checks.
The experiment measures a single learner with repeated sessions. It leaves
Azure latency, contention across a large cohort and hosting costs unmeasured.

The [SQL profile adapter](learner-api.md#exercise-the-sql-adapter) is off by
default. Windows CI exercises profile persistence across worker instances,
competing writes, an outage and a lost save response with simulated identities.
The [journal deployment](../infra/api/README.md#enable-study-history-on-staging)
adds device enrolment and recovery to staging. Keep the public site guest-only. The loopback host
[verifies a browser key](device-sync.md#recover-through-the-local-sql-api)
with simulated sign-in and [checks course membership](device-sync.md#check-uploaded-content-against-the-course)
before writing a batch. The [LocalDB restore rehearsal](../database/README.md#restore-a-disposable-copy)
reconciles resets and individual device retirements from a separate
database on the same instance. [Temporary device sessions](../database/README.md#006--shared-device-sessions)
can move between local workers. A restored copy requires a fresh login.
Hosted recovery must also handle loss of the instance, later device
revocations and work recorded after the backup.

## Review replay

The browser and SQL projection order each card’s distinct grades by study
time, device ID, sequence and event ID. A late grade can change the next
review date. Each journal entry retains the original schedule the learner
saw. The [parity fixture](../database/compare-replay.mjs) uses the studio
scheduler to supply expected results for the .NET replay checks.

Version 2 of the progress snapshot keeps the grade and ordering data needed
to replay a card after a late arrival. It grows with the number of reviews.
Rebuild older projections from the immutable journal with
`RebuildAsync(fromStart: true)` before resuming writes. The migration does
not change event evidence or receipts. The original SQL projection starts at stage zero.
With [migration 003](../database/003-sync.up.sql), a separate immutable
guest summary supplies starting stages, completions and counts for the
[device view](../api/Learner.Storage/SqlSync.cs). Late imports can change
the schedule even when another device has already caught up. The journal
snapshot stays independent so a rebuild cannot count the summary twice.

The [local browser rehearsal](device-sync.md#recover-through-the-local-sql-api)
tests the complete loopback path with synthetic identities. The course
device, summary and event writes share the journal's learner lock. A
retirement record survives migration rollback. The [journal Function](learner-api.md#study-history)
defaults to off. Its SQL role starts empty and grants no reset rights.
