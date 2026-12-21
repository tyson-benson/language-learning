# Aobane architecture delivery plan

20 December 2026 · [Architecture epic #1281][epic] · Reviewed against [main at e436e78][base]

## Decision

**Make Angular the only learner interface before building signed-in progress into the UI.** First separate the course, playback, review and save operations that the current Angular screens still call through the original JavaScript application. Keep the current guest storage format during the interface cutover. Change the authoritative store in a separate release so each change can be reversed independently.

Use [The badge mix-up][badge], session `B01-E01-S009`, as the end-to-end test case. Use [The name on the sign, B01-E02](https://github.com/tyson-benson/language-learning/issues/8) to prove another episode can ship without a player edit. Story development, lesson QA and pilot recordings can continue throughout. Physical microphone testing is deferred and does not gate this sequence.

## Frontend removal

[PR #1313](https://github.com/tyson-benson/language-learning/pull/1313) switched every hosted and portable link to Angular. It passed 192 tests, 130 comparisons with the classic reference and four Learn comparisons. Old bookmarks still select the same course, track, lesson and reference. The only intentional Learn change was removal of the switch.

The removal release deletes the duplicate renderers, view flags, inline events and unused styles. Course data, recordings, exercise rules, guest storage, permanent IDs and link aliases stay compatible. The [build guard](../infra/check-frontend.cjs) checks the source and the packaged files. [Model tests](../tests/studio-harness.cjs) now drive the course through the same actions as the Angular components.

| Delivery | Angular cutover | After removal on CI |
| --- | ---: | ---: |
| Bundled site | 34.95 MB | 34.85 MB |
| Split site | 4.40 MB | 4.30 MB |

The [removal run](https://github.com/tyson-benson/language-learning/actions/runs/50616361456) verified both builds, all 134 visual comparisons, the rollback journey and [240 playback samples](playback.md#compiled-angular-results). It used a mobile viewport for WebKit. The timing sample predates the follow-up fix for keyboard focus on return from a reference.

Use [the last dual-view build](https://github.com/tyson-benson/language-learning/commit/c781b57d0737fcd96794c8b1c63428310f7b67d1) for the isolated rollback test. For a regression introduced by cleanup, [the verified Angular cutover](https://github.com/tyson-benson/language-learning/commit/a8744fdf059e0fa68592869d47b8fa61cafbf540) is the closest recovery point. The [release procedure](frontend-architecture.md#rollout-and-recovery) covers both. Keep the independent design reference pinned separately.

## Evidence at the original review

All 21 child issues were open at review. Several already have working implementations. Use the remaining acceptance checks to decide what to close.

| Area | Evidence on main | Remaining gap |
| --- | --- | --- |
| Angular and playback | [PR #1309][angular] made Angular the hosted default. [The release run][run] passed 179 tests, 130 Chromium image comparisons and touch journeys in Chromium and WebKit. | Classic still starts direct file opens and handles failed loads. The [timing harness][timing] still opens classic and calls global functions. |
| Course delivery | The production CLI and application share a course reader. The compiler supports inserting another sequence in the first episode. | [The compiler][compiler] restricts station and sequence sessions to B01-E01. [Curriculum and practice navigation][pages] still assume a fixed arrival episode and single scene lookup. |
| Guest progress | [The event contract][events] covers nine kinds of activity. Guest backup, conflict preview, restore and undo work. | [The guest writer][guest] derives only checkpoints, practice positions and completions. It writes localStorage before queuing the IndexedDB mirror. A crash can preserve the visible result without the event needed for sync. |
| Media | The release produced a 4.36 MB, 90-file site in the split test. The Azure publication used the bundled 34.92 MB, 299-file site, including 26.54 MB of MP3s. | The split figure excludes external media. Live Blob delivery, old-client compatibility, rollback and spend still need evidence. |
| Accounts | The [Functions API and staging template][api] and [Entra profile flow][identity] exist. | Production is guest-only. Staging saves profiles to Azure SQL. Study history stays on the device. |

## Work sequence

The numbers below give priority when one engineer is available. With parallel capacity, start the Blob rehearsal immediately and API staging as soon as the event contract is confirmed. The first two pull requests are detailed [below](#next-implementation).

| Order | Work | Evidence to move on |
| --- | --- | --- |
| 1 | Confirm the event contract [#1283][i1283], finish the service boundaries [#1284][i1284] and capture the Angular decision [#1288][i1288]. | One B01 session runs through typed services from deep link to resume. A headless test and the browser agree on IDs, review due dates, practice turn and audio position. Preserve the production timing calculation. |
| 2 | Finish Angular-only delivery using the removal plan below. Rerun [#1282][i1282] on the compiled application. | No classic UI in hosted or portable builds. Old links and saves work. Prove rollback with the same storage version. Compare cold and warm playback median, p95, bytes and requests for the podcast, exercise and slow take. |
| 3 | Generalise publishing [#1287][i1287] and finish the guest journal [#1286][i1286]. Both can start after step 1. Land the storage change after step 2. | Insert an E02 session without player changes. Replay a real attempt, grade and bookmark after an interruption. Retain the 24 existing playable sessions and the B01-E03-S001 bus scene mapping. |
| 4 | Complete isolated API staging [#1289][i1289], then exercise identity [#1290][i1290] and build durable SQL storage [#1291][i1291] in parallel. | Two learners sharing a browser stay isolated. One learner can keep two Japanese courses and another language separate. Restart the worker, repeat an event submission and rebuild the same state from SQL. Guest study survives an API outage. |
| 5 | Implement cross-device sync [#1292][i1292] after #1286, #1290 and #1291. Extend recovery [#1293][i1293] to the account. | Preview a guest import. Complete an offline review, interrupt upload, reconnect twice and resume on another browser. Verify identical due dates, attempts and active time. Test competing bookmarks, expired sessions, export, undo and deletion from a stale device. |
| 6 | Rehearse recovery and release [#1294][i1294] once #1285, #1287, #1292 and #1293 are demonstrated. | Restore a database backup in isolation, rebuild progress and honour later deletions. Move from an old B01 save through sign-in, offline study, device loss and E02 resume. Record restore time, possible data loss, operating cost and a go, limited-batch or hold decision. |
| 7 | Build the [dictionary #1295][i1295] → [skill-specific review #1296][i1296] → [retention and active time #1297][i1297] → [daily plan #1298][i1298]. | Save a sense in one track, encounter it in another, and explain why a skill is due in a five-minute session. Preserve original review history when changing schedulers. |
| 8 | Add [authored revision stories #1302][i1302] after the daily plan. Separately use [speech pilot #3][pilot] and #1294 to inform [private speech feedback #1300][i1300], then [branching conversation #1301][i1301]. | Revision stories can ship independently of speech assessment. Retain guided practice, explicit upload consent and an ungraded path. |

**Start two independent rehearsals early.** For [#1285][i1285], test public course media on Blob with the existing site origin, immutable URLs, seeking, CORS, cache behaviour, cost alerts and a rehearsed return to bundled media. Keep learner data private. For #1289, measure staging latency and spend, verify outages and rehearse API rollback. Schedule each live cutover separately from frontend removal.

**Travel downloads [#1299][i1299] can start once #1282, #1285, #1287 and #1292 are proven.** Run this alongside personalisation. Verify an episode opens from a cold offline start with its recordings, timed words, art and references. Removing it must preserve progress. A portable file build and a hosted offline download are separate capabilities.

**Content expansion follows the epic.** Continue writing and QA now. Consider small recording batches after #1282–#1287 are verified. Prefer broad production after the #1294 rehearsal. The Angular decision alone does not demonstrate readiness for bulk recording.

## Final removal of the classic frontend

This is the original five-step acceptance plan for the cutover and deletion. The [status above](#frontend-removal) records the implementation. Keep these checks separate from the [pilot decision #1288][i1288].

### 1. Preserve independent regression evidence

- Pin the last approved dual-view revision and its browser, fonts, fixtures and screenshot settings. Capture the existing 130 comparisons as independent references, plus the approved Angular Learn dashboard at 320, 390, 768 and 1280 pixels. Store the reference outside the site artifact. Fail comparisons if the reference is missing or both sides point at the candidate.
- Add explicit browser runs for bundled HTTP, direct `file:` startup and staged split media. The [workflow][workflow] must execute the [file journey][checks] before rebuilding with split media. Keep file testing automated. Use Azure for manual previews.
- Move the playback benchmark to the compiled site and use learner controls instead of global course functions. Preserve focus, keyboard, touch, transcript seek, dictionary, simulated recording, audio interruption and saved-progress checks.

### 2. Extract the behaviour that must survive deletion

- Trace the [catalogue][catalogue] and [boot sequence][boot] through `app.js`, `studio-pages.js` and [the Aobane adapter][adapter]. Give typed services ownership of route resolution, package loading, playback and recording teardown, practice scoring, review scheduling and progress writes. Keep Japanese-specific mappings in the adapter.
- Start with B01-E01-S009. Exercise a deep link, slow take, transcript seek, a practice turn, a review grade, exit and reload. Assert one player, one set of listeners and one recorded decision per action. Opening a reference must interrupt and resume the existing player.
- Keep data-only course scripts, JSON, permanent IDs, aliases, the shared timing reader, MP3s, word alignments, CSS and reusable media code. A plain JavaScript data file or audio engine does not constitute a second frontend.

### 3. Give Angular sole control of the interface

- Move startup and navigation into a single Angular root. Replace the [frame swap][frame], duplicate header listeners, course picker, footer and notification handover. Retain accessible landmarks and one live region per message.
- Move loading, retry and return controls from `packages.js`, the outer shelf dialog and focus handling from `shelf.js`, and residual word-guide, player, practice and reader DOM interactions into Angular. Keep feature downloads lazy.
- Replace the [bridge's automatic classic fallback][bridge] with a recovery screen after the existing 15-second timeout or a download error. If a feature fails, offer retry and return to Learn. If the root cannot start, show a minimal static reload message. If the storage bridge is missing or incompatible, block writes. A late script must never replace a newer page or restart audio.

### 4. Rehearse the cutover

- Build an Angular-only candidate for both hosted and extracted use. Replace the raw `web/` authoring preview with a compiled preview. Preserve direct disk use without requiring a server. Keep old `?view=classic` and `?view=dashboard` links working as aliases to Angular, including course, lesson, reference and track hash. Check `?view=classic&lesson=meet-ren&reference=desu`, `?lesson=B01-09` and `#core/advanced` explicitly.
- Save progress on the last compatible dual-view build, open the candidate on the same origin, advance a turn and grade a card. Redeploy the previous compatible artifact, verify both changes, then return to Angular and verify again. Include conflict, damaged-save, undo, failed script and cached-tab cases.
- Keep the previous tested deployment and its media available outside the active site. Roll back the release if progress, navigation, audio or startup regresses. Do not clear browser data. After a storage format change, use only a rollback build that understands that format.

### 5. Delete and verify

- Delete duplicate page templates, inline handlers, classic-only styles, view selectors and toggles, the two-way frame swap, classic fallback callbacks, unused entry scripts and obsolete comparison branches. Remove dependencies from the catalogue and build. Keep legacy **data** readers and alias tests.
- Inspect source and the packaged site. [The site builder][builder] copies files recursively, so unreachable scripts may still ship. Fail CI if removed UI assets, classic routes or view controls return, or if the Angular build can compare itself to itself.
- Verify the live Azure homepage, old bookmarked URLs, B01 listening and practice, saved review dates, backup and restore. Record browser results, before/after site size, rollback revision and the removal decision in the epic. Retire the temporary release fallback only after those checks pass.

## Next implementation

The [publishing rehearsal](course-structure.md#validate-a-publication) covers [#1287][i1287] with temporary core and specialist sessions, separate practice bookmarks, register totals and an isolated second-language reader. It leaves the public course and guest storage format unchanged. The rehearsal does not publish new learner content.

The [guest journal](guest-store.md) implements [#1286][i1286] in a separate release. The rehearsal covers an interrupted commit, an offline reload with available course files, a renamed lesson, a real review and the older player’s local-only rollback. The existing course remains usable without any account service.

The [first hosted API release](learner-api.md#first-hosted-rehearsal) for [#1289][i1289] passed with profiles disabled. The [manual publisher](../.github/workflows/learner-api.yml) can publish to the staging Function App from main. Checks run without Azure credentials. The public studio remains guest-only.

For [#1290][i1290], [the profile release](https://github.com/tyson-benson/language-learning/actions/runs/50695402058) passed all 134 visual comparisons and opened a saved B01 lesson on Azure. [The browser rehearsal](https://github.com/tyson-benson/language-learning/actions/runs/50694903064) covered two simulated accounts, two Japanese courses and a Chinese course, including expiry and a stale update. Only Aobane ships in the learner catalogue. The [staging studio](identity.md#create-a-staging-learner) now supports External ID registration, sign-in and profile persistence. Provider recovery and shared-browser isolation still need live verification.

The [milestone 2 recovery rehearsal](recovery-rehearsal.md) records the current release recommendation, recovery objectives and evidence still needed for [#1294][i1294].

For [#1290][i1290] and [#1293][i1293], a learner can select a verified guest lesson as a profile bookmark and [move profile settings and enrolments](learner-profile.md#profile-backup) with a preview and undo. The profile file and guest course backup are separate. Remaining work includes portable account activity and vocabulary, full progress sync, deletion and hosted recovery.

For [#1291][i1291], the [SQL migrations](../database/README.md) cover profiles, devices, immutable events, indexed reads and snapshot recovery. The [LocalDB rehearsal](learner-storage.md#evidence-and-next-work) compared full and incremental replay over three years of activity. The [staging deployment](learner-storage.md#deployment-decision) runs migration 001 and limits the worker to the profile procedure. [Developer access](../database/workstation.md) uses a separate workforce identity. Journal writes remain local.

For [#1292][i1292], the [device sync rehearsal](device-sync.md) simulates two learners and multiple devices. It covers offline reviews, retries, account isolation and explicit guest import in one tab. An opt-in saved rehearsal keeps the two sample queues separate from guest data, checks restart recovery after a lost reply, and rejects stale tabs after a reset. Profiles and guest imports remain temporary. A separate browser test copies real lesson events to a private replica, interrupts an upload and checks recovery in a new profile. A [local SQL integration test](device-sync.md#recover-through-the-local-sql-api) exercises the browser client with simulated bearer identities, a verified guest baseline and permanent device retirement. The local API [validates course IDs and revisions](device-sync.md#check-uploaded-content-against-the-course). The [reset rehearsal](../database/README.md#004--account-wide-study-reset) covers offline devices and an isolated LocalDB restore. The browser proves possession of a saved device key. [Temporary sessions](../database/README.md#006--shared-device-sessions) work across independent local handlers. A separate database on the same LocalDB instance preserves reset and device retirement receipts across restoration of the learner database. The [optional account history build](identity.md#optional-study-history-build) connects a saved enrolment to a separate progress view, including a confirmed guest copy. [The Function](learner-api.md#study-history) checks pinned course releases and uses an empty-by-default SQL role. The [account player rehearsal](device-sync.md#resume-account-study-in-the-player) resumes an authored practice turn and restores scheduled reviews in a fresh browser. The local SQL check covers native account writes and retries after a lost reply. Next verify delegated consent, multi-instance hosting and recovery of resets, revocations and later work after a hosted restore. Keep hosted uploads off.

Review the [compiled playback measurements](playback.md#compiled-angular-results) against [#1282][i1282]. Confirm the service boundaries for [#1284][i1284] and document the remaining trade-offs for [#1288][i1288].

[epic]: https://github.com/tyson-benson/language-learning/issues/1281
[base]: https://github.com/tyson-benson/language-learning/tree/e436e78a9f66fcc9e05d23aae20c4c5309f6e825
[angular]: https://github.com/tyson-benson/language-learning/pull/1309
[badge]: https://github.com/tyson-benson/language-learning/blob/e436e78a9f66fcc9e05d23aae20c4c5309f6e825/courses/ja/aobane/modules/B01/episodes/E01/sessions/S009/session.json
[run]: https://github.com/tyson-benson/language-learning/actions/runs/50591050923
[pilot]: https://github.com/tyson-benson/language-learning/issues/3
[i1282]: https://github.com/tyson-benson/language-learning/issues/1282
[i1283]: https://github.com/tyson-benson/language-learning/issues/1283
[i1284]: https://github.com/tyson-benson/language-learning/issues/1284
[i1285]: https://github.com/tyson-benson/language-learning/issues/1285
[i1286]: https://github.com/tyson-benson/language-learning/issues/1286
[i1287]: https://github.com/tyson-benson/language-learning/issues/1287
[i1288]: https://github.com/tyson-benson/language-learning/issues/1288
[i1289]: https://github.com/tyson-benson/language-learning/issues/1289
[i1290]: https://github.com/tyson-benson/language-learning/issues/1290
[i1291]: https://github.com/tyson-benson/language-learning/issues/1291
[i1292]: https://github.com/tyson-benson/language-learning/issues/1292
[i1293]: https://github.com/tyson-benson/language-learning/issues/1293
[i1294]: https://github.com/tyson-benson/language-learning/issues/1294
[i1295]: https://github.com/tyson-benson/language-learning/issues/1295
[i1296]: https://github.com/tyson-benson/language-learning/issues/1296
[i1297]: https://github.com/tyson-benson/language-learning/issues/1297
[i1298]: https://github.com/tyson-benson/language-learning/issues/1298
[i1299]: https://github.com/tyson-benson/language-learning/issues/1299
[i1300]: https://github.com/tyson-benson/language-learning/issues/1300
[i1301]: https://github.com/tyson-benson/language-learning/issues/1301
[i1302]: https://github.com/tyson-benson/language-learning/issues/1302
[timing]: https://github.com/tyson-benson/language-learning/blob/e436e78a9f66fcc9e05d23aae20c4c5309f6e825/tools/check-playback.mjs
[compiler]: https://github.com/tyson-benson/language-learning/blob/e436e78a9f66fcc9e05d23aae20c4c5309f6e825/tools/sessions.cjs
[pages]: https://github.com/tyson-benson/language-learning/blob/e436e78a9f66fcc9e05d23aae20c4c5309f6e825/web/courses/ja/aobane/studio-pages.js
[events]: https://github.com/tyson-benson/language-learning/blob/e436e78a9f66fcc9e05d23aae20c4c5309f6e825/platform/learning-events.ts
[guest]: https://github.com/tyson-benson/language-learning/blob/e436e78a9f66fcc9e05d23aae20c4c5309f6e825/platform/guest-store.ts
[api]: https://github.com/tyson-benson/language-learning/blob/e436e78a9f66fcc9e05d23aae20c4c5309f6e825/infra/api/README.md
[identity]: https://github.com/tyson-benson/language-learning/blob/e436e78a9f66fcc9e05d23aae20c4c5309f6e825/docs/identity.md
[workflow]: https://github.com/tyson-benson/language-learning/blob/e436e78a9f66fcc9e05d23aae20c4c5309f6e825/.github/workflows/azure-static-web-apps.yml
[checks]: https://github.com/tyson-benson/language-learning/blob/e436e78a9f66fcc9e05d23aae20c4c5309f6e825/tools/check-shell.mjs
[catalogue]: https://github.com/tyson-benson/language-learning/blob/e436e78a9f66fcc9e05d23aae20c4c5309f6e825/web/catalog.js
[boot]: https://github.com/tyson-benson/language-learning/blob/e436e78a9f66fcc9e05d23aae20c4c5309f6e825/web/shared/boot.js
[adapter]: https://github.com/tyson-benson/language-learning/blob/e436e78a9f66fcc9e05d23aae20c4c5309f6e825/platform/aobane/adapter.ts
[frame]: https://github.com/tyson-benson/language-learning/blob/e436e78a9f66fcc9e05d23aae20c4c5309f6e825/platform/frame.ts
[bridge]: https://github.com/tyson-benson/language-learning/blob/e436e78a9f66fcc9e05d23aae20c4c5309f6e825/platform/bridge.ts
[builder]: https://github.com/tyson-benson/language-learning/blob/e436e78a9f66fcc9e05d23aae20c4c5309f6e825/infra/build-site.cjs
