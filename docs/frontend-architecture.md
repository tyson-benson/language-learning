# Migrating the learner studio to Angular

Learn, Curriculum, Review and Progress now share one opt-in Angular application. Keep the classic route available while testing real devices and guest recovery. Keep course data, review logic and the time-sensitive audio engine independent of the renderer. This lets [content production](https://github.com/users/tyson-benson/projects/4) continue while the [platform roadmap](https://github.com/tyson-benson/language-learning/issues/1281) progresses.

## Try the change

Follow [Run locally](../README.md#run-locally). Use the same hostname, port and browser profile throughout. Open Learn, choose **Open learner dashboard**, then start a lesson. Return to Learn and resume, or switch tracks. Use **Download progress** to save a local snapshot. **Use classic view** on Learn restores the original navigation experience for all four screens. These actions share a single guest save.

| Address on the built site | Expected result |
| --- | --- |
| `/` or `/?view=classic` | Classic Learn screen. No Angular download. |
| `/?view=dashboard` | Angular Learn with the next session and the current track’s audio and practice list. |
| `/?view=dashboard#core/advanced` | The Advanced curriculum opens directly with its 40 modules. Expanding a module renders its episodes. |
| `/?view=dashboard&lesson=B01-E01-S009` | The badge mix-up opens in the existing player. Angular loads when returning to Learn. |
| `/?lesson=meet-ren&reference=desu` | Existing links still open the topic and audio lesson together. |

## Who owns what

| Component | Responsibility |
| --- | --- |
| [Catalogue](../web/catalog.js) and [boot](../web/shared/boot.js) | Select one trusted course, start its opted-in store and load data before the player. Adding a second registered course exposes the course picker. |
| [Aobane reader](../web/courses/ja/aobane/reader.js) and [Node loader](../tools/course-reader.cjs) | Read the same course data in the browser and the production planner. The planner can measure all 24 playable sessions without mounting a UI. The existing time report is unchanged. |
| [Studio interfaces and dashboard model](../platform/studio.ts) | Select a resume destination by permanent session ID, count completed sessions and ask for due cards at the supplied time. |
| [Japanese adapter](../platform/aobane/adapter.ts) | Convert aliases, legacy indices, bookmarks and chapter clocks to the shared model. Keep course-specific artwork and actions here. A new language supplies its own adapter. |
| [Bridge](../platform/bridge.ts) and [shell](../platform/shell.ts) | Load one Angular application on request. Switch pages with a discriminated union and detach the application and listeners while a lesson is open. |
| [Page adapter](../web/courses/ja/aobane/studio-pages.js) and [page types](../platform/pages.ts) | Read the current practice log, review queue or curriculum. Send actions back to the same course controllers. Filters, expanded modules and focus stay within each Angular screen. |
| [Player](../web/courses/ja/aobane/app.js) | Own navigation, practice, recording, overlays, playback and teardown. The dashboard never creates a second audio player. [Preloading](playback.md) prepares a bounded set of likely recordings. |
| [Guest store](guest-store.md) and [events](learning-events.md) | Retain the v1 browser record as primary, mirror it to IndexedDB and journal selected transitions locally. Review schedules remain in the snapshot. Account sync, restore UI and full event capture are future work. |

The [build](../tools/build-shell.mjs) runs the Angular compiler in strict mode, links framework libraries and bundles two classic scripts with content hashes. This preserves extracted ZIP delivery. It adds a compiler, a linker, a lockfile and a browser check to maintain. Rebuild after source edits. The raw `web/` tree remains a classic authoring preview. Avoid using it on the same origin as a mirrored production save.

## Evidence and trade-offs

Run the browser checks in the [README](../README.md#test-and-extend) after a bundled build and again with [staged split media](../infra/README.md#build-and-inspect). The split test intercepts Blob URLs and serves local files, so it cannot certify a live Azure account. Run the renderer comparison after either build.

```sh
node tools/compare-dashboard.mjs chromium
node tools/compare-dashboard.mjs webkit
```

| Incremental script | Gzip bytes | Chromium median | WebKit median |
| --- | ---: | ---: | ---: |
| Shared bridge on built pages | 4,223 | Excluded | Excluded |
| Modular TypeScript control sample, test only | 919 | 17.6 ms | 8.0 ms |
| Four-screen Angular shell, opening Learn | 114,015 | 88.3 ms | 161.0 ms |

Seven fresh browser contexts per view and engine used the same two-course fixture, local gzip server and 390 × 844 touch viewport. Time covers requesting the view script through mounting and forcing layout. Both views passed keyboard resume, review, active course, course change and offline status checks. Shared course loading, the bridge and real audio are excluded. The TypeScript sample implements only those controls. It is a lower bound for a simpler screen. These timings do not predict network or physical phone performance. See [separate audio measurements](playback.md) for the shared player.

The extra download is significant on a slow connection. Keep the initial bridge below 16,000 compressed bytes and the optional shell below 115,000. The build enforces both limits. Angular earns its place in the shared shell through typed templates, explicit dependencies and a common component lifecycle for future profile and sync screens. A small standalone screen is cheaper in plain TypeScript. Revisit the choice if the next screen duplicates state, complicates playback or requires a second progress writer.

## Visual regression checks

The original reference is the [pre-Angular course](https://github.com/tyson-benson/language-learning/tree/2fbe2b2bef6f4f36b3b1d9646d43ca851d10ff65/web). Before shared CSS corrections, all 18 screenshot pairs matched that version in Chromium and all 18 matched in WebKit. The comparison caught incorrect speaker artwork and an extra stroke on the play icon. The approved Learn dashboard keeps its distinct layout and shares the original track controls with Curriculum and Progress.

The two views now share intentional fixes. Track colours and heights stay consistent. Review filters form balanced rows. The Progress summary has space above the log and the Foundations chevron fits its button. In expanded modules the skills align, links have their own lines and saved examples are legible. The Love track centres the character in the mobile crop.

[The layout test](../tools/check-layout.mjs) compares the full built Angular and classic pages with the same guest fixture in separate contexts. Browser checks cover Progress with Ways and Foundations scores, revealed Review, collapsed Curriculum and expanded B01 at 320, 390, 768 and 1280 pixels. Review before reveal is checked at 390 and 1280. The test also checks overflow, track heights, spacing, skill labels and filter layout because a shared style regression can affect both views equally.

Run `npm run test:browser` and `npm run test:browser -- webkit`. GitHub runs the Chromium journey. The default comparison requires matching PNG bytes within each engine. Differing pairs are written under `dist/visual/<engine>/`. Set `KEEP_VISUAL=1` to keep every pair locally. For a historical comparison, serve a separate checkout of the reference on loopback and set `PROTOTYPE_ORIGIN=http://127.0.0.1:8184/`. This reports differences for inspection, including intentional shared CSS changes. The built page still has to pass layout checks. Use a bundled build for historical checks.

The [interactive journey](../tools/check-screens.mjs) saves and grades an expression, checks progress, opens the reference shelf and practice, follows a direct Advanced link, saves through Ways inside a filtered module and changes tracks to read a scene. Use touchscreen hardware for final checks of native controls, keyboard focus, font rendering and audio interruption.

## Rollout and recovery

1. Verify the dashboard on a physical phone, including microphone permission, interruption, seek, transcript, reconnect and focus return. Rehearse hosted media delivery before broader rollout.
2. Keep the four main screens on the same Angular shell. Split later components into on-demand bundles before exceeding the transfer budget. Preserve the offline ZIP entry point. Add account and sync status only after recovery works across devices.
3. Keep the player behind its existing adapter until audio, lesson packages, dictionary, slow recordings and checkpoints pass on both routes. Retire each old view only after parity and a release rehearsal. Preserve the original links and permanent IDs.
4. To disable the pilot, return to classic Learn with `?view=classic` and retain the current storage bridge. An unavailable dashboard falls back automatically. If the shared bridge itself is missing, the built page stops before writing progress. Restore the complete matching build. A historical writer cannot maintain the mirror revision, so avoid rolling back the storage layer separately or clearing browser data to fix a load failure.
