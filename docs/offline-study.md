# Studying Aobane offline

## Install the app

Open Aobane online and go to **Learn → Downloads**. Choose **Install Aobane**
if offered, or expand **How to install Aobane** for browser instructions.
On iPhone or iPad, use Safari’s **Share → Add to Home Screen** and enable
**Open as Web App** if shown. Launch the new icon while still online. Sign in
there if needed and verify downloads there, since the app and your browser
can have different storage. Installation is optional for offline study.

The first online visit saves the interface in the background. It can reopen
offline once saved, including after removing all lessons. Audio and lesson
artwork need a download. To prepare for a trip, finish
the steps below in the app or browser you will use while travelling.

If you previously bookmarked **Open offline library**, open the normal site
address while online for this upgrade. Choose **Learn → Downloads → Update**
if offered. Your saved bookmark will then use the updated edition.

## Save lessons

Before leaving Wi-Fi, open **Learn → Downloads**.

* Choose **Download** next to an individual audio lesson.
* For a trip, choose an episode, module or story arc from **All published
  lessons**. Check how many lessons the selection adds and select **Download
  set**. Fully saved sets disappear from the list.
* Choose **Download all** to save every published recording.

The selection covers published audio lessons only. The current library has
13 in B01, so the module and its story arc currently include the same
recordings. Each download includes all published takes and timed transcripts,
shared lessons, review audio, dictionary, references, fonts, artwork and
player. Shared files count once. If a download exceeds the browser’s storage
estimate, choose a smaller set or free space and select **Check storage
again**. The estimated transfer can differ from actual storage use.

Wait for **Ready offline**, then bookmark **Open offline library** in the same
browser profile. You can also open a specific saved lesson from Downloads.
Check **Verify downloads** and try the bookmark in airplane mode before a trip.
Use **Pause** to stop a transfer, or close the dialog. Open Downloads when
connected to resume a partial download, repair missing files or update a
saved edition. Reopen the library after an update to use the new player.

If Downloads says a saved lesson is **No longer published**, you can keep the
existing edition. To update the rest of the library, remove just the retired
lesson after checking the warning. You cannot download it again. Cancelling
leaves the old edition in place.

The browser can evict site data. Private windows may lose it when closed.
The browser's optional speech synthesis voices can require a connection.
Keep a separate progress backup using **Download progress**. Removing a
lesson in Downloads retains your progress, words, review history and files
needed by other saved lessons. Clearing site data in browser settings can
erase both progress and downloads.

## Signed-in study on staging

From **Account dashboard → Learn → Downloads**, download the lessons you
want, then choose **Verify downloads**. **Open** launches the recording
inside account study and preserves the account’s own bookmark. A missing
download opens the download list before the saved position changes.

Keep the dashboard open while offline. To reopen after closing the browser,
select **Remember me on this device** on a private device while online.
Use the same site and browser profile, and try it in airplane mode before
leaving. Check that the account banner appears before studying. Reconnect
and wait for **Synced** before moving to a different device.

Only the published study files are shared across learners. The signed-in
build adds the static account frame, its bootstrap and the public client
script to the download. The worker never caches sign-in redirects or API
responses. Removing a download does not clear unsent activity or sign out
the learner.

## Check before a flight on a phone

1. On your phone, open the installed staging app or a regular tab and sign in with
   **Remember me on this device**. Check for **Account study · Synced**.
   Choose **Learn → Downloads**. If needed, update the existing edition
   first. Save **Episode · B01-E01** and verify the download. Already
   saved episodes disappear from the selector.
2. Enable airplane mode and check that Wi-Fi is off. Close and reopen the
   browser on the same site. Check for the **Account study · Offline**
   banner before making any progress. If it opens as a guest, reconnect
   and sign in again before continuing.
3. Play **Meet Ren**, seek to a distinctive position, pause, and return
   to Learn. Check that the new bookmark persists after another offline
   restart. For a disposable learner, complete the practice and rate one
   card. Confirm that the saved and due counts persist too.
4. Restore connectivity and wait for **Synced**. Open the same account
   on a second device and compare the bookmark and review counts.
   Reconnect once more and check the counts stay the same. Keep the
   original device’s data intact until you have checked the second copy.
5. Record phone model, OS, browser and results. If the browser discarded
   content, reconnect and try **Downloads → Verify downloads → Repair**.
   If no downloads remain, download the episode again. Do not clear site
   data or deliberately fill your phone to test recovery.

## Scope and verification

Downloads cover the public Japanese course and journal-enabled staging.
Demo and profile-only builds omit downloads. Guest study stays in the existing
local journal. Reconnecting does not upload a guest's work to an account.
The separate portable build still works by opening its extracted
`index.html` directly. It does not register a worker.

* The build creates `travel.json` from the final public files and any split
  media release. Content hashes identify files across lessons and versions.
  Browser-managed worker updates use the worker name from the new release.
* An online visit registers a single same-origin worker. The app checks
  `shell.json` and saves verified public app files in a separate cache
  from lesson downloads. This includes the session definitions required
  to restore bookmarks, and excludes recordings, slide artwork, sign-in
  responses and API data.
  Downloads use a
  dedicated Cache Storage namespace, separate from the disposable playback
  buffer. A single pointer selects verified content. An interrupted transfer
  keeps its own resumable record and leaves the last complete edition active.
* Normal guest visits try the network first. The `/?travel=1` bookmark
  prefers saved files. The worker handles only public course GETs and
  supports partial media requests. It never queues or replays user actions.
* Run `node --test tests/travel-*.test.mjs`, then `npm run build` and
  `npm run test:browser -- chromium --bundled-only`. The browser test uses
  temporary desktop and mobile profiles, including a WebKit mobile run. It simulates a full quota, pauses
  an episode download, restarts it after reload and adds the other lessons.
  It disconnects the loopback server and reopens the course in a fresh tab
  to check audio, seeking, timed words, practice and review. It also checks
  retired lessons, updates, shared-file eviction, repair and removal against
  the guest journal.
  The published smoke test uses a fresh guest profile and skips fault injection.
* The journal staging workflow runs `node tools/check-account-travel.mjs` with
  test accounts. It downloads a complete episode and checks practice, a
  graded review, two offline browser restarts, one upload per queued
  event, restoration in a desktop browser and another disconnect and reconnect.
  These browser simulations do not measure storage pressure on a physical phone.
* **Remove all** deletes the lesson cache and keeps the app shell and worker.
  The normal guest URL remains the online entry point. If the saved library
  is unavailable, reconnect and open the normal URL to repair the download.
