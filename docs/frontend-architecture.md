# Migrating the learner studio to Angular

The shared header, footer, status notifications, Learn, Curriculum, Review, Progress, the player, interactive practice, the reference shelf, the story reader and the audio and reset dialogs share one Angular application. Hosted and extracted builds open Angular by default, including existing lesson and reference links. Keep the explicit classic route available through the [cutover rehearsal](architecture-delivery-plan.md#4-rehearse-the-cutover). Keep course data, review logic and the time-sensitive audio engine independent of the renderer. This lets [content production](https://github.com/users/tyson-benson/projects/4) continue while the [platform roadmap](https://github.com/tyson-benson/language-learning/issues/1281) progresses.

## Try the change

Follow [Run locally](../README.md#run-locally). Use the same hostname, port and browser profile throughout. Start a lesson from Learn. Return to Learn and resume, or switch tracks. Use **Download progress** to save a local snapshot. **Use classic view** on Learn restores the original screens and player. These actions share a single guest save.

| Address on the built site | Expected result |
| --- | --- |
| `/?view=classic` | Classic Learn screen. Angular loads only if you switch views or open the learner tools. |
| `/` or `/?view=dashboard` | Angular Learn with the next session and the current track’s audio and practice list. |
| `/#core/advanced` | The Advanced curriculum opens directly with its 40 modules. Expanding a module renders its episodes. |
| `/?lesson=B01-E01-S009` | The badge mix-up opens in Angular, using the saved chapter and delivery. |
| `/?lesson=B01-09` | Start or resume the 15-step badge desk practice. **Audio lesson** returns to the playlist. |
| `/?lesson=FB02` | Practise the anime club exchange, including a second reply and a self-assessment. |
| `/?lesson=FB01&reference=desu` | A reference opens over the exercise. Closing it returns to the same step. |
| `/?view=classic&lesson=meet-ren&reference=desu` | This link opens the topic and classic player together without downloading Angular. |
| `/?lesson=meet-ren&reference=desu` | The topic opens after the Angular player mounts. Closing it returns to the same recording. |
| `/?reference=hiragana` | Pair the scripts, listen to a sound or save it for review. |
| `/?lesson=FB02&reference=ways:FB02-2` | Compare three audiences. Follow a link into Foundations, then return to the comparison. |
| `/#love` | Select **Read the story** or **Continue reading**. Choose either role or play both parts of a recorded scene. |

The [navigation rules](../platform/navigation.ts) keep explicit view choices when changing courses and discard lesson and reference IDs from the previous course. The [course route resolver](../platform/aobane/routes.ts) looks up recording slugs, practice aliases, session IDs, track levels and references before requesting lesson data. The bundled disk build uses the same Angular entry point. Switching to classic explicitly reloads the same origin after flushing progress. A session that cannot save stays in its current view.

## Who owns what

| Component | Responsibility |
| --- | --- |
| [Catalogue](../web/catalog.js) and [boot](../web/shared/boot.js) | Select one trusted course, start its opted-in store and load data before the player. Adding a second registered course exposes the course picker. |
| [Aobane reader](../web/courses/ja/aobane/reader.js) and [Node loader](../tools/course-reader.cjs) | Read the same course data in the browser and the production planner. The planner can measure all 24 playable sessions without mounting a UI. The existing time report is unchanged. |
| [Studio interfaces and dashboard model](../platform/studio.ts) | Select a resume destination by permanent session ID, count completed sessions and ask for due cards at the supplied time. |
| [Japanese adapter](../platform/aobane/adapter.ts) | Convert aliases, legacy indices, bookmarks and chapter clocks to the shared model. Keep course-specific artwork and actions here. A new language supplies its own adapter. |
| [Bridge](../platform/bridge.ts) and [shell](../platform/shell.ts) | Load one Angular application for the selected view. Switch screens with a discriminated union. Ignore delayed loads after navigation and detach the player before opening practice. |
| [Shared controls](../platform/frame.ts) | Keep the same header, footer and notice across screen changes. The header opens Learn, navigation destinations, Kana, Foundations and Audio. The footer reports save health independently of temporary notifications. |
| [Dialog controls](../platform/controls.ts) and [dialog templates](../platform/dialog.html) | The course handles playback, saved speed and reset. The native dialog handles focus and Escape. |
| [Study screens](../platform/study.ts) and [feature lifecycle](../platform/shared/feature.ts) | Create a child view in the same application for Curriculum, Review or Progress. Keep the current component through a filter or card change. Destroy it on navigation. |
| [Practice](../platform/practice/practice.ts) and [shared exercise controls](../platform/practice/shared.ts) | Render [eight station sessions](../platform/practice/arrival.html), [the badge desk](../platform/practice/badge.html) and [15 pilots](../platform/practice/pilot.html) from typed inputs. The player and exercises use the same Angular word and settings components. |
| [Session services](../web/courses/ja/aobane/session-service.js) and [typed actions](../platform/aobane/sequence.ts) | Resolve turns, hints, support and completion, ignore stale audio callbacks, and apply [playback and review updates](../platform/aobane/session-progress.ts) to the current course save. |
| [Reference shelf](../platform/shelf/shelf.ts) and [shelf controller](../web/courses/ja/aobane/shelf.js) | Render the searchable library, 74 topic guides, two kana charts, cheat sheets, skill drills and 1,120 Ways comparisons. The native dialog, return control, audio pause and resume, scoring and review IDs stay shared. |
| [Story reader](../platform/reader/reader.html) and [story controller](../web/courses/ja/aobane/love.js) | Render all 50 scenes, role prompts, translation and reading aids. Follow the course map for story order. Keep saved slots and line card IDs stable when scenes move. |
| [Page adapter](../web/courses/ja/aobane/studio-pages.js) and [page types](../platform/pages.ts) | Read the current practice log, review queue or curriculum. Send actions back to the same course controllers. Filters, expanded modules and focus stay within each Angular screen. |
| [Angular player](../platform/player/player.html) and [typed inputs](../platform/player/model.ts) | Render the chapter list, playback controls, delivery choices, error states, reference links and practice action. Keep the transcript open and the learner’s keyboard focus in place as playback changes. |
| [Transcript model](../platform/player/script.ts) and [transcript rows](../platform/player/transcript.html) | Group translated lines with their Japanese source while retaining separate jump targets. Reuse rows and word buttons across playback updates. Rebuild the transcript when the recording changes. |
| [Shared word components](../platform/shared/words.ts) and [guide settings](../platform/shared/word-settings.html) | Render words, readings, punctuation, contextual glosses and sample sentences from structured parts. Each exercise and player has its own signal for example audio highlights. |
| [Word lookup card](../platform/shared/word-card.ts) | Render the selected word, readings, usage, part of speech and audio actions. The same component serves the player and practice. The guide measures the card after rendering, places it beside both highlighted words and returns focus on Escape. |
| [Audio controller](../web/courses/ja/aobane/podcast.js) and [word guide](../web/courses/ja/aobane/word-guide.js) | Both views share one playlist and bookmark writer. The media clock drives the slider and slides. Angular receives control changes and cue, beat or word boundaries. The shared controller keeps dictionary placement, pronunciation playback and saved preferences in sync. [Preloading](playback.md) prepares likely recordings. |
| [Course controller](../web/courses/ja/aobane/app.js) | Own navigation, practice, microphone, overlays and teardown. Save and close the current playlist while its controls are still mounted. |
| [Guest store](guest-store.md) and [events](learning-events.md) | Retain the v1 browser record as primary, mirror it to IndexedDB and journal selected transitions locally. Review schedules remain in the snapshot. [Restore](../platform/learner/panel.ts) verifies the selected backup, confirms the replacement and retains one undo copy. Account sync and full event capture remain separate. |
| [Profile editor](learner-profile.md) | Share settings and enrolment across the catalogue. Open the same editor from either built view. The [staging identity](identity.md) and [profile API](learner-api.md) are opt-in. |

The [build](../tools/build-shell.mjs) runs the Angular compiler in strict mode, links framework libraries and writes eight content-hashed scripts by default. The bridge is always present in the build. The dashboard script loads alongside course data on Angular visits and provides the shared runtime. The separate player script loads on lesson intent or direct entry. Study, practice, the shelf, the reader and the learner tools each load on first use. Opening the learner tools in classic mode loads Angular without switching the underlying view. The bundler derives the common imports from one linked ES module graph, then emits classic scripts that share that runtime. This preserves extracted ZIP delivery without a second copy of Angular. It adds a compiler, a linker, a lockfile and a browser check to maintain. Rebuild after source edits. The raw `web/` tree remains a classic authoring preview. Avoid using it on the same origin as a mirrored production save.

[Startup](../web/shared/boot.js) loads the Angular runtime, guest store and ordered course scripts in parallel. The bridge and catalogue revision must match before the course entry can write a save. Angular creates the single page root and owns hash changes, header, main outlet, footer, settings dialog host and status notifications for the full visit. A separate inert template contains the classic controls for explicit classic visits and the raw authoring preview. Only those visits bind the old navigation listeners.

Both views use the current navigation and save state and share a five-second notification timer. A replacement notice starts its own five seconds. Changes from another tab or the local mirror refresh save health without writing a new snapshot.

The [recording controls](../platform/practice/recording.ts) share an Angular signal scoped to one exercise. The [audio controller](../web/courses/ja/aobane/audio.js) owns permission requests, streams, the 45-second timer and temporary playback URLs for both views. Starting a reply, opening the reference shelf or opening audio settings cancels pending permission and finishes an active take. Only a successful take replaces a playable clip. Leaving the step invalidates callbacks and revokes the URL. Microphone data never enters learner storage.

The Angular badge desk sends typed choices and actions directly. The classic adapter decodes its button events into the same actions. Sequence scoring, turn resume and the final review handoff run without browser APIs. The service implementation remains an ordinary script so the raw course and portable build use exactly the same code. The [headless tests](../tests/practice-sequence.test.js) compile it under strict TypeScript without browser libraries, then use the production reader, scheduler and permanent ID mappings. The guest save format and recoverable local copy stay unchanged.

[The browser journey](../tools/check-badge-journey.mjs) starts at B01-E01-S009. It seeks a cue in the slow dialogue, reloads between two turns, completes the remaining steps, grades one of the two review cards and inspects a downloaded backup. The test reopens the original audio slug and checks that practice and review did not overwrite its paused bookmark.

The other practice controllers still own their attempts and scoring. [Arrivals](../web/courses/ja/aobane/arrivals.js) and [the badge sequence](../web/courses/ja/aobane/badge-desk.js) project the current task for both views. Pilot grading records the first answer and whether the learner used a transcript or completed the audio. Opening a shelf leaves the exercise mounted. Returning from the browser cache redraws the current step without scoring it again. If a feature fails to load or stalls for 15 seconds, the Angular shell offers **Try again** and **All lessons**. Retrying reuses the requested screen and its pending reference. New navigation invalidates that request, including any late callbacks. The reader retains the selected role and revealed lines on a back/forward cache restore. The guest record persists the scene and review cards across reloads.

The shelf mounts as a separate child view over the active screen. Each visit has its own host, so a late download cannot reopen a closed dialog or replace a newer one. In-place updates preserve the search caret and scroll position. Navigation creates fresh practice and transcript controls. The [Angular shelf dialog](../platform/shelf-dialog.ts) owns Escape, focus return and scroll restoration. A failed download offers retry inside the same dialog. The learner can still return to an unfinished question or a paused recording.

## Evidence and trade-offs

Run the browser checks in the [README](../README.md#test-and-extend) after a bundled build and again with [staged split media](../infra/README.md#build-and-inspect). The split test intercepts Blob URLs and serves local files, so it cannot certify a live Azure account. Run the renderer comparison after either build.

```sh
node tools/compare-dashboard.mjs chromium
node tools/compare-dashboard.mjs webkit
```

| Incremental script | Gzip bytes | Chromium median | WebKit median |
| --- | ---: | ---: | ---: |
| Shared bridge on built pages | 4,821 | Excluded | Excluded |
| Modular TypeScript control sample, test only | 948 | 43.0 ms | 23.0 ms |
| Angular shell with player, opening Learn | 110,560 | 250.7 ms | 253.0 ms |
| Curriculum, Review and Progress on first use | 7,835 | Excluded | Excluded |
| Practice on first use | 11,187 | Excluded | Excluded |
| Reference shelf on first use | 6,575 | Excluded | Excluded |
| Story reader on first use | 2,977 | Excluded | Excluded |

These historical measurements predate splitting the player from the dashboard. The timing sample ran alongside browser tests on a shared runner. Seven fresh browser contexts per view and engine used the same two-course fixture, local gzip server and 390 × 844 touch viewport. Time covers requesting the view script through mounting and forcing layout. Both views passed keyboard resume, review, active course, course change and offline status checks. Shared course loading, the bridge and real audio are excluded. The TypeScript sample implements only those controls. It is a lower bound for a simpler screen. These timings do not predict network or physical phone performance. See [separate audio measurements](playback.md) for the shared player.

The build limits the bridge to 16,000 compressed bytes, the dashboard to 115,000, the player to 10,000, study and shelf to 14,000 each, practice to 16,000, the reader to 6,000 and learner tools to 18,000. Learn may warm the player for the next recording and leaves the other five feature scripts unloaded. The browser journey checks which scripts load before and after a learner enters a feature.

## Visual regression checks

CI renders the [approved dual-view release](https://github.com/tyson-benson/language-learning/commit/e436e78a9f66fcc9e05d23aae20c4c5309f6e825) from a second checkout. A separate loopback origin serves that release's bundled assets. The candidate uses its own code, styles and staged media. The two sites share only the runner's browser and fonts. All 130 paired captures compare the candidate's Angular screens with the pinned classic screens. Four more compare the default Learn screen with the pinned Angular dashboard at 320, 390, 768 and 1280 pixels. A missing reference, wrong commit, dirty tracked sources, shared site directory, incomplete set or different pixels fails this run.

To reproduce the release comparison, build the candidate and put a clean checkout of the workflow's `VISUAL_REFERENCE` commit with expanded LFS files in `dist/reference`. Run `npm ci --ignore-scripts` and `npm run build` inside that checkout. From the repository root, run `npm run test:browser -- chromium --reference "$VISUAL_REFERENCE"` with that full commit ID. Set `KEEP_VISUAL=1` to retain PNG pairs under `dist/visual/chromium/`. The reference stays outside `dist/site/`. Change the pinned commit only after reviewing intentional visual differences. The local command without a reference compares the current two renderers.

CI also builds with bundled media and runs `npm run test:browser -- chromium --bundled-only` before the split-media build. This covers HTTP and a direct disk open separately. See [Angular playback measurements](playback.md) for the warmed and cold controls.

The original reference is the [pre-Angular course](https://github.com/tyson-benson/language-learning/tree/2fbe2b2bef6f4f36b3b1d9646d43ca851d10ff65/web). Before shared CSS corrections, all 18 screenshot pairs matched that version in Chromium and all 18 matched in WebKit. The comparison caught incorrect speaker artwork and an extra stroke on the play icon. The approved Learn dashboard keeps its distinct layout and shares the original track controls with Curriculum and Progress.

The two views now share intentional fixes. Track colours and heights stay consistent. Review filters form balanced rows. The Progress summary has space above the log and the Foundations chevron fits its button. In expanded modules the skills align, links have their own lines and saved examples are legible. The Love track centres the character in the mobile crop.

[The layout test](../tools/check-layout.mjs) compares the full built Angular and classic pages with the same guest fixture in separate contexts. Browser checks cover Progress with Ways and Foundations scores, revealed Review, collapsed Curriculum and expanded B01 at 320, 390, 768 and 1280 pixels. Review before reveal is checked at 390 and 1280. The test also checks overflow, track heights, spacing, skill labels and filter layout because a shared style regression can affect both views equally.

[The player checks](../tools/check-player.mjs) add 16 full-page comparisons and two dictionary card comparisons per engine. Each full-page capture waits for the current slide to decode and two consecutive frames to match within each view before comparing the views. The introduction and the slowed scene use all four widths. The dictionary settings, bilingual replay, guided examples and a short dialogue use 390 and 1280 pixels. With the original stylesheet on both sides, the original 14 matched the pre-Angular course in Chromium and WebKit. The shared fixes reserve caption space so the controls stay still, keep punctuation with the last Japanese word and fit the dictionary around the selected word in landscape. Tests check those behaviours separately from comparing screenshots.

The five playable audio lessons exercise all four tracks. The checks use real local recordings, seek to the same time in each view, check the current slide and compare the Japanese and English word highlights. They also cover chapter loops, clicking a transcript row, switching between recordings, saved position, returning from the shelf, a delayed or blocked Angular download and simulated back/forward cache restoration.

[Practice checks](../tools/check-practice.mjs) add 28 pairs per engine. They cover the station menu, beat and printed-name feedback, role changes, badge questions and models, pilot readings, wrong answers, transcripts, microphone denial and alternate replies. In the original 22-pair comparison, the unmodified prototype matched 12 of 22 in Chromium and 14 of 22 in WebKit. Applying only the shared 44-pixel action targets and Japanese punctuation grouping to the reference brought both to 22 of 22. Other assertions check keyboard focus on retry, direct links to references, progress across views, actual audio unlocks, interrupted package downloads, restored completions and deck counts.

[Shelf checks](../tools/check-shelf.mjs) cover 34 pairs per engine, including the bilingual charts, a loan sound, search, the colour table, a five-question drill and all three Ways modes. The 320 × 540 checks measure the selected sound and the revealed answer before a click can scroll them into view. They also check icon centring, the speaker orientation, keyboard focus, saved cards and retries after a failed or delayed download.

[Reader checks](../tools/check-reader.mjs) cover 12 pairs per engine across reading, bilingual, role and final-scene views. They test audio interruption, returning to a partially revealed role, sharing a review ID with Ways, restoring an unfinished scene, wrapping to the first unread scene and recovering from an unavailable script.

The [previous prototype](https://github.com/tyson-benson/language-learning/tree/ee2a7d6f6cfe02781b42f071aee6312ddccd1189/web) still used the original shelf and reader. Per engine, 12 of 12 reader and 30 of 34 shelf captures matched it byte for byte. The other four show the selected kana row and the corrected **Compare aloud** speaker at two widths each. All 100 original comparisons per engine must match the current classic view, which shares these fixes. Eight more compare the built profile and restore dialogs over Progress at the four standard widths. Historical comparisons skip these dialogs because the prototype predates them.

[Recording checks](../tools/check-recording.mjs) simulate permission and capture, use the browser’s native playback control with a silent WAV, check the 45-second cutoff and verify disposal on replacement and navigation. They cover empty takes, device errors, denied retries, interrupted permission requests and late grants. They never access a real microphone.

Run `npm run test:browser` and `npm run test:browser -- webkit`. GitHub runs the Chromium journey and the WebKit mobile checks. The default comparison requires matching PNG bytes within each engine. Differing pairs are written under `dist/visual/<engine>/`. Set `KEEP_VISUAL=1` to keep every pair locally. For a historical comparison, serve a separate checkout of the reference on loopback and set `PROTOTYPE_ORIGIN=http://127.0.0.1:8184/`. This reports differences for inspection, including intentional shared CSS changes. The built page still has to pass layout checks. Use a bundled build for historical checks.

The [shared controls checks](../tools/check-status.mjs) compare the header, footer and a visible notification at 390 and 1280 pixels. They also exercise notification replacement and expiry, a progress conflict between two tabs and protection of the newer save. The shell checks open Kana while the player loads, verify keyboard focus on return and simulate failed, stale and stalled downloads. A missing or incompatible storage bridge must leave the existing snapshot untouched.

The [dialog checks](../tools/check-dialogs.mjs) compare the audio settings, expanded cast and reset confirmation at 390 and 1280 pixels. Disposable guest saves cover both reset choices and the speed preference across reloads. A failed voice sample displays a status message in the open dialog. The [shell checks](../tools/check-shell.mjs) also cover the active navigation item and due count across a delayed start, review grading and retries.

The [recovery check](../tools/check-recovery.mjs) crosses from classic to the dashboard, checks for competing profile edits in a second tab, compares both directions of a save conflict, undoes a restore and recovers from two damaged copies. It checks both dialogs from 320 to 1280 pixels.

The [interactive journey](../tools/check-screens.mjs) saves and grades an expression, checks progress, opens the reference shelf and practice, follows a direct Advanced link, saves through Ways inside a filtered module and changes tracks to read a scene. Use touchscreen hardware for final checks of native controls, keyboard focus, font rendering and audio interruption.

The [mobile checks](../tools/check-mobile.mjs) use a touch viewport for playback, Kana interruption, transcript seeking, landscape layout and bookmark restoration. Chromium must record and replay a generated tone using its native recorder, then release the track and recording URL. WebKit runs this check when supported. The Linux WebKit build lacks `MediaRecorder`, so it checks the unavailable message and completion of both speaking turns without a recording. Both browsers also exercise permission changes and interruptions with a simulated recorder. These checks never access a microphone. Run just these checks with `npm run test:browser -- webkit --mobile-only` or substitute `chromium`.

## Rollout and recovery

1. Continue the [removal plan](architecture-delivery-plan.md#final-removal-of-the-classic-frontend) with the remaining word-guide, player and practice interactions, then rehearse old links, saves and rollback on the same origin. Physical microphone checks remain deferred.
2. For a comparison visit, open `?view=classic` or choose **Use classic view**. The hosted and disk defaults are Angular. A failed download never changes that choice.
3. If the root cannot start, **Reload** preserves the requested URL. Restore the complete matching build if the bridge or course scripts are missing. Keep the compatible storage layer and browser data intact during rollback.
