# Producing Aobane Japanese

[Module board](https://github.com/users/tyson-benson/projects/4/views/1) · [Episode queue](https://github.com/users/tyson-benson/projects/4/views/2) · [Timing register](register.md) · [Complete backlog](backlog.csv) · [The bus to Aobane](B01.md) · [A key for the night](B02.md) · [Breakfast at Emi’s](B03.md) · [Across the bridge](B04.md) · [A free afternoon](B05.md) · [The rental counter](B06.md) · [When the snow comes](B07.md)

Start with [The bus to Aobane](https://github.com/tyson-benson/language-learning/issues/6). Finish one whole journey from hearing a name at the station to handling an unfamiliar driver's reply. Check how long it takes a beginner to do that independently. Use the result to plan the next production batch.

## Scope

One episode is a story problem with several short sessions. A session is a useful stopping point with a bookmark. A chapter is a seekable part of an audio lesson. A learner can finish a session in seven minutes and return to the same episode tomorrow.

| Track | Beginner | Intermediate | Advanced | Total hours | Modules | Episodes |
| --- | --- | --- | --- | ---: | ---: | ---: |
| Everyday Aobane | 10 × 20 h | 20 × 25 h | 40 × 25 h | 1,700 | 70 | 350 |
| Anime & gaming | 10 × 10 h | 16 × 12.5 h | 24 × 12.5 h | 600 | 50 | 250 |
| Snow partnerships | 10 × 20 h | 12 × 25 h | 20 × 25 h | 1,000 | 42 | 210 |
| Language of love | 10 × 10 h | 16 × 12.5 h | 24 × 12.5 h | 600 | 50 | 250 |
| **All four tracks** | **600 h** | **1,200 h** | **2,100 h** | **3,900** | **212** | **1,060** |

The 47 arcs span 12 track and level combinations. Each of the current modules has five episodes. Start with **4 / 5 / 5 hours** per episode in Everyday and Snow, **2 / 2.5 / 2.5 hours** in Anime and Love, in level order. Adjust the distribution around useful work. For scale, 3,900 hours would take 11,700 sessions averaging 20 minutes. Count shared prerequisite work once across the catalogue. A learner can take Everyday and just the specialisations they want.

## Production order

**Current writing queue · Everyday Aobane Beginner.** Follow B01 through B05 in *A first week in Aobane*, then B06 through B10 in *From guest to host*. Within a module follow E01 through E05 and the session order in the course map. Existing pilots are reference points. Fill the earlier gaps before continuing past them. The cross-track checks below can use the existing pilots while the story team stays with the beginner sequence.

Begin each session with the audio story. Give the learner a reason to listen, time to answer, and a clean replay. Then use the same language in a changed reading, listening or speaking task. Keep direct practice and resume links for returning learners. At each handoff record what the learner heard, who has met whom, which props are visible and what the next scene must resolve.

| Phase | Work | Evidence to proceed |
| --- | --- | --- |
| 1 · Establish the format | Start with [B01-E01](https://github.com/tyson-benson/language-learning/issues/7). Review the ninth session, [The badge mix-up](B01.md), then finish the episode and E02–E05. | A beginner reads unfamiliar signs, checks the destination, acts correctly on both answers and can return later for recall. Estimate, actual study time, production effort, recording cost and delivery size are recorded separately. |
| 2 · Check the range | Finish one representative episode in each of the other 11 track and level combinations. Reuse the pilots where they fit. Start with FB01-E01, SB01-E01 and LB01-E01. Test rapid fan talk, business register and emotional subtext. | The same player, word guide, comparison, assessment and timing rules work with more speakers, denser reading and subtle replies. Recheck media capacity before scaling. |
| 3 · Prove continuity | Finish B02–B05 to complete *A first week in Aobane*. The habit of checking a name becomes checking a reservation, an order, a direction and a plan. | A delayed task in B05 reuses earlier skills without restating the answers. Progress, bookmarks and review cards survive a track change. |
| 4 · Produce by arc | Complete beginner arcs in all four tracks, then intermediate, then advanced. Follow the [story order](../../web/courses/ja/aobane/course-map.js) within each path. Skip items already signed off. Keep one active module and at most two episodes in production per team. | Review the arc for plot, politeness, vocabulary recurrence and independent reading, listening and speaking. Reforecast delivery and time at every arc boundary. |
| 5 · Reconcile each level | Compare completed time with the original hours for that track and level. Record surplus, gaps and missing outcomes. | Every shortfall has a linked writing decision, every overrun has a revised guide, and all releases have evidence. |

At the end of the first module, forecast production hours and spend from actual work per released learner hour. Track scripts, Japanese review, unique minutes of voice generation including retakes, illustration, alignment, integration and QA separately. Compare projected expanded file count and bytes against [hosting checks](../../infra/README.md). Move large media behind stable URLs before hitting the site budget. Keep media in Git LFS and test the expanded checkout.

## Character continuity

Use the [illustrated cast index](cast/README.md) before storyboarding. Match the last scene and the speaker key to the relevant portrait, including when a character crosses tracks. Record the reference and any changes to wardrobe, props or relationships in the episode handoff. Keep these production sheets outside the learner package.

## Working in GitHub

Use the **Modules** board for the next module to start and **Episodes** for its grouped children. The project imports open issues from this repository. The two views use `has:sub-issues-progress` and `has:parent-issue` respectively. Other standalone work such as [speech grading](https://github.com/tyson-benson/language-learning/issues/3) stays outside both views. The filters express hierarchy, so narrow by title if other multi-issue projects join this repo.

1. Choose an epic in the [register](register.md), open the matching issue and move it to **In Progress**. Assign the author, record the Japanese and release reviewers, and link dependencies. Use the permanent key in PR titles. Order comes from the map, never from issue numbers.
2. Check off the **30 module tasks** and **32 tasks per episode** on the actual issues. Each brief includes its story, learning objectives, language and independent outcome. The [templates](checklists.json) and [six B01 previews](B01-drafts.md) show the full lists. Bookkeeping for a module and five children covers 190 checks.
3. Work through each episode in order. Mark tasks complete only with evidence. If a check genuinely does not apply, write why. Attach the review and tested preview before release. Keep the issue open until live verification. Use `Refs #7` on work in progress to avoid closing a live test early.
4. Record the learner route and sign-off in the repository. On the issue attach the time audit, changes, reviewer, pass or follow-up, live link and next story consequence. Close the child after the walkthrough. Close the parent only when the children, integration, checkpoint and duration review pass.
5. At each review look at **episodes accepted**, **estimated minutes playable**, **minutes in accepted episodes** and **independent task success** separately. A module with five closed scripts can still have a failed checkpoint or missing audio. The register calculates its release figures from review evidence in the ledger. GitHub checkbox edits never change learner time automatically.

For planning, filter the [CSV](backlog.csv) by Track, Level and Arc. Choose **Type = Episode** for totals. Module rows already include their children. Stage, target, estimate, remaining, overrun and release minutes are generated. Use the full-precision calculation for release decisions. GitHub holds assignments, checkboxes and live progress. Issue creation estimates are snapshots.

### Record progress as you produce

Do this for every production batch across all four tracks, even if an episode is still a draft. Repeat it after a review, deployment or correction. Use [B01 #6](https://github.com/tyson-benson/language-learning/issues/6) as a worked example.

1. Read the **live parent and affected episode issues**. Match their hidden `aobane` keys to the course map. Check the previous handoff and open tasks before producing the next session.
2. After [rebuilding the course and register](#authoring-and-verification), run the commands below with the relevant keys. They print Markdown offline. Use the figures to refresh the existing issue summaries and tables. Keep the target visible, count each playable session once and distinguish estimated first-pass time from observed learner time.
3. **Edit the affected episode issues and their parent on GitHub** in the same batch. Date the update, link the changes and tests, and describe the new audio, artwork, practice and story handoff. Check only tasks supported by evidence. Leave partial tasks open with the missing work and next action. If a correction invalidates a check, reopen it with the reason.
4. After deployment, add the successful run, verified live lesson links and any follow-up. Record learner trials and reviewer decisions separately. A published rehearsal still needs an independent learner result. Use the [ledger](ledger.json) for explicit sign-off.
5. Preserve issue markers, links, manual notes, task text and unrelated checks. Re-read before saving to catch concurrent edits, then verify the saved checkboxes, totals and links. Include the updated issue links in the handoff. If GitHub is unavailable, keep the proposed changes with the handoff and flag the outstanding edits.

```sh
node production/ja-aobane/plan.cjs progress B01
node production/ja-aobane/plan.cjs progress B01-E01
```

The reports use unrounded activity times and the release ledger. They never write to GitHub or infer checklist completion. Keep the `show` and `wave` templates for planning. Replacing an existing issue with a fresh template would erase its history.

## Estimating a learner's time

Use one successful pass through the assigned route, including its finite later recall work. Sum non-overlapping activities in milliseconds. The player still gives the exact duration of the chosen audio mix. The course guide includes time to read and respond.

| Activity | Initial calculation | Boundary |
| --- | --- | --- |
| Audio lesson | Sum the actual lengths of the default chapters, including the natural replay | Include bilingual dialogue, Ellie and Tom, guided examples, pauses and embedded response windows once. |
| Deliberate replay | One recorded Clear version of the scene | Keep hosts at normal speed. Count the separate dialogue only. No speed multiplier. If missing, leave a production gap. |
| Other audio | Measured duration of each assigned practice clip or shadowing interval | Include an intentional new exercise. Music, stills and simultaneous speech share one clock. |
| English reading | 220 words per minute | Include instructions, choices and required feedback. Exclude mirrored transcripts, controls and optional aids. |
| Japanese reading | 60, 120 or 200 characters per minute for beginner, intermediate or advanced | Count base text. Exclude duplicate furigana, rōmaji, punctuation and translations shown as aids. |
| Decisions and listening | 15 s per choice, plus 10 s to process a listening prompt | A listening choice takes the clip, processing and decision, with separate reading only for text the learner must read. |
| Speaking and retrieval | 30 s per free spoken turn, 10 s per short recall, 15 s per self-check | A timed role-play replaces allowances for the same turns. |
| Scheduled review | 12 s per explicitly assigned card encounter | Count each required encounter once where assigned. Exclude unlimited SRS, retries and waiting between days. |

English starts a little below the 238 wpm adult silent non-fiction mean reported by [Brysbaert (2019)](https://doi.org/10.1016/j.jml.2019.104047). Japanese rates and response allowances are initial design assumptions. [The timing model](timing.cjs) keeps them in one place. The pilot audit excludes optional reader visits, Foundations, dictionary use, alternate branches, unassigned replays, device narration, navigation and time away. For simultaneous work record a single interval covering the longer activity. If a passage becomes required later, charge for that one independent reading.

**Meet Ren** has 239.730 s of chapters, a 10.719 s Clear replay, 5.280 s of practice clips, 126 English words, 39 Japanese characters and 95 s of response time. That is 424.09 s, or **about 7 min**. The [Five vowels](B01.md#b01-02--five-vowels) session adds 195.785 s of audio and a 3.275 s Clear replay to its existing practice. The nine station sessions total **1 h 12 min 13 s**. The four bus lessons carry the same story through E02–E05. All 13 sessions together contribute **1 h 45 min 32 s** including additional Clear dialogue and practice. See the [module breakdown](B01.md) for the remaining work.

Round only after summing each session, episode, module, level or track independently. Use the nearest minute under 10 minutes, five minutes under one hour, 15 minutes under four hours, then 30 minutes. A positive session shows at least one minute. Keep full precision for differences. An outline has a target, a partial lesson has an available estimate and a completed lesson shows its own estimated time.

### Calibrate before commissioning the whole course

For B01 and each representative level, trial several different sessions with 5–10 learners at the intended level. With consent, time first passes by activity. Keep interruptions, optional replay, retries, assistance and open review separate. Exclude paused or hidden idle time and count continuous audio heard once. Record the median, the middle 50% and the number of observations. Keep an independent success measure for the final task. No telemetry or recording upload is enabled by this plan.

If the estimate misses median active time by more than 15% on multiple sessions, inspect the largest source of error. Validate a proposed change on different sessions, version the rates, rerun the register and record the effect. Never tune rates to make a target appear met.

### Decide how to fill a gap

Before the level is complete, forecast from finished episodes of the same type and the remaining session outlines. Flag missing competencies immediately. The automated decision waits for sign-off across the level. Compare its unrounded estimate with its own target. Extra hours in the anime track cannot fill a gap in a resort negotiation.

| Difference | Editorial action | Example for Everyday beginner |
| --- | --- | --- |
| At or above target | Keep useful material and publish the calculated guide. | 207 h delivered against 200 h stays 207 h. |
| Less than half an episode short | Add varied practice for a demonstrated difficulty. | 1 h for misheard bay changes across several sessions. |
| Half to under four episodes short | Add one or more self-contained episodes with new decisions. | 6 h for a missed connection and the last bus home. |
| At least four episodes short, below the arc threshold | Scope a new module with an independent outcome. | 20 h for a ferry cancellation and arranging another route. |
| At least 75% of an average arc short | Write a new linked arc, checking the gap again at each module. | 80 h could support four linked modules about helping a stranded visitor. |

These are commissioning rules. Check learning outcomes even when hours are met. Keep the approved baseline fixed. For a new session, extend the current episode. For a new episode or arc, issue a scope change with its own keys, dependencies, time budget and checkpoint. The map accepts ordered episode IDs with independent targets and an explicit checkpoint. Update baseline count and pacing tests alongside an approved expansion. Preserve the original five budgets, saved keys and final independent task. Place extra work through explicit story ordering, without renumbering existing learner progress.

## Authoring and verification

Follow the [source file map](../../docs/course-structure.md) and build the course scripts first. The time audit accepts a full session key such as `B01-E01-S009` or the existing alias `B01-09`.

Run from the repository root with Node 24. The [pilot adapter](pilots.cjs) inventories the current sessions from the catalogue, playlists and the measured clip manifest. Some on-screen instructions are mirrored in the adapter. Update those when the screens change. The [ledger](ledger.json) contains extra timed sessions and explicit release records. Use a unique session ID and one owner episode. For instance, `B01-01` is the existing *Meet Ren* session in `B01-E01`. The session named `B01` belongs to `B01-E03`.

```sh
node production/ja-aobane/plan.cjs summary
node production/ja-aobane/plan.cjs show B01-E01
node production/ja-aobane/plan.cjs audit B01-09
node production/ja-aobane/plan.cjs wave B01 | node production/ja-aobane/github.cjs
```

Use this shape for a new session in `sessions` only after it is playable. The values below illustrate the format. Replace them with measured inputs, ideally produced directly by the lesson adapter. A ledger entry alone cannot build a lesson or verify a media file.

```json
{
  "id": "B01-badge-check",
  "episode": "B01-E01",
  "title": "Which badge?",
  "activities": [
    {"id":"list","kind":"read","enWords":22,"jaChars":8},
    {"id":"interview","kind":"clip","ms":7200,"source":"badge-guest.mp3"},
    {"id":"hear","kind":"listen","count":1},
    {"id":"choose","kind":"mcq","count":1},
    {"id":"introduce","kind":"speak","count":1}
  ]
}
```

Use `audio`, `clear`, `clip`, `shadow` or `timed` with a positive integer `ms` and a traceable `source`. Other counted kinds are `reflect`, `recall` and `review`. Excluded rows can use `optional: true`. Keep activity IDs unique within a session. For each release put a record with non-empty `review` and `release` evidence links under the corresponding key in `episodes` or `modules`. An episode must include a session with both its main audio and Clear replay. A module needs all its children released. Editorial sign-off remains a human decision.

```sh
node tools/course-map.cjs write
node tools/sessions.cjs write
node production/ja-aobane/plan.cjs write
node production/ja-aobane/plan.cjs check
node --test
git lfs fsck --objects --pointers HEAD
node infra/build-site.cjs
node infra/size.mjs dist/site
```

Commit the generated register, backlog, B01 preview and learner labels with their inputs. CI checks for stale output. Only the small time labels ship in the web app. Planning files stay outside the site.

The [initial import](https://github.com/tyson-benson/language-learning/actions/runs/50413560140) runs on a dedicated operations branch. It inventories closed and open issues, preserves edited checklists, verifies native parents and checks all 1,272 keys. For a transient failure rerun that job after checking the log. Avoid parallel imports. Keep the hidden `aobane` marker in each issue intact. The offline preview command above makes no changes. For an approved later module, the same pipe with `--apply --project 4` on the final command uses an authenticated GitHub CLI with issue and project access. It checks existing keys first and leaves unrelated parents alone.
