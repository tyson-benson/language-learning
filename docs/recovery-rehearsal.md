# Milestone 2 recovery rehearsal

22 December 2026 · [#1294](https://github.com/tyson-benson/language-learning/issues/1294) · [Platform roadmap](https://github.com/tyson-benson/language-learning/issues/1281)

**Hold broad expansion.** Continue B01 writing, pilot recording and QA. A learner with two recent files can recover a guest course and profile across browsers. A learner who loses their only device without an export cannot recover guest activity by signing in. Staging stores profile settings and course bookmarks in Azure SQL. Hosted progress uploads remain off.

## What has been demonstrated

| Exercise | Observed result | Boundary |
| --- | --- | --- |
| [Mobile transfer](https://github.com/tyson-benson/language-learning/actions/runs/50810950666) | Mobile WebKit opened a legacy save and graded a card. Desktop Chromium imported the profile and course files, reloaded and resumed the practice chapter. One completion, 12 reviews and both due dates matched. | Emulated mobile viewport and local course files. Only the downloaded files crossed browser contexts. |
| [Account study on mobile](https://github.com/tyson-benson/language-learning/actions/runs/50930348894) | Mobile WebKit approved a legacy guest copy, progressed from turn one to turn two of the badge exercise and queued a grade while uploads failed. After reconnecting, a fresh Chromium profile recovered turn two, 14 reviews and zero cards due. A second enrolled learner saw an empty history. | The browser ran the real lesson UI with [a simulated provider and journal](../tools/check-account-study.mjs). The saved profile and guest record were separate. This did not exercise hosted consent or disaster recovery. |
| [Profile isolation](https://github.com/tyson-benson/language-learning/pull/1339) | A second browser received the selected lesson link. Two Japanese courses and a Chinese course kept independent positions. A stale import failed, a repeat issued no write and undo restored the prior settings. | Simulated identities and service. [Staging publication](https://github.com/tyson-benson/language-learning/actions/runs/50812041843) checked the deployed identity build separately. |
| [SQL restore and device registration](https://github.com/tyson-benson/language-learning/actions/runs/50804041552) | An older backup was restored under a new name. Two later resets were reconciled from a second database before replay. Failure to record a reset preserved the learner's work. | Synthetic LocalDB data. Both databases share one instance. Individual revocations and post-backup work still need hosted recovery. |
| [Device recovery](../api/Learner.Storage.Tests/DeviceBindingTests.cs) and [worker handover](../api/Learner.Api.Tests/JournalWorkerTests.cs) | Reconcile course retirements after account resets, including devices first registered after the backup. Retry a committed upload through another handler and require the same receipt. Reject the original ticket and challenge in the restored copy. | Disposable LocalDB databases and simulated identities. A single process runs the HTTP handlers. The tests do not recover later study events. |
| [API outage](https://github.com/tyson-benson/language-learning/actions/runs/50811792627) | Guest study continued with the profile API blocked. | This exercises browser fallback. A healthy worker alone cannot prove a successful database read or write. |

To repeat the file transfer, use a clean checkout with expanded LFS files and Node 24. Run `npm ci --ignore-scripts`, `npx playwright install --with-deps chromium webkit`, `npm run build`, then `node infra/api/check-site-transfer.mjs`. The [profile checks](../tools/check-profile-preview.mjs) use a separate in-browser identity fixture.

## Recovery objectives for the next exercise

These are proposed targets for a rehearsal. No production recovery promise has been measured or offered.

- **Guest** — The recovery point is the time of the latest readable export for each file. Changes made after each download are at risk. Retain the original browser until both files have been checked on the replacement device.
- **Hosted profile and future activity** — Target at most 15 minutes of lost acknowledged writes and a verified reopening within four hours of declaring the incident. Fifteen minutes represents the default daily goal. Record the actual shortfall using the newest confirmed pre-incident receipt and the newest one verified after recovery. Report unsent offline activity separately.
- **Deletion** — No reset or revocation may be reversed by a restore. A missing record keeps the affected data offline, even if that misses the time target.

The [current staging database](learner-storage.md#deployment-decision) pauses at the monthly free limit. [Azure's free offer](https://learn.microsoft.com/en-us/azure/azure-sql/database/free-tier-faq?view=azuresql) limits this configuration to seven days of point-in-time retention and locally redundant backups. It excludes long-term retention. A restored database cannot use the free offer. Record the target tier, expected cost and cleanup time before running a paid restore. Record actual spend after billing settles.

## Incident and rollback procedure

The release operator coordinates the response and records the incident start, affected revision, environment and decision. The subscription administrator owns database isolation, restore and cleanup. The release operator verifies the learner journey before reopening access. One person may cover both roles during development.

1. Stop affected writes. Leave guests able to study locally. Preserve source data, queues and the last working release. Keep credentials, recordings and learner content out of incident logs.
2. For a site regression, restore the [previous checked web revision](frontend-architecture.md#rollout-and-recovery). Staging can also publish the guest build to suspend sign-in. For an API regression, disable both profile flags, verify disabled health and follow the [worker rollback procedure](../infra/api/README.md#release-and-roll-back). Retain compatible schema versions.
3. For data loss, restore to an isolated target. Use synthetic learners for rehearsals. Keep the original intact. Verify schema history and reconcile later resets and device revocations against an independent record. Never infer this state from an offline browser. Follow the [migration-specific rollback instructions](../database/README.md) if a schema change is involved.
4. Rebuild course projections. Compare account ownership, enrolments, revisions, checkpoints, review dates, bookmarks and active minutes with the pre-incident record. Check a second learner for isolation. Retry an interrupted upload twice and verify one receipt. A stale device must never restore deleted work.
5. Record elapsed recovery time, missing receipts, unsent work, measured cost and the release decision. If validation fails, leave affected writes disabled. Retire disposable resources after preserving the test results.

## Evidence still required

Repeat the mobile-to-desktop account journey with hosted sign-in, interrupted sync and a second episode. Include transcript links and slow audio alongside the practice turn. Verify real account recovery and shared-browser isolation. Rehearse a hosted restore with independent reset and revocation records. Review sync lag, write failures, media errors, storage growth and spend alongside the [split delivery exercise](https://github.com/tyson-benson/language-learning/issues/1285). Reassess the release recommendation with those results.
