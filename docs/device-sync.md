# Device sync rehearsal

This [#1292](https://github.com/tyson-benson/language-learning/issues/1292) rehearsal runs
inside the [staging studio](https://victorious-pond-040e23300.6.azurestaticapps.net/).
The phone, laptop and server are simulated inside the browser.
The public studio remains guest-only. No profile, study history, identity
token or recording is sent to a server.

## Try it

1. Open **Learner profile**, choose **Try River**, enrol in Aobane and save
   the profile. Select **Try device sync**.
2. On the phone choose **Go offline**, then **Review card**. On the laptop
   choose **Review card**. Each device now has one grade on the same card.
   Each grade also adds a simulated 30 seconds of study.
3. To test a session ending, choose **Expire session**. Try Fern and check
   that River’s activity is absent. Return to River and reopen device sync.
4. Reconnect the phone. Choose **Sync now** on the laptop. Expect two
   reviews, 60 seconds and the same next review date on both devices.
   Repeating the sync leaves the totals unchanged.
5. Select **Lose next reply** on one device before reviewing again. It
   keeps the work queued until it receives and verifies the original
   receipts. Sync the other device to see the same third review.

Closing the dialog ends the login. The demo journals survive another
login to the same profile in this tab. Reloading or leaving the page
discards this temporary session and any guest copy. Publishing the staging
workflow in **guest** mode removes the demo entry point. It does not erase
saved samples from browsers.

## Rehearse restart recovery

After enrolment choose **Try saved device sync**. Anyone using this browser
can access either demo learner. This option keeps only synthetic reviews,
their study time, the simulated receipts and device sync state in a separate
IndexedDB database. Profile edits, enrolments and guest imports stay out of it.

1. Choose River. Take the phone offline and review once. Wait for **Queued**.
   Review on the laptop and wait for **Synced**. Close the page.
2. Reopen the site in the same browser profile. Choose Fern, enrol, save
   and open saved sync. On a fresh run both devices show zero reviews.
3. Switch back to River, enrol, save and open saved sync. The phone should
   still be offline with one grade. Choose **Lose next reply**, reconnect
   and reload while the phone is retrying.
4. Return to River the same way. The phone retries its pending work when
   online. Sync the laptop. Both devices should show two reviews, 60 seconds
   and the same due date. Further retries leave those totals unchanged.
5. Choose **Clear sample reviews** and **Confirm clear**. Only this learner's
   samples are reset. Reopening a stale tab cannot bring them back.

The [store](../platform/sync/review-store.ts) compares revisions inside a
single write transaction per learner, language and course. A stale writer or
a failed write stops the rehearsal and prompts the learner to reopen it.
[Recovery](../platform/sync/saved-reviews.ts) verifies the event pairs,
restores the original receipts in order and rebuilds each device from its
cursor and pending events. The outbox is written before delivery and the
receipt is written before the reply. Closing during **Saving…** can leave the
previous committed state. Removing site data also removes these samples.
This compact rehearsal rewrites one snapshot for each save. A production
account with a large history will need incremental storage.

## Guest import

Use sample guest activity on the staging site. Opening a lesson as a guest
leaves the demo page. Study first, then sign in to the simulation. Choose
**Preview guest progress** and inspect the totals before copying. Guest saves
can contain work by more than one person who used the same browser.

The [guest reader](../platform/guest-store.ts) checks the current local
revision and reads the baseline and journal together in a read-only
transaction. The baseline preserves earlier completion IDs, card schedules
and review count. The later records carry stable IDs. A copy rechecks the
preview, preserves the original guest save and never acknowledges or deletes
its outbox. Repeating the import into the same demo adds only new records.
The simulation accepts one source baseline per learner and course. It
rejects a different baseline to avoid double-counting pre-journal history.
Account preferences, recordings, notes and raw browser snapshots are excluded.
An import requires an intact, committed journal. If the browser reports
conflicting copies, resolve them with **Restore progress** before previewing.

## Protocol and failure handling

The [v1 protocol](../platform/sync/protocol.ts) scopes a connection to a
learner and registered device. Requests carry language, course, generation
and a cursor. Ownership comes from the session. Content revision remains on
each event so re-recording a lesson does not change event identity.

- The [device](../platform/sync/device.ts) sends at most 64 events per batch.
  The [replica](../platform/sync/replica.ts) validates the entire batch before
  appending anything. Reusing a learner’s event ID with changed evidence
  rejects the batch. Identical retries receive the original timestamp and
  cursor, even if other devices have written in the meantime.
- Pull starts after the last fully validated page. A device checks receipt
  positions against the pulled journal before dropping pending work.
  A stale writer catches up before retrying. Transient errors back off
  from one to 32 seconds. Reconnecting, returning to the foreground and
  manual sync also trigger an attempt. Signing out cancels retries.
- Reset advances the simulated deletion generation and retires device and
  event IDs. A stale client discards the retired partition on notification.
  This is a protocol test. The demo has no account deletion control.
- [Replay](../platform/sync/projection.ts) retains distinct attempts and
  completions. The most recent study position wins, including a deliberate
  rewind. Ties use ordinal device ID, numeric sequence and ordinal event ID.
  All distinct grades run through the course scheduler in that same order,
  beginning with the imported baseline. Active time counts once per event.
  The simulation anchors study time to an initial common clock sample and
  elapsed time. It does not estimate network delay or correct pre-existing
  guest timestamps.

## Checks and remaining work

Run `node --test tests/learner-sync-*.test.mjs tests/guest-sync-source.test.mjs`
on Node 24 after installing the locked dependencies. The tests include
a third empty device, a clock jump, stale writes, a lost reply, conflicting
retries, deletion, invalid pages, sign-out during a commit, a changed guest
revision and a failed IndexedDB write. The [demo browser test](../infra/api/check-demo.mjs)
uses the real Angular build at 320 pixels with external and API requests
blocked. It also exits Chromium and reopens the same temporary browser profile
to check that a queued review survives a full restart. The staging publisher
repeats the test on Azure.

Before enabling hosted sync, implement authenticated transport and durable
queues for real activity, bind import and deletion generations to server
storage, validate catalogue membership, and reconcile the SQL projection
with deterministic grade replay. The existing SQL journal retains the
original schedule from each observation. The shared replay calculation
currently runs in the simulation. Rehearse device replacement and recovery
with separate browsers and a hosted test database before storing real data.
