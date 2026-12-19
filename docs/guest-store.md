# Guest progress and local backups

The compiled Aobane course opens [the guest store](../platform/guest-store.ts) once for both dashboard and classic views. Both call the same synchronous save function. Browser progress remains local to this origin and browser profile. Clearing all site data removes both copies. A downloaded backup is the only copy outside that profile. This change enables no account, cloud sync or automated restore.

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
| Missing primary key with an existing mirror, conflicting identities, inconsistent revisions or invalid data | Keep the existing records untouched. Never automatically revive a deleted save or replace a newer one. Investigate the stored copies before any manual recovery. |
| Valid local save | Export a portable versioned JSON snapshot from the dashboard. Keep the file private. |

The portable snapshot contains the course ID, language, export time and existing browser state including cards, grades, checkpoints and stable IDs. It excludes local mirror metadata and the unsent event queue. `parseGuestBackup(text, course)` validates the envelope, course match and progress structure without writing anything. A restore UI with preview, merge and undo remains separate work. The structural checks do not authenticate files or guarantee that every ID still exists in an arbitrary course revision.

## Integration and limits

Await `openGuestStore(Learning.progress(course), course)` before the player restores its first snapshot. Continue to call `load(fresh)` and `save(progressIds.snapshot(db))`. Only call `reset()` with a fresh snapshot after the user explicitly confirms clearing that course. `health` distinguishes local-only writes, pending and completed mirrors, invalid records, conflicts and unavailable storage. Await `flush()` to inspect the last transaction, `backup()` for JSON text or `close()` to release the database in tests.

LocalStorage and IndexedDB cannot share a transaction. The local copy is authoritative during this transition. Another tab can still race a synchronous check followed by a write. The transaction guard and revision checks protect against stale copies but cannot guarantee reconciliation of simultaneous edits. Use a single active tab. Raw source and previous builds lack these guards, so avoid editing a save simultaneously in different builds.

Run `node --test tests/guest-store.test.mjs tests/learning-events.test.mjs` after `npm ci`. The unit tests use an in-memory IndexedDB implementation. Verify real browser storage, private browsing, download and reload on supported devices as part of release testing.
