# Studying Aobane offline

On the public HTTPS site, select **Learn → Downloads** before leaving Wi-Fi.
Save **Meet Ren**, **Five vowels**, **The badge mix-up** or **All published lessons**. Each
choice includes the shared lessons, review audio, dictionary, reference
material, fonts, artwork and player. The three full recordings include all
published takes and timed transcripts. The size shown is the estimated
additional transfer. The storage figure is a browser estimate. Both can
differ from the actual space used.

Wait for **Ready offline**, then bookmark **Open offline library** in the same
browser profile. You can also open a specific saved lesson from Downloads.
Check **Verify downloads** and try the bookmark in airplane mode before a trip.
Use **Pause** to stop a transfer, or close the dialog. Open Downloads when
connected to resume a partial download, repair missing files or update a
saved edition. Reopen the library after an update to use the new player.

The browser can evict site data. Private windows may lose it when closed.
The browser's optional speech synthesis voices can require a connection.
Keep a separate progress backup using **Download progress**. Removing a
lesson in Downloads retains your progress, words, review history and files
needed by other saved lessons. Clearing site data in browser settings can
erase both progress and downloads.

## Scope and verification

This feature covers the published Japanese guest course. It does not offer
downloads on the sign-in or demo builds. Guest study stays in the existing
local journal. Reconnecting does not upload a guest's work to an account.
The separate portable build still works by opening its extracted
`index.html` directly. It does not register a worker.

* The build creates `travel.json` from the final guest files and any split
  media release. Content hashes identify files across lessons and versions.
  Browser-managed worker updates use the worker name from the new release.
* The first download registers a same-origin worker. Downloads use a
  dedicated Cache Storage namespace, separate from the disposable playback
  buffer. A single pointer selects verified content. An interrupted transfer
  keeps its own resumable record and leaves the last complete edition active.
* Normal guest visits try the network first. The `/?travel=1` bookmark
  prefers saved files. The worker handles only public course GETs and
  supports partial media requests. It never queues or replays user actions.
* Run `node --test tests/travel-*.test.mjs`, then `npm run build` and
  `npm run test:browser -- chromium --bundled-only`. The browser test uses
  a temporary profile, disconnects the loopback server and reopens the
  hosted course in a fresh tab. It checks playback, seeking, timed words,
  practice, review, reconnection and removal alongside the independent
  extracted-file test. The published smoke check uses a fresh guest profile.
* **Remove all** deletes only the offline cache and unregisters its worker.
  The normal guest URL remains the online entry point. If the saved library
  is unavailable, reconnect and open the normal URL to repair the download.
