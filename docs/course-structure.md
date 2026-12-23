# Aobane course structure

Use this page to find a lesson, add material and rebuild the player. The [interactive map](Aobane-course-structure.html) records the design agreed at [#1279](https://github.com/tyson-benson/language-learning/pull/1279). Open the downloaded HTML locally to search the original plan. It is a historical snapshot. The JSON sources and [production register](../production/ja-aobane/register.md) track the current plan and measured coverage.

## Find The badge mix-up

The session belongs to [B01](https://github.com/tyson-benson/language-learning/issues/6) and [B01-E01](https://github.com/tyson-benson/language-learning/issues/7). Opening `/?lesson=B01-E01-S009` or `/?lesson=badge-mix-up` starts its listening lesson. The practice has an independent bookmark. The bus exercise uses `/?lesson=B01-E03-S001`.

All source paths below start in [courses/ja/aobane](../courses/ja/aobane/).

| Look for | Open | What it owns |
| --- | --- | --- |
| Everyday Aobane, beginner | [paths/core/beginner.json](../courses/ja/aobane/paths/core/beginner.json) | Ordered arc IDs and time budget |
| A first week in Aobane | [arcs/ARC001.json](../courses/ja/aobane/arcs/ARC001.json) | Story focus and ordered module IDs |
| The bus to Aobane | [modules/B01/module.json](../courses/ja/aobane/modules/B01/module.json) | Theme, 1,200 minutes, checkpoint and ordered episode IDs |
| A voice at the station | [episodes/E01/episode.json](../courses/ja/aobane/modules/B01/episodes/E01/episode.json) | 240 minutes, original curriculum slot and session order |
| The badge mix-up | [sessions/S009/session.json](../courses/ja/aobane/modules/B01/episodes/E01/sessions/S009/session.json) | Goals, reference topics, speech style, playlist, cover and replay chapter |
| The station exchange | [chapters/C02.json](../courses/ja/aobane/modules/B01/episodes/E01/sessions/S009/chapters/C02.json) | Transcript, cues, slides, performances, revisions and timings |
| Desk handover | [practice.json](../courses/ja/aobane/modules/B01/episodes/E01/sessions/S009/practice.json) | Choices, cues, role play, feedback and recall |
| Review deck | [review.json](../courses/ja/aobane/modules/B01/episodes/E01/sessions/S009/review.json) | Stable card IDs and line references |
| Shared assets | [art.json](../courses/ja/aobane/shared/art.json) and [pronunciation.json](../courses/ja/aobane/shared/pronunciation.json) | Illustration IDs, shared pronunciation source and beat boundaries |

## Keep identity separate from sequence

- Use `courses/<language>/<course>/` for authoring. Keep language, speech locale and course ID distinct. The first course uses `ja`, `ja-JP` and `ja-aobane`. Register another course in the [catalogue](../web/catalog.js) following the [language guide](courses.md). The current compilers target Japanese.
- The four path names are `core`, `fandom`, `snow` and `love`. Each has `beginner`, `intermediate` and `advanced`. Order comes from the arrays in each file. Moving a module between arcs only changes membership. Its content directory and GitHub keys stay fixed.
- Allocate each permanent ID once. Preserve the existing module prefixes and zero padding. Use at least three digits for arc and session IDs and two for episode and chapter IDs. Local IDs such as `S009`, `C02`, `Q003`, `A004` and `R002` belong to their parent. Use the full session ID across files. Keep names and translations out of paths.
- The [alias table](../courses/ja/aobane/compat/v1-aliases.json) connects older lesson and session links to the 24 original playable sessions. Never reassign one. Current GitHub markers cover 212 module epics and 1,060 episodes. A session contributes evidence to its episode. The build does not publish issues.
- `sourceSlot` is the original one-based position in the curriculum, Ways comparisons and example references. Append new source slots and list the IDs in the intended story order. Set the independent checkpoint by its ID. Preserve existing target minutes when inserting material. Calculate available time separately.
- The [save reader](../web/shared/progress-ids.js) decodes [original slots](../web/courses/ja/aobane/legacy-slots.js) and adds identity information under the existing browser storage key. Keep those slot lists frozen. Bookmarks retain the delivery and record chapter, cue and offset. Practice retains activity and turn. Keep legacy reader lines, pilot card tuples and exercise line slots append-only until they have explicit IDs and matching recording mappings.

## Add material

1. For a new arc, allocate an unused ID, list it in one path and put the ordered module IDs in its arc file. The baseline is 47 arcs across 12 paths. Keep the original 3,900-hour allocation visible. Give extra material an explicit budget and update the scope tests and planning reports together.
2. To promote a module from the [outline registry](../courses/ja/aobane/registry/outlines.json), move its record to `modules/<ID>/module.json`. Replace the embedded episodes with their ordered IDs and write each record to `episodes/E##/episode.json`. Remove the registry entry. Keep every existing session ID in its episode. An original pilot can still come from its course script after promotion. Supply each playable session once. Keep the brief, examples and Ways comparisons in their original source slots.
3. Allocate a permanent ID such as `B01-E02-S002` and add it to the episode’s `sessions` array in teaching order. Create `modules/B01/episodes/E02/sessions/S002/` with `session.json`, `practice.json` and `review.json`. Set `id` to the full ID, omit `legacyKey` and choose a kind from the table below. Keep activity and review IDs stable through edits. The compiler derives the track and level from the path and checks any supplied parent IDs.
4. For a chaptered lesson, choose a unique lowercase audio slug and add `lesson:<slug>` pointing to the full session ID in the alias table. Supply the ordered chapters, timings, art keys, Foundation topics and Ways links. The canonical link opens the recording when present. Practice keeps a separate bookmark. Use `/?lesson=B01` for the original bus practice. The chaptered lesson opens at `/?lesson=right-bus` or `/?lesson=B01-E03-S001`.
5. Keep approved MP3 and WebP sources in Git LFS under [the course assets](../web/courses/ja/aobane/). Add a shared art key for each image. Reference recorded lines by clip ID. Update [word data, timing checks and production evidence](courses.md#produce-a-chaptered-listening-lesson) with the recordings. Chapter offsets and durations are seconds. Word and beat offsets are milliseconds. Each mix carries its own clock and the first 12 hexadecimal characters of its MP3 SHA-256.

| Kind | Example under B01 | Required content |
| --- | --- | --- |
| `station` | `E01/sessions/S004` | Provide the goal, coach, lines, beat pattern, reading and listening questions, speaking model, links and review prompts. Use `patternLine` for the zero-based line to play after the last beat. For multipart prompts, list the line indices in `speak.models` in speaking order and include the primary `speak.model` once. See [E04](../courses/ja/aobane/modules/B01/episodes/E04/sessions/S001/practice.json). |
| `sequence` | `E01/sessions/S009` | Provide the chaptered lesson and the ordered steps, answer hints, models, completion text and linked reviews. Reuse the existing practice types. |
| `scene` | `E03/sessions/S001` | Set `practice.ep` to the episode’s `sourceSlot`. Bind its phrase, listening, replies, model and cards in the shared recording data using its session ID. Set `audioRef` only to reuse a matching binding. Provide `way` and `topics` when the defaults for the episode or module do not fit. |

## Validate a publication

Run these commands from the repository root using Node 24 with Git LFS available. Commit the source, generated scripts and changed reports together. Review the time delta and playback before sign-off. The planner measures each session once and rolls up the unrounded times to episodes, modules and tracks. Leave measured sessions out of the supplemental ledger.

```sh
git lfs pull
npm ci --ignore-scripts
node tools/course-map.cjs write
node tools/sessions.cjs write
node production/ja-aobane/plan.cjs write
node tools/course-map.cjs check
node tools/sessions.cjs check
node production/ja-aobane/plan.cjs check
node --test
node infra/build-site.cjs
node infra/size.mjs dist/site
npx playwright install chromium
node tools/check-session-publishing.mjs
```

The [temporary course](../tests/session-fixture.cjs) adds a sequence and a scene in B01-E02 and a sequence alongside the FB01 pilot. Unit tests also add a second bus scene and a specialist station without audio. They compare the original [24 sessions and their exact times](../tests/public-sessions.cjs), confirm the register totals, reject missing or duplicate material and open a small French reader in isolation. The French example exercises catalogue separation only.

The [Chromium rehearsal](../tools/check-session-publishing.mjs) builds a separate site in a temporary folder. It checks Learn, Curriculum, direct links, package requests, linked words, practice, review grades and resume. It uses existing recordings for test purposes. The release job deploys only the main build. For a real publication, also check the newly recorded dialogue, captions, word timing, teaching order and saved progress on the intended track.

## What ships

The two compilers generate `course-map.js`, `session-index.js` and `packages/<session ID>.js` in the browser course. The offline copy uses classic scripts. The home screen reads duration summaries. Opening a long lesson loads its versioned package once per page, including the chapter timings and any practice sequence. Both the player and the production tools read the same session inventory. Additional sessions need no catalogue script entry. Review data stays available independently. Keep generated scripts in Git while direct launch from `web/` is supported.

[Azure publishing](../infra/README.md) deploys only `dist/site/`. With [Blob delivery configured](../infra/media-storage.md), the build stages MP3s and nested course WebPs in `dist/media/`. The publisher uploads missing revisions, verifies their bytes and browser access, then deploys the matching site. Old revisions stay available. Without the container URL the complete site remains bundled. Keep the site origin unchanged to retain browser progress.

## Conversion boundary

B01 has nine station sessions in E01 and one session each in E02 through E05. All 13 have eight audio chapters followed by practice. They contribute 1 h 45 min 32 s across the five episodes, which remain in production. Short station exercises and review data remain in the startup index. The other 14 playable pilots, curriculum prose, word guide, cast, Ways and Foundations still use existing course scripts. The shared controllers support multiple sessions per episode on the existing paths. A new exercise type still needs a renderer, progress rules and a timing model.

Before bulk production, split large dictionaries and media indexes by course or session and make verification incremental for unchanged media. Track both site bytes and file count. Per-module offline downloads and larger offline saves remain separate work.

For a failed release, redeploy the last verified site and matching media revisions at the same origin. The baseline before this change is [db868c2](https://github.com/tyson-benson/language-learning/commit/db868c242314adbec87112f0d9023596834e1edf). Keep guest data, aliases and media available. A previous release cannot open a newly introduced session, so save a backup before testing a downgrade with new progress.
