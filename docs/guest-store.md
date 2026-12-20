# Guest progress and local backups

The compiled Aobane course opens [the guest store](../platform/guest-store.ts) once per visit. Older view links open the same Angular application and use the same synchronous save function. Browser progress remains local to this origin and browser profile. Clearing all site data removes both copies. A downloaded backup is the only copy outside that profile. Recovery is always a learner decision. The optional [staging profile](identity.md) is separate from guest lesson data.

## Read and write path

1. Open version 2 of the IndexedDB database `language-learning.ja-aobane.v1.guest`. A version 1 upgrade preserves the existing projection and outbox. Compare `progress/current` with the rollback copy at `language-learning.ja-aobane.v1`. Load the matching database projection. If a save was interrupted, use a newer compatible local revision for retry. Missing or divergent copies require an explicit recovery decision.
2. On first import, accept the v1 key or fall back to `aobane.story.v1`. The [ID adapter](../web/shared/progress-ids.js) resolves old slots and checks for collisions before the course writes its first indexed snapshot. Keep the original story key until reset. Before replacing an unstamped primary, stage the original under `<save key>.before-journal` until the transaction succeeds.
3. Capture actual grades and their resulting schedules, practice answers, assistance and self-assessments at the point of interaction. The [event adapter](../platform/guest-events.ts) also detects stable practice positions, completions and chapter or cue checkpoints. Routine playback updates are spaced by three seconds. Deliberate seeks and changes of take, chapter, pause or exit force a save. Keep the latest unsent checkpoint per session.
4. Write the rollback-readable snapshot synchronously. Its private `guestMirror` metadata carries the installation ID, sequence, revision, reset generation and the observations awaiting commit. Do not advance the database on local quota failure. Commit all three stores in **one IndexedDB transaction** after checking the observed database revision. Only the completion callback confirms the database write.

| Store | Record | Purpose |
| --- | --- | --- |
| `progress` | `current` | Full restorable state, including grades, unfinished turns, chapter and cue offsets. |
| `progress` | `baseline` | Imported completed sessions, card schedules and review count at journal start. Never expand counts into invented events. |
| `events` | Event ID | Validated [learning events](learning-events.md) for the current guest generation. Replay with its baseline. |
| `outbox` | Event ID or `audio:<session ID>` | Pending records for future sync. Any older v1 queue entries stay queued, outside the new journal. No upload runs here. |

After an interruption the next save retries unconfirmed work with its original event IDs and occurrence times. A committed sequence suppresses duplicates, even if the rollback copy still contains the last batch. Confirmed metadata drops out of subsequent writes. Reset starts a new generation and clears the prior journal and queue. A reset made without IndexedDB clears the old generation on the next successful transaction.

When renaming an audio lesson, retain both `lesson:<old slug>` and `lesson:<new slug>` in the alias table for the same session. Publish only the new playlist. The active playlist determines the storage key, including moves to or from the original `meetRen` field. Duplicate bookmarks or contradictory identities protect the original save.

## Failure and recovery

| Condition | Behaviour |
| --- | --- |
| IndexedDB blocked, missing or too slow | Continue with the local copy and pending records. The dashboard recommends a backup. The initial database open and read have a 900 ms deadline. |
| Device storage denied or full | Continue the lesson in memory. A failed local write never advances the mirror. |
| Other tab changed the source | Refuse the stale write and preserve both copies. Reopen using the current version. |
| Missing primary key with an existing mirror, conflicting identities, inconsistent revisions or invalid data | Keep the existing records untouched. Never automatically revive a deleted save or replace a newer one. Open **Restore progress** to compare readable copies. A newer reset takes precedence over an older mirror. |
| Valid local save | Export a portable versioned JSON snapshot from the dashboard. Keep the file private. |

