# Adding a language course

Choose a language tag for the teaching language and a permanent ID for the particular course. Two courses in the same language can use different casts, story worlds and progress records. A change to the title should leave the ID alone.

| Component | Responsibility |
| --- | --- |
| `web/catalog.js` | Trusted catalogue entries and the load order for each course |
| `web/index.html` and `web/shared/boot.js` | Select a registered course, load its assets and initialise the Angular shell |
| `web/shared/platform.js` | Cancel stale audio callbacks, play recordings and playlists, save progress per course, schedule reviews |
| `platform/studio.ts` | Typed course, progress, review, media and storage interfaces for the [learner dashboard](frontend-architecture.md) |
| `platform/aobane/adapter.ts` | Translate Japanese session IDs, bookmarks and player commands for the dashboard |
| `web/courses/ja/aobane/` | Japanese script, readings, track navigation, exercises, role-play, voice choices, artwork and fonts |
| `tests/` | Platform isolation, content checks, and interactive learning paths with simulated browser I/O |

## Register another language

1. Add a directory beneath `web/courses/<language>/<course>/`. For example, `zh/market/` and `fr/riverside/` can coexist with `ja/aobane/`. Use a more specific locale such as `zh-Hans-CN` for speech. The course decides how to render pinyin, furigana or other reading aids.
2. Include a local `mark.svg`, course CSS, lesson data, recordings and a controller. The final script supplies `startLearningCourse()`. Wire the course adapter into the Angular shell and route resolver. The current bridge uses the Aobane adapter, so another language needs its own mapping before registration. Let Angular render the navigation and screens.
3. Add an entry to the catalogue. This example describes a future course and should only be enabled once its assets are ready.

```js
{
  id: 'fr-riverside',
  language: 'fr',
  locale: 'fr-FR',
  title: 'Riverside',
  languageName: 'French',
  root: 'courses/fr/riverside/',
  styles: ['style.css'],
  scripts: ['lessons.js', 'app.js']
}
```

4. Open `/?course=fr-riverside`. Selecting a course reloads the shell and keeps its scripts separate. Unrecognised IDs fall back to the first registered course. Never turn a URL parameter into a script path.
5. Store durable data with `progressStore.load(freshState)` and `progressStore.save(state)`. Keep the Japanese legacy key on its own entry only. Use stable lesson and card IDs. The scheduler takes the current stage and a grade from 0 to 2. Again schedules ten minutes, Hard schedules one day and Good advances through 1, 3, 7, 14, 30 and 60 days.
6. Test navigation, recordings, review, refresh and a round trip through the language switcher. Add course-specific assertions next to the existing tests.

## Maintain the Japanese pilot

Start with the [file map, naming and build guide](course-structure.md).

The catalogue lists Aobane’s `content` scripts first. Keep those independent of the browser and generated study times. Both the web app and the [headless loader](../tools/course-reader.cjs) use the same [course reader](../web/courses/ja/aobane/reader.js) and package revisions. The browser adds course adapters and loads packages on demand. The production CLI reads all packages from disk. The measured word recordings live in `courses/ja/aobane/shared/word-recordings.json`.

- The [E01 session sources](../courses/ja/aobane/modules/B01/episodes/E01/sessions/) and `arrivals.js` handle the station route and its first eight sessions. A learner can replay a line slowly, use a transcript, take a speaking turn and schedule review. The vowel exercise uses five separated sounds from one take by Ren. Session six adds optional local background noise.
- The [S009 chapters and exercises](../courses/ja/aobane/modules/B01/episodes/E01/sessions/S009/) and `badge-desk.js` add session B01-09. Match a recording by its clip key and a station lesson by its `practice` key. Preserve activity IDs and turn order when editing a handover. The `measureSequence` function in [pilots.cjs](../production/ja-aobane/pilots.cjs) uses the same exercise sequence as the learner. Rebuild the [production register](../production/ja-aobane/README.md) after any required text, audio or route change.
- `scenes.js`, `special.js`, `love-scenes.js` and `openers.js` define playable scenes. Their order preserves saved progress from the original app. Append new scenes or supply a migration before changing their order. Add the new reference to the track and level mapping in `app.js`.
- `curriculum.js`, `modules.js` and `love-data.js` hold the wider plans and story chapters. The generated `course-map.js` reads narrative order, themes and pacing from the compiled manifests. The four Japanese tracks share a review deck.
- `recordings.js` maps stable character keys to approved ElevenLabs voices and stable line IDs to Japanese text and speakers. `lessonAudio` maps each exercise slot, alternate response and review card to its recording. A clip ID resolves to `audio/<id>.mp3`. Use the character key to select the correct voice, even when two people say the same words.
- Keep API keys, signed links, raw audition takes and learner recordings out of source control. Keep the bundled font licences with their font files. A new recording should be reviewed for correct names, pitch, pauses, readings and speaker continuity before replacing a selected performance.

