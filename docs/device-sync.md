# Device sync rehearsal

This [#1292](https://github.com/tyson-benson/language-learning/issues/1292) rehearsal uses
the optional [demo build](identity.md#try-simulated-learners-on-azure).
The phone, laptop and server are simulated inside the browser. For real staging accounts, see
[account study and guest import](identity.md#optional-study-history-build).
The public studio remains guest-only. The manual steps below apply when
staging is in **demo** mode.
To run the same journey without switching the live site, use the
[local browser check](#recover-lesson-activity-in-separate-browsers).
It serves the bundled files at the expected staging origin inside an
isolated browser. Opening the demo on localhost disables it.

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

Use sample guest activity in the demo build. Opening a lesson as a guest
leaves the demo page. Study first, then sign in to the simulation. Choose
**Preview guest progress** and inspect the totals before copying. Guest saves
can contain work by more than one person who used the same browser.

The [guest reader](../platform/guest-store.ts) checks the current local
revision and reads the baseline and journal together in a read-only
transaction. The baseline preserves earlier completion IDs, card schedules
and review count. The later records carry stable IDs. A copy rechecks the
preview, preserves the original guest save and never acknowledges or deletes
its outbox. Repeating the import into the same demo adds only new records.
Each device shows the lessons completed, attempts, audio bookmarks and
cards due in the guest copy it has received. An offline device catches up
when reconnected. The sample card has its own due date. Old audio positions
without checkpoint events and cards added after the baseline but never
graded stay in the guest save and are excluded from the copied totals.

The simulation accepts one source baseline per learner and course. It
rejects a different baseline to avoid double-counting pre-journal history.
A new guest needs no baseline if there are no old completions or reviews and
every saved card starts at stage zero, is due at time zero and has a grade
in the copied events. This lets two new devices submit independent work.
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

## Recover lesson activity in separate browsers

Run `LEARNER_DEMO=1 npm run build` and `node infra/api/check-demo.mjs`
with Chromium installed. Only the local check runs the
[independent browser test](../infra/api/check-activity.mjs). It uses the
regular lesson and review screens on a private origin. A Playwright binding
connects each profile to one in-memory test replica. No binding, durable
activity client or test account is shipped to the staging or public site.

1. Ask for transcript help in *The badge mix-up*, complete a supported turn
   and grade the first card **Good**. Keep the phone copy offline.
2. Grade the same card **Good** in another browser a minute later. Upload
   that grade first. Reconnect the phone, drop the successful reply and
   end its login. Exit that browser process.
3. Restart the phone and retry the same events. Check the original receipts
   and every event ID. Both profiles and a third, empty profile must agree
   on two reviews and a due date three days after the later grade.
   The test compares the guest saves and outboxes before and after sync.

The [activity client](../platform/sync/activity.ts) saves the queue before
upload. [IndexedDB](../platform/sync/activity-store.ts) appends new confirmed
events and replaces the cursor and remaining queue in one revision-checked
transaction per learner, language, course and device. A failed write stops
the client until reopened. An expired session leaves the last durable queue
available for retry. A retired device cannot reuse its old journal.
Startup still loads the full history for replay. The exercise copies a
verified guest journal on demand. It does not enable automatic uploads.

## Resume account study in the player

Run `npm run build` and `node tools/check-profile-preview.mjs` with
Playwright Chromium installed. Add `--mobile` to the second command with
WebKit installed to include a phone-sized touch browser. The [browser check](../tools/check-account-study.mjs)
uses a simulated login and server with the real Angular player. It opens
B01-E01-S009 on turn one, moves to turn two, grades an overdue card
during a simulated outage and reconnects. A fresh browser must open turn
two with the updated schedule. Expiring the session must close the lesson
and leave the next learner and guest save separate. The mobile run also
previews and copies an original guest record with an earlier completion
and twelve reviews. After the grade uploads, desktop Chromium must
recover fourteen reviews, including one grade already on the account.
Both runs sign into another enrolled account and check its empty history.

The profile owns the session and the network client. The embedded course
receives a disposable snapshot, the saved reading and speech preferences,
and a write function. A direct visit to the account page cannot open a
guest writer. Each save extracts the same evidence as guest study. A
separate account device allocates event IDs and commits to IndexedDB
before transmission. Leaving the player waits for local writes. Reopening
account history retries unconfirmed records for that learner and course.

A completed lesson restores its new review cards. Grades rebuild the
schedule. Only authored sequence checkpoints identify a resumable
practice turn. Other unfinished attempts stay in history. Manually added
cards without a grade, reading locations, recordings and notes are outside
this event stream. Open account study again to pick up a different
device's later changes. Keep guest backups while hosted sync is disabled.

## Recover through the local SQL API

The [Windows database workflow](../.github/workflows/learner-database.yml)
also runs a separate [Chromium test](../infra/api/check-sql-sync.mjs)
against a temporary SQL Server LocalDB database. This uses the guest writer,
IndexedDB client and real HTTP requests on the loopback interface. Inputs
are synthetic lesson snapshots and actions. The preceding lesson-screen
test covers the Angular controls.

The [test host](../api/Learner.Api.Tests/JournalBrowserTests.cs) enrols four
learners using the profile API, issues short-lived test credentials and
listens on a random port on 127.0.0.1. This host calls the same
[journal Function](learner-api.md#study-history) as the release package. It checks the signed
subject, issuer, tenant, client, profile permission and a separate
`journal.sync` scope. The short-lived tokens simulate delegated sign-in.
Neither Azure site includes the loopback transport. The Functions
route defaults to disabled.

The [account history view](identity.md#optional-study-history-build) also
runs in separate browser profiles. Playwright forwards its HTTPS requests
on a reserved test origin to this local host. The test checks cancellation,
a stale preview, repeat confirmation, sign-out and clean-device recovery.
A native account device also sends a practice turn and a grade, loses
the response after commit and retries from its saved queue. SQL must
return both original receipts. A new browser checks the turn and due date.
This covers the client and SQL without measuring live Azure CORS or consent.

A fresh browser asks SQL for the enrolled learner's current study generation.
Returning browsers keep the generation attached to their saved work. The
browser verifies the account and course before signing a one-use challenge
that lasts 60 seconds. Its [P-256 private key](../platform/sync/device-key.ts)
is non-extractable and stored separately in IndexedDB. Two tabs opening the
same device share the first saved key. A second browser with the same
account and device ID must fail registration with a different key.

[Migration 005](../database/README.md#005--device-keys-for-the-loopback-api)
stores the public key. [Migration 006](../database/README.md#006--shared-device-sessions)
lets separate workers issue the challenge, verify the response and handle
the upload. The browser keeps the five-minute ticket in memory. The test
host uses three independent handlers in one process with a common database
and deployment ID. It does not rely on sticky sessions.

Push, pull and self-retirement require both that ticket and a valid bearer
token. A restarted worker in the same deployment can finish an upload.
When SQL rejects an expired ticket, the browser proves possession of the
same device key and retries the original push or pull once. Concurrent
requests share one renewal. An expired sign-in stops sync and preserves
queued work. Renewal never advances a generation or retries retirement. The
[worker checks](../api/Learner.Api.Tests/JournalWorkerTests.cs) also
race two registrations, retry a committed upload after a lost response
and try the old ticket against an isolated restore.

1. The offline phone has four previous reviews, a completed lesson and one
   card at stage 1. Its guest writer saves a Good grade, a supported attempt
   and an audio bookmark. A laptop grades the same card a minute later and
   reaches SQL first.
2. Expire both device tickets while the phone is offline. The phone
   renews its ticket, catches up, uploads its summary and three events,
   loses the response and reloads. The same batch must receive the original receipts.
   Repeating the copy must leave both guest saves unchanged.
3. Both journals and a fresh browser must show six reviews, a card at
   stage 3 due seven days after the later grade and the same four events.
   SQL independently rebuilds the same result from the journal and snapshot.
4. Retire the phone with another grade still queued. Verify that this
   grade stays in the original guest save, the retired account queue is
   discarded and reloading the retired device cannot restore access.
   The other learner can use the same device ID without seeing the first history.
5. For the other learner, sync three events and a summary to a phone and a
   laptop. Close the laptop page and queue a new grade offline on the phone.
   Expire the tickets and reset the account's study history from the test controller. An unauthorised
   request must fail. The controller can only reset that one test learner.
6. Reconnect the phone and reopen the laptop. The old account copies are
   retired, including the unsent grade. The separate guest save on the phone
   still contains that grade. Register two new device IDs for the next
   generation. Both see only the newly submitted grade with receipt 1.
   The first learner still has all six reviews.
7. On the third account, cancel a preview, change the guest save and
   confirm the stale preview. Neither sends a batch. Interrupt the next
   upload before it reaches SQL. Check for five queued records and the
   last successful sync time. Disconnect and reopen. Repeating the same
   copy sends one successful batch in total. Sign out and recover the same
   counts and bookmark on a clean browser without changing guest storage.
8. On the fourth account, grade the same card on two offline browsers with
   clocks 15 minutes apart. Include synthetic active intervals of 30 and 60
   seconds. Reject an expired bearer, sign back in, reconnect both devices
   concurrently and drop a committed reply. Both browsers, a new browser
   and SQL replay must agree on two grades, a due date three days after the
   later grade and exactly 90 seconds. These intervals test deduplication.
   They do not measure the time a learner actually spent in a lesson.

To reproduce from the repository root on Windows with LocalDB, .NET 10,
Node 24 and the locked dependencies, run in PowerShell

```powershell
npm ci --ignore-scripts
npx playwright install chromium --only-shell
$env:LEARNER_SYNC_ROOT = (Get-Location).Path
dotnet test api/Learner.Api.Tests -c Release --filter FullyQualifiedName~BrowserRecoveryMatchesSql
```

Retirement revokes a single course device and retains acknowledged history.
It does not delete the account, erase the separate guest save or remotely
wipe an offline browser. An [account-wide study reset](../database/README.md#004--account-wide-study-reset)
retires every existing device for that learner. A device ticket is bound
to its account, course and generation. Editing the request body cannot
upgrade a stale session. A newer client contacting an older database
gets a stale response and retains its work. Only confirmed retirement can
clear the account copy.

There is no reset control in either hosted site. Before offering one, explain
the impact on unsent work, offer a backup and require explicit confirmation.
Hosted sync still needs a verified consent flow, checks on separate
worker instances, protection for reset and revocation records across
service failures and a hosted restore test. The loopback checks use
simulated scopes. They do not change Entra permissions.

## Check uploaded content against the course

The loopback host builds an [ID catalogue](../database/sync-catalogue.mjs)
from the course reader and the studio's [revision](../tools/course-revision.mjs)
on startup. The browser sends the revision in its events. The server picks
the matching trusted release. A client cannot supply the catalogue or
choose a file. SQL still checks enrolment and ownership.

The [journal handler](../api/Learner.Api/JournalApi.cs) checks the entire
batch before starting a SQL transaction. A card must belong to its session,
story chapter or reference list. A turn and skill must match their exercise.
A cue and recording mode must match the session and chapter. For example,
`B01-E01-S009` accepts a speaking attempt on `A008`, turn `T002`. A
listening attempt there rejects the upload, including any guest summary.
The browser keeps the original save. No word saves are accepted until a
stable word sense catalogue exists.

A v1 guest summary has no revision. Check its completions and owner/card
pairs against the approved releases of the same course. The server can
load several releases for retries. The worker and the LocalDB test both load the current and archived
catalogues. The three-input shell hash can miss changes to reference
material, so the build also checks a digest of the complete catalogue.

Before changing a published course, run `node database/sync-catalogue.mjs --archive`
on the approved checkout. Commit the resulting JSON Brotli archive. For
the next distinct shell revision, review the output of
`node database/sync-catalogue.mjs` including its final LF. Append its
lowercase SHA-256, two spaces and `ja-aobane-<revision>.json` to
[approved.txt](../database/sync-releases/approved.txt). Never replace an
existing pin. If membership changes without a new revision, update the
course revision inputs before publishing. Packaging fails on a missing or
changed pinned release. Membership alone cannot prove that a learner performed a task.

Run `node --test database/sync-catalogue.test.mjs` for the generator.
Set `LEARNER_SYNC_ROOT` to the repository root and run the API tests
with Node 24 and .NET 10 to exercise the actual catalogue. Windows LocalDB
also checks that a rejected batch leaves the cursor and guest summary
unchanged before the next upload.

## Check the signed-in notebook on two devices

1. With a disposable enrolled account, save a word and a tagged note on
   device A. Wait for **Synced**. On B, open the account dashboard and
   check **My words** for the same note and example.
2. Disconnect B, edit the note and close it. On A, change the same note
   and let it sync. Reopen B and reconnect. Check both drafts in **My
   words** and resolve the conflict. Reopen A and verify the chosen text.
3. Archive on A, reconnect B and check its archive. Restore the entry.
   Check the JSON export contains the example and note once.
4. Sign out and use a different test account. Check that the first
   account's words, plan and review limit are absent. Guest saves and
   account saves remain separate.