The portable snapshot contains the course ID, language, export time and existing browser state including cards, grades, checkpoints and stable IDs. It excludes local mirror metadata and the unsent event queue. `parseGuestBackup(text, course)` validates the envelope, course match and progress structure without writing anything. The [course validator](../platform/aobane/recovery.ts) also checks nested practice state, bookmarks, grades and card identifiers, runs the same ID remapping as course startup and checks referenced lesson packages. An edited or incompatible file may be rejected. Only use backups you trust.

## Restore or undo

1. Open **Progress → Restore progress**. The dashboard also has a shortcut. Use **Download current progress** to keep a separate copy first.
2. Choose a version 1 JSON backup for this language and course, up to 5 MB. A pre-index guest save is supported inside the original version 1 envelope. The file stays in the browser. The validator may load an installed lesson package to check a bookmark. If two readable device copies disagree, preview either one. The highlighted column shows the copy you would keep. The other column shows the copy available for undo. If both fail course validation, you can still choose a downloaded file. A failed lesson download does not count as evidence of damage.
3. Compare completed sessions, saved cards, review attempts and audio bookmarks. Unrecognised items prevent replacement. **Back** and **Close** leave both copies alone. A matching backup needs no write.
4. **Replace progress** replaces all four Aobane tracks together. It preserves saved grades, due dates, practice turns and audio positions. It leaves other courses and the shared profile alone. The page reloads without opening the previous lesson link.
5. Choose **Undo last restore** to review and restore the previous readable save, including after a reload. This also replaces study done since the restore. A subsequent replacement changes the undo copy. A course reset removes it. Damaged data may have no usable undo copy.

The restore rechecks both observed values immediately before writing and refuses a stale preview. The browser stages a rollback copy in `<save key>.before-restore` tagged with the next guest generation before replacing the primary. A storage error or aborted IndexedDB transaction attempts to put the prior records back, without overwriting newer writes. The transaction replaces the projection and clears the previous journal, baseline and queue. The next indexed save starts a fresh baseline. Undo restores the snapshot only. A restore never fabricates events or merges two learning histories. A browser with IndexedDB disabled can use a file and local undo, but cannot inspect its mirror until storage is available again. If a conflict then appears, compare the two copies before resuming.

## Integration and limits

Await `openGuestStore(Learning.progress(course), course)` before restoring the first snapshot. Call `load(fresh)` and `save(progressIds.snapshot(db), actions)`. Actions are optional. A synchronous success means the local copy was written. Await `flush()` and check `health` for transaction status. Use `backup()` for portable JSON or `close()` to release the database. Guest storage rejects a caller-supplied learner ID. Signed-in progress needs a separate partition and service.

Local storage and IndexedDB cannot share a transaction. Revision checks protect against a stale tab, but simultaneous changes cannot be merged automatically. Resolve conflicts before continuing. Keeping the rollback copy requires enough local storage for the full course state and unconfirmed observations. Long periods without IndexedDB can exhaust that space. The interface reports temporary progress if the local write fails. The projection remains necessary for details such as unscheduled cards and preferences that are outside event replay.

For rollback, redeploy [e31a02d](https://github.com/tyson-benson/language-learning/commit/e31a02d65eba54cbbb81f3620bb16aa69375f312) at the same origin. It requests database version 1 and falls back to the local v1 record when version 2 exists. Keep the database and both local keys. The newer player checks for a newer compatible local revision when it returns. Earlier clients cannot collect the new evidence during that interval.

## Rehearsal

Run with Node 24, installed dependencies, expanded media and Playwright Chromium.

```sh
node --test tests/guest*.test.mjs tests/learning-events.test.mjs tests/progress-ids.test.js tests/recovery*.test.mjs
npm run build
node tools/check-guest-journal.mjs
```

The transaction tests abort a successful request before commit and inspect all stores on retry. The browser rehearsal imports a legacy B01 save with 11 prior reviews, advances a turn, grades a real card, reloads offline and reopens a renamed lesson through its old link. It supplies a complete build from disk. This verifies offline progress with available course files. Downloading or caching a course for travel remains separate work. The release workflow also runs the previous player on the same origin and checks a stale tab, rollback and forward recovery.
