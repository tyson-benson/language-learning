# Guest progress and local backups

The compiled Aobane course opens [the guest store](../platform/guest-store.ts) once per visit. Older view links open the same Angular application and use the same synchronous save function. Browser progress remains local to this origin and browser profile. Clearing all site data removes both copies. A downloaded backup is the only copy outside that profile. Recovery is always a learner decision. The optional [staging profile](identity.md) is separate from guest lesson data.

## Read and write path

1. Read `language-learning.ja-aobane.v1`, falling back to `aobane.story.v1` on first migration. Validate the stored shape before calling the original reader. The existing [ID adapter](../web/shared/progress-ids.js) resolves frozen slots and guards against collisions. Preserve the legacy key until an explicit reset.
2. A save succeeds synchronously only after checking the source is unchanged and confirming the original store accepted the update. The original key remains readable if the application rolls back. Its `guestMirror` stamp tracks the installation, revision, last sequence and any reset generation.
3. In IndexedDB database `<save key>.guest`, one transaction updates `progress/current` and the local `outbox`. Compare the previously read mirror before committing. Preserve new session completions and stable practice steps or turns. Coalesce unsent audio checkpoints to the most recent position per session. Only collect a position when a recording and chapter are identified. See [event semantics](learning-events.md).
4. An older, interrupted mirror can catch up from a newer local revision on the next save. The journal captures observed changes after migration. It does not reconstruct missing attempts, grades, time or playback decisions. A fresh reset uses a new guest generation and clears the outbox. If IndexedDB was unavailable during reset, its stale evidence is cleared on the next successful mirror.

## Failure and recovery

| Condition | Behaviour |
| --- | --- |
| IndexedDB blocked, missing or too slow | Continue with the synchronous local save. Initial database open and read have a 900 ms deadline. |
| Device storage denied or full | Continue the lesson in memory. A failed local write never advances the mirror. |
| Other tab changed the source | Refuse the stale write and preserve both copies. Reopen using the current version. |
| Missing primary key with an existing mirror, conflicting identities, inconsistent revisions or invalid data | Keep the existing records untouched. Never automatically revive a deleted save or replace a newer one. Open **Restore progress** to compare readable copies. A newer reset takes precedence over an older mirror. |
| Valid local save | Export a portable versioned JSON snapshot from the dashboard. Keep the file private. |

The portable snapshot contains the course ID, language, export time and existing browser state including cards, grades, checkpoints and stable IDs. It excludes local mirror metadata and the unsent event queue. `parseGuestBackup(text, course)` validates the envelope, course match and progress structure without writing anything. The [course validator](../platform/aobane/recovery.ts) also checks nested practice state, bookmarks, grades and card identifiers, runs the same ID remapping as course startup and checks referenced lesson packages. An edited or incompatible file may be rejected. Only use backups you trust.

## Restore or undo

1. In either built view, open **Progress → Restore progress**. The dashboard also has a shortcut. Use **Download current progress** to keep a separate copy first.
2. Choose a version 1 JSON backup for this language and course, up to 5 MB. A pre-index guest save is supported inside the original version 1 envelope. The file stays in the browser. The validator may load an installed lesson package to check a bookmark. If two readable device copies disagree, preview either one. The highlighted column shows the copy you would keep. The other column shows the copy available for undo. If both fail course validation, you can still choose a downloaded file. A failed lesson download does not count as evidence of damage.
3. Compare completed sessions, saved cards, review attempts and audio bookmarks. Unrecognised items prevent replacement. **Back** and **Close** leave both copies alone. A matching backup needs no write.
4. **Replace progress** replaces all four Aobane tracks together. It preserves saved grades, due dates, practice turns and audio positions. It leaves other courses and the shared profile alone. The page reloads without opening the previous lesson link.
5. Choose **Undo last restore** to review and restore the previous readable save, including after a reload. This also replaces study done since the restore. A subsequent replacement changes the undo copy. A course reset removes it. Damaged data may have no usable undo copy.

The restore rechecks both observed values immediately before writing and refuses a stale preview. The browser stages a rollback copy in `<save key>.before-restore` tagged with the next guest generation before replacing the primary. A storage error or aborted IndexedDB transaction attempts to put the prior records back, without overwriting newer writes. The mirror transaction replaces the projection and clears the previous generation’s unsent events. Undo restores the snapshot, not the outbox. A restore never fabricates events or merges two learning histories. A browser with IndexedDB disabled can use a file and local undo, but cannot inspect its mirror until storage is available again. If a conflict then appears, compare the two copies before resuming.

## Integration and limits

Await `openGuestStore(Learning.progress(course), course)` before the player restores its first snapshot. Continue to call `load(fresh)` and `save(progressIds.snapshot(db))`. Only call `reset()` with a fresh snapshot after the user explicitly confirms clearing that course. `health` distinguishes local-only writes, pending and completed mirrors, invalid records, conflicts and unavailable storage. Await `flush()` to inspect the last transaction, `backup()` for JSON text or `close()` to release the database in tests.

LocalStorage and IndexedDB cannot share a transaction. The local copy is authoritative during this transition. Another tab can still race a synchronous check followed by a write. The transaction guard and revision checks protect against stale copies but cannot guarantee reconciliation of simultaneous edits. Use a single active tab. Raw source and previous builds lack these guards, so avoid editing a save simultaneously in different builds.

Run `node --test tests/guest-store.test.mjs tests/learning-events.test.mjs` after `npm ci`. The unit tests use an in-memory IndexedDB implementation. Verify real browser storage, private browsing, download and reload on supported devices as part of release testing.
