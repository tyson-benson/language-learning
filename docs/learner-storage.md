# Learner storage rehearsal

21 December 2026 · [#1291](https://github.com/tyson-benson/language-learning/issues/1291)

## Deployment decision

Keep the public studio guest-only and the hosted profile route disabled.
Use SQL Server LocalDB in CI for migration and concurrency checks. For a
future hosted rehearsal, prefer a new Azure SQL Database on the free tier
with **pause until next month**. No Azure SQL resource was created.

The Azure portal showed **Free offer applied** on the existing Pay-As-You-Go
subscription and a free estimate with pause at the allowance. This was a draft
without a selected server. Confirm region availability, remaining slots and
the final estimate before provisioning. In advanced configuration, the first
free database can determine the subscription's region for later free databases.

| Option | Availability and recovery | Cost decision |
| --- | --- | --- |
| LocalDB | Tests the SQL schema and competing clients in an isolated database. It cannot measure Azure wake-up or restore times. | Use for every change to the schema. |
| Free General Purpose with monthly pause | No SLA. At the limit the database stays offline for the rest of the month. Point-in-time recovery is limited to seven days, with local backup redundancy and no long-term retention. | The [free tier](https://learn.microsoft.com/azure/azure-sql/database/free-tier?view=azuresql) includes 100,000 vCore seconds, 32 GB of data and 32 GB of backup space per month per database. Choose this for disposable staging only. |
| Continue after the free allowance | Avoids the month-end outage. The idle pause still applies. Enabling overage billing permanently removes the monthly pause option for that database. | Obtain a current Australia East estimate and explicit approval first. General Purpose serverless rates apply to excess usage. |
| Paid General Purpose | Compare configurable serverless idle pause with provisioned compute for sustained use. Check the selected [backup retention](https://learn.microsoft.com/azure/azure-sql/database/automated-backups-overview?view=azuresql) and redundancy before storing real learner data. | Compare compute, storage, backups and networking at the observed load. No paid fallback is automatic. |

## Cost and recovery checks before hosted writes

- Configure a warning below 10,000 remaining vCore seconds. Keep the staging
  group budget and its 80% alert. Charges can continue after a budget alert.
  Reconcile actual usage with the database metrics after billing data arrives.
- Close idle connections. The free tier has a 15-minute inactivity threshold.
  [Microsoft's guidance](https://learn.microsoft.com/azure/azure-sql/database/serverless-tier-auto-pause-resume?view=azuresql)
  puts typical resume time near a minute. A first connection can return
  40613. The current browser profile timeout is ten seconds. Preserve the
  draft, explain temporary unavailability and retry the read after wake-up.
  Never create a replacement identity or silently replay an uncertain save.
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

Next, add device registration and append-only learning events. Keep the
receipt cursor separate from the ordering used by [replay](learning-events.md).
Verify idempotent receipts, conflicting retries, delayed reviews, snapshot
rebuilds and indexed reads over multi-year histories. Introduce the .NET
store behind a separate switch only after testing the failure behaviour.