## Plan an Everyday Aobane module

Give the learner a reason to read, listen and speak. Write a distinct situation with something at stake, a text they can consult, a reply they need to interpret and a practical outcome. Define the grammar, register and literacy goals. Include a short list of relevant Foundations topics for optional study.

Each core story arc contains five modules. Each module contains five episodes. Use the first four to introduce, practise and complicate a skill. In the fifth, change the setting and speaker, give the learner new information and assess an observable outcome. The sample sentence is a study aid. During a future independent assessment, let the learner attempt the task before revealing a model.

For example, the new café worker Chika compares a hiring promise with her shift roster. When clearing the display case early costs a sale, she starts recording when staff actually finish. Those records become evidence in the existing A07 late-bus negotiation. The learner then has to balance an unfamiliar bakery roster against childcare and staffing constraints.

| Level | Arcs | Modules | Hours per episode | Planned hours |
| --- | ---: | ---: | ---: | ---: |
| Beginner | 2 | 10 | 4 | 200 |
| Intermediate | 4 | 20 | 5 | 500 |
| Advanced | 8 | 40 | 5 | 1,000 |

Use the 25-hour breakdown in `modulePace` as a production estimate for intermediate and advanced modules. It includes guided instruction, independent practice, review and assessment across the five episodes. Split each episode into short sessions. Revisit earlier language with new speakers and gradually introduce overlapping replies, regional speech, implication and changes of register.

### Plan a specialist track

Keep the original hour targets. Allocate 25% more study time to an intermediate or advanced episode than to a beginner episode on that track. Divide each level’s hours by the time for five episodes to get the module count. For example, a 200-hour intermediate anime course at 2.5 hours per episode supports 16 modules. The activity mix scales with the module duration.

| Track | Level hours | Hours per episode | Modules | Story arcs |
| --- | --- | --- | --- | --- |
| Anime & gaming | 100 / 200 / 300 | 2 / 2.5 / 2.5 | 10 / 16 / 24 | 2 / 4 / 6 |
| Snow partnerships | 200 / 300 / 500 | 4 / 5 / 5 | 10 / 12 / 20 | 2 / 3 / 4 |
| The language of love | 100 / 200 / 300 | 2 / 2.5 / 2.5 | 10 / 16 / 24 | 2 / 4 / 6 |

Each specialist arc spans four or five modules. Give each module a primary theme for browsing, a reason to revisit an earlier skill and a distinct final task. Keep the tenth original module as each level’s finale.

### Measure a playable session

Follow the [production guide](../production/ja-aobane/README.md) to record required reading, audio, dialogue replay, practice and assigned review. Keep the time budget for commissioning separate from what the learner can complete. After changing lessons or signing off an episode, run `node production/ja-aobane/plan.cjs write` and commit the updated register and study times. The [B01 plan](../production/ja-aobane/B01.md) shows a worked session.

### Preserve lesson identity

1. Assign a permanent ID in the track’s data file and add its Foundations links in `foundation-links.js`. Keep existing IDs and episode positions stable because saved examples use `ex-<module ID>-<episode index>`.
2. Place each ID once in its track’s story arcs in [arcs](../courses/ja/aobane/arcs/) and store its theme on the module. Use `courseMap.byId` for lookups and `courseMap.paths` for navigation. The numeric badge follows story order. Old references such as FI04, SA04 and LA07 still identify their original pilots.
3. Append each new love scene to `chapters` in `love-data.js`. Keep existing slots and line positions unchanged. The reader uses `courseMap.readingOrder` to navigate scenes, while bookmarks and review keys such as `line-26-0` still use their original array slots.
4. Test a saved card from each track, a jump to a voiced pilot and a transition between an original scene and a newly inserted scene after editing the map.

