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
2. The [outline registry](../courses/ja/aobane/registry/outlines.json) holds 211 modules awaiting conversion. When a module enters production, move its record into `modules/<ID>/module.json`, replace embedded episodes with their ordered IDs and put each episode in `episodes/E##/episode.json`. Remove the old registry entry in that change. Move any existing playable pilot with it. Keep the brief, examples and Ways records in their original slots until the corresponding editor and player support their replacement.
3. For another station sequence, allocate the next unused session ID, for example `B01-E01-S010`. Add it to the episode where learners should see it and create `sessions/S010/`. Follow S009 for a two-turn sequence. Omit `legacyKey` for a new session, add the new audio slug as a `lesson:` alias, and supply real chapter, activity and review records. No startup script registration is needed. The [insertion test](../tests/sessions.test.js) uses temporary data and adds no learner content.
4. Keep approved MP3 and WebP sources in Git LFS under [the course assets](../web/courses/ja/aobane/). Add a shared art key for each image. Reference recorded lines by clip ID. Update [word data, timing checks and production evidence](courses.md#produce-a-chaptered-listening-lesson) with the recordings. Chapter offsets and durations are seconds. Word and beat offsets are milliseconds. Each mix carries its own clock and the first 12 hexadecimal characters of its MP3 SHA-256.
5. Run the following commands from the repository root using Node 24. Commit the source, generated scripts and changed reports together. Review the time delta, saved progress and actual playback before sign-off. Do not duplicate a measured session in the ledger.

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
```

## What ships

The two compilers generate `course-map.js`, `session-index.js` and `packages/<session ID>.js` in the browser course. The offline copy uses classic scripts. The home screen reads duration summaries. Opening either long lesson loads its package once, with chapter timings and the longer practice sequence where present. Review data stays available independently. Keep generated scripts in Git while direct launch from `web/` is supported.

[Azure publishing](../infra/README.md) deploys only `dist/site/`. With [Blob delivery configured](../infra/media-storage.md), the build stages MP3s and nested course WebPs in `dist/media/`. The publisher uploads missing revisions, verifies their bytes and browser access, then deploys the matching site. Old revisions stay available. Without the container URL the complete site remains bundled. Keep the site origin unchanged to retain browser progress.

## Conversion boundary

B01 has nine station sessions in E01 and one bus practice in E03. The original ten sessions still contribute 56 min 4 s. Production status is unchanged. Short station exercises and review data remain in the startup index. The other 14 playable pilots, curriculum prose, word guide, cast, Ways and Foundations still use existing course scripts. The current station controller handles B01-E01, and the scene adapter handles a single legacy pilot per module. Extend these adapters and the timing model when introducing a new activity type or route.

Before bulk production, test the next route on a specialist track and a second language, split large dictionaries and media indexes by course or session, and make verification incremental for unchanged media. Track both site bytes and file count. The original design also proposes per-module offline packages, dedicated alignment files and IndexedDB for larger saves. These remain follow-up work.