## Produce a chaptered listening lesson

The first pilot is B01-01, Meet Ren. Keep dialogue, host commentary and practice separate so the learner can listen without starting an exercise. Use `Learning.playlist` in `web/shared/platform.js` for the transport and `podcast.js` in the course for the view. The chapter audio loads when the player opens. The lesson has a separate browser bookmark.

- Start with a listening goal. Play a complete scene with quiet ambience, then repeat each sentence with an English gloss. Break down the language in short chapters. Leave time for the learner to answer. End with the same dialogue without background sounds.
- Store each finished chapter mix under `lessons/<lesson-id>/` in Git LFS. Keep the original filename for Natural and use `-clear.mp3` and `-practice.mp3` for Clear and Sound it out. Use `-guided.mp3` for a teaching sequence that mixes deliveries. A chapter with only the hosts needs one file. Reserve the flat `audio/` directory for individual exercise lines.
- Share the chapter title, summary, transcript, readings and slide sequence across mixes. Keep one cue per spoken line or response window in the same order. Record each mix’s filename, duration, `audioRevision` and cue times in seconds against its own MP3 clock. Match slide changes by cue. Preserve the English recordings and the length of response windows as the Japanese timing changes.
- For this pilot Ellie uses ElevenLabs voice `F7xLLijIXWpIFRhdSpgr` and Tom uses `7vpHuImRrAohCnXor07P` with `eleven_v4`. Emi and Ren use the voice IDs in `recordings.js`. The station ambience was synthesised for the lesson. The MP3s are mono at 96 kbps except the two alternate chapter 8 recordings at 160 kbps. The player needs no runtime generation.
- In [B01-02](../production/ja-aobane/B01.md#b01-02--five-vowels), Ellie and Tom use the same voices as B01-01. Reuse Ren and Emi’s original exchange, its English glosses and the matching dialogue performances. Each isolated vowel uses a single recording from `intro-vowel-0` through `intro-vowel-4`. Give learners more space between sounds in Clear and Sound it out. Keep the vowel itself short. For new ticket shots, match the station handover illustration, preserve the cast and costumes, and check the handwritten sequence against `station.ticket`.
- [B01-03 through B01-08](../production/ja-aobane/B01.md) keep the guest list separate from the badges. Check the original station cast and desk before extending the scene. The four bus lessons continue from Ren’s map to the kerb. Preserve each driver's voice across the question, reply and replay. In E05 the learner asks first. Keep the models out of the opening challenge.
- In B01-09, Haru joins Emi and Ren. The Natural scene reuses their original station lines. The independently recorded Clear and Sound it out performances have local word timings and beat markers. The glossary still plays the individual exercise recordings. Ellie and Tom guide the interview at their usual pace. All 25 chapter files use mono MP3 at 80 kbps. Station ambience is synthesised only in chapter 2. See the [session and timing notes](../production/ja-aobane/B01.md).
- Follow the [performance notes and visual references](meet-ren.md) for this episode. Keep bracketed acting directions out of the learner transcript.
- Place WebP stills beside the chapter audio in Git LFS. Each chapter has its own `slides` list. Give each entry a start time in seconds (`at`), a [shared art key](../courses/ja/aobane/shared/art.json) (`art`) and a short visual description (`alt`). Begin at zero. Cut at a spoken cue when the subject, action or point of view changes. Hold one image across a Japanese sentence and its English gloss. Use the same sound and image for repeated dialogue when it helps recall.
- Check every spoken sentence against the transcript. Run `node --test` and check Git LFS before publishing. Try switching performances mid-line, looping a line, jumping via the transcript and returning to practice.

### Include a word guide with every audio lesson

Every Japanese line in a lesson needs authored word groups, English links and a clock for the recording the learner hears. The shared player supplies the controls, dictionary, transcript and bookmarks. See [Meet Ren](meet-ren.md) for a worked example.

1. For a station playlist use the `audio` section of `session.json` and add a lesson alias. The compiler derives the practice key. Short pilot dialogues still use [audio-lessons.js](../web/courses/ja/aobane/audio-lessons.js). Provide a chapter list, topic IDs and speech-style keys. The curriculum finds the lesson from this registration. For an exchange assembled from cast clips, use `dialogue` with one recorded turn per chapter. Only offer delivery choices when those performances exist.
2. Add a word record for each performance in [word-data.js](../web/courses/ja/aobane/word-data.js) or a data file loaded before it in the catalogue. Use `recording(clip,spec)` for standalone MP3s. Use `register(id,spec)` for chapter lines, with a pronunciation source `audio` containing a relative file, offset in seconds and word cuts in milliseconds. Keep the same key when reusing the same performance. Different speakers or deliveries need their own timing.
3. In `ja`, give each unit its surface form, Japanese role, kana, rōmaji, contextual meaning, usage and a note about readings, pronunciation or register. Keep useful constructions together. Preserve the original written sentence and its punctuation. In `en`, interleave literal text with pairs of English text and a zero-based Japanese unit index. Link by meaning even if English changes the order. Leave implied words unlinked. For a spoken English gloss give each unmatched spoken unit its own negative index. Use `glosses` keyed by scene if a shared performance needs a different translation.
4. Measure `cuts` as ordered pairs of start and end milliseconds from the beginning of a clip. Leave gaps for silence. For chapter audio, set `model` on each Japanese cue and `translation` on its English response. Supply cue-relative intervals in `takes` for each delivery, including spoken English. Use cue-specific `timings` when an edit moves an onset. Optional `beats` add kana guidance. English host sentences stay at line level. Give any embedded Japanese terms a `mentions` list in reading order so they can be inspected.
5. Include the introductory phrase, listening reply, model answer, second turn and any alternate replies when adding a pilot. Use the existing exercise renderer to keep the transcript hidden until requested. For station sessions, annotate every entry in `lines`. Never mark an exercise heard just because a learner played a dictionary sample.
6. Check short cuts by ear, including particles and connected speech. If a word is indistinct alone, `pronunciations` can point to a clearer occurrence from the same actor. Keep the original sentence clock. Run `node infra/word-audio.cjs` with FFmpeg after checking new or changed recordings. Commit the updated duration and fingerprint file with the word data. Run `node --test`. The tests check text, furigana, translation links, timing windows, audio revisions and coverage of every registered lesson and exercise branch. Check touch, keyboard, line loops and resume in the browser too.

### Directing voices across lessons

1. Start with a conversational read. For teachers, keep the usual pace, volume and distance from the microphone. Use a small inflection or pause for emphasis. Try a single light [audio tag](https://elevenlabs.io/blog/elevenlabs-audio-tags-list) only if the line needs it.
2. Give a character a reason to change delivery. A train passing might make someone raise their voice, or a last-minute change of platform might provoke surprise. Let ordinary introductions sound routine. Reserve stronger emotion for events in the story that support it.
3. Record each Japanese line in the same character voice at three levels of articulation. For Clear, try `[very slowly]` on each line. For Sound it out, try short phrase groups and listen for the beats within each group. For お名前は？, `[very slowly] [curious, rising intonation]` preserved the lift in Ren’s voice. Check that は still sounds like *wa*. Compare the spoken words as well as the pauses, then audition each take between its neighbours with the ambience in place.
4. Balance normal speech first. If a scene genuinely calls for a whisper, preserve its lower level relative to nearby speech and ease the background down if necessary. Avoid normalising an intentional whisper up to the level of an instruction. Check the finished mix on headphones and a phone speaker.
5. Reuse approved takes across the scene, translation, breakdown and replay. In Guided chapters, let the teaching point determine the order of the takes. Check the beat highlights against each Sound it out recording. Update cue times whenever the timing changes. Set each mix’s `audioRevision` to the first 12 hexadecimal characters of the finished MP3’s SHA-256 so browsers fetch the matching mix.

## Teach speech style in every episode

Treat the audience as part of the communicative task. Keep the dramatised dialogue intact. For every new episode, choose a specific contrast and teach it within the planned time. Give the learner a reason for changing how they speak. A friend may start using a name without さん, a workshop leader may address a guest, or a colleague may speak on behalf of the business.

| Level | What to practise | Evidence in the final task |
| --- | --- | --- |
| Beginner | Recognise familiar speech and start politely with someone new. Provide both kana readings. | Choose a suitable greeting, question or reply with a new person. |
| Intermediate | Rephrase the intent with a different listener, including how to wait, acknowledge and give the floor back. | Explain a change in wording and adapt a second turn to the reply. |
| Advanced | Track who acts, whose organisation is represented, and what an apparent change of distance achieves. | Handle a changed audience or explain a deliberate exception such as playful formality. |

In each planned podcast, put an optional **Same thought, different company** segment after the relevant explanation. Have the teachers name the new listener and point out one audible change. The actor should deliver each version naturally. Keep the segment independently replayable and preserve the original scene in both replays. The current Meet Ren player offers the comparison through its shelf, with no extra recorded chapter.

### Author a comparison

The track files named `ways-*.js` hold one list for each permanent module ID in original source-slot order. The first Japanese text and translation come from the episode. Each row holds a pair of style codes, two short context labels, an alternative Japanese line and a coaching note. For beginners and voiced pilots append the alternate kana first, followed by the original kana. Space the words and separate particles while retaining their spelling. For example, the particle は appears as は in kana and wa in rōmaji. Include the word boundaries even for lines that already use kana.

Use `c` for casual, `p` for everyday polite, `r` for respectful, `h` for humble, `f` for formal and `s` for a special context. These are teaching cues. Choose the most relevant feature of the line. They can overlap in actual speech. Never change the subject of an action to force a respectful or humble form. An alternate can change several words while keeping the same communicative intent.

Keep the original, alternate and any extra variants in stable positions. Base curriculum cards retain `ex-` IDs and existing reader lines retain `line-` IDs. New variants use `way:<key>:<position>`. The story comparison uses the zero-based line index in `ways-scenes.js`. Keep it out of role play until the learner can see both parts. Map the station sessions and podcast chapters to `Ways` keys, giving sound drills a separate application phrase. Use a matching speaker and recording for an existing performance. Never infer the speaker from text alone.

## Japanese Foundations

Foundations is shared across the four Japanese tracks. A topic is a short optional explanation with a reference sheet and recall practice. Keep the main narrative understandable without a visit. The reference catalogue does not contribute extra hours to story totals.

### Linking a story to a topic

1. Choose the concept that explains the current line. In Meet Ren chapter 5 the two topics are the polite ending です and the two beats of レン. A later lesson can use the same topic without creating a second copy.
2. Use stable topic IDs from the foundation data files. Give every module a short list in `foundationTopics`, and each voiced scene a more specific entry in `pilotTopics`. The reader uses the module's list. Each station session and podcast chapter has its own `topics` list in its JSON file.
3. Pass `practiceReferences(ids, key)` to the Angular practice links beside the teaching point. Keep the underlying lesson mounted. The shelf holds the original opener, scroll position and playback state even if the learner follows several related topics. Closing the shelf restores that state. The podcast continues from its paused media time. The story reader repeats the interrupted line. One-off samples and microphone recording stop when the shelf opens.

Use `foundation-conversation.js` to add response words and sound-symbolic language. Pair an expression with its context and supply a concrete English cue for recall. Use `conversationCues` for brief listen-and-reveal examples. In `conversation-links.js` link guides to relevant story moments, including a negotiation where a short acknowledgement might be mistaken for consent. The two types of listening checks are independent. Revealing a guide explanation leaves all scores untouched.

### Maintaining reference entries

Keep Japanese spelling, kana reading and English meaning in the first three positions of a row. Give phrases an explicit fourth value for word breaks and particles such as は pronounced wa. For individual words, the converter preserves spelling such as ou and uu. Long vowels also appear as ō and ū in phrase transcriptions. Keep the kana reading authoritative. Each example has the same format as a row.

Audio selection for reference entries uses a small list of approved recordings. Check pronunciation and register before expanding it. Unrecorded entries rely on a compatible Japanese system voice. Listening prompts should be checked on the target device.

A topic ID and the printed Japanese identify an entry in saved progress. Preserve both, or migrate old entries when renaming. Identical readings of a shared word can reuse an existing card. Different readings of 一日 need different prompts. A lookup never schedules review or records success. The learner adds cards explicitly, and each self-check records only the latest outcome for that skill and term. Learners assess their own spoken responses.

Run `node --test` to validate all links, readings and charts, separate homographs, review scheduling and return from the shelf. Also test a mobile viewport, keyboard dismissal, a chapter in Sound it out and an interrupted quiz.
