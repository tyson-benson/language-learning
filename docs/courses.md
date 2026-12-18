# Adding a language course

Choose a language tag for the teaching language and a permanent ID for the particular course. Two courses in the same language can use different casts, story worlds and progress records. A change to the title should leave the ID alone.

| Component | Responsibility |
| --- | --- |
| `web/catalog.js` | Trusted catalogue entries and the load order for each course |
| `web/index.html` and `web/shared/boot.js` | Select a registered course, load its styles and scripts, and display the language switcher when there are multiple entries |
| `web/shared/platform.js` | Cancel stale audio callbacks, play at normal or slower speed, save progress per course, schedule reviews |
| `web/courses/ja/aobane/` | Japanese script, readings, track navigation, exercises, role-play, voice choices, artwork and fonts |
| `tests/` | Platform isolation, content checks, and interactive learning paths with simulated browser I/O |

## Register another language

1. Add a directory beneath `web/courses/<language>/<course>/`. For example, `zh/market/` and `fr/riverside/` can coexist with `ja/aobane/`. Use a more specific locale such as `zh-Hans-CN` for speech. The course decides how to render pinyin, furigana or other reading aids.
2. Include a local `mark.svg`, course CSS, lesson data, recordings and a controller. The controller renders into `#app`, populates `#nav`, exposes `go('learn')` and `settings()`, and opens the first lesson list. The shell supplies `course`, `progressStore` and `Learning`. It loads only one course per page. Use independent scripts or copy the relevant model from Aobane. Japanese-specific navigation and activities live in its directory.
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

- `arrival-data.js` and `arrivals.js` implement the eight B01 sessions. A learner can replay a line slowly, use a transcript, take a speaking turn and schedule review. The vowel exercise uses five separated sounds from one take by Ren. Session six adds optional local background noise.
- `scenes.js`, `special.js`, `love.js` and `openers.js` define playable scenes. Their order preserves saved progress from the original app. Append new scenes or supply a migration before changing their order. Add the new reference to the track and level mapping in `app.js`.
- `curriculum.js`, `modules.js` and `love-data.js` hold the wider plans and story chapters. The four Japanese tracks share a review deck.
- `recordings.js` maps stable character keys to approved ElevenLabs voices and stable line IDs to Japanese text and speakers. `lessonAudio` maps each exercise slot, alternate response and review card to its recording. A clip ID resolves to `audio/<id>.mp3`. Use the character key to select the correct voice, even when two people say the same words.
- Keep API keys, signed links, raw audition takes and learner recordings out of source control. Keep the bundled font licences with their font files. A new recording should be reviewed for correct names, pitch, pauses, readings and speaker continuity before replacing a selected performance.

## Produce a chaptered listening lesson

The first pilot is B01-01, Meet Ren. Keep dialogue, host commentary and practice separate so the learner can listen without starting an exercise. Use `Learning.playlist` in `web/shared/platform.js` for the transport and `podcast.js` in the course for the view. The chapter audio loads when the player opens. The lesson has a separate browser bookmark.

- Store one finished MP3 per chapter under `lessons/<lesson-id>/`. The flat `audio/` directory is for individual exercise lines. Include chapter number, title, duration in seconds, summary, and timed cues as in `meet-ren.js`. Cue times are measured at natural speed. Each cue has a speaker and text, plus a reading for Japanese dialogue.
- Start with a listening goal. Play a complete scene with quiet ambience, then repeat each sentence with an English gloss. Break down the language in short chapters. Leave time for the learner to answer. End with the same dialogue dry so the speed control can slow the voices without slowing the sound effects.
- For this pilot Ellie uses ElevenLabs voice `F7xLLijIXWpIFRhdSpgr` and Tom uses `7vpHuImRrAohCnXor07P` with `eleven_v4`. Emi and Ren use the voice IDs in `recordings.js`. Keep a clear rising question for お名前は？ (`intro-11`) and retain isolated pronunciation models for the second examples of レンです (`intro-6`) and えみです (`intro-7`). The station ambience was synthesised for the lesson. The published mixes are mono 96 kbps, with no runtime generation.
- Follow the [performance notes and visual references](meet-ren.md) for this episode. Keep bracketed acting directions out of the learner transcript.
- Place WebP stills beside the chapter audio in Git LFS. Each chapter has its own `slides` list. Give each entry a start time in seconds (`at`), a relative filename (`file`) and a short visual description (`alt`). Begin at zero. Cut at a spoken cue when the subject, action or point of view changes. Hold one image across a Japanese sentence and its English gloss. Use the same sound and image for repeated dialogue when it helps recall.
- Check every spoken sentence against the transcript. Verify cue order, chapter transitions, repeat, playback speed and return to practice with `node --test`. Check Git LFS before publishing.

### Directing voices across lessons

1. Start with a conversational read. For teachers, keep the usual pace, volume and distance from the microphone. Use a small inflection or pause for emphasis. Try a single light [audio tag](https://elevenlabs.io/blog/elevenlabs-audio-tags-list) only if the line needs it.
2. Give a character a reason to change delivery. A train passing might make someone raise their voice, or a last-minute change of platform might provoke surprise. Let ordinary introductions sound routine. Reserve stronger emotion for events in the story that support it.
3. Audition the line between its neighbours, with the ambience in place. Check what the delivery suggests about the relationship. Compare against a plain reading and listen at half speed if the learner will imitate it. Keep an isolated, clear pronunciation model when the scene needs an expressive take.
4. Balance normal speech first. If a scene genuinely calls for a whisper, preserve its lower level relative to nearby speech and ease the background down if necessary. Avoid normalising an intentional whisper up to the level of an instruction. Check the finished mix on headphones and a phone speaker.
5. Apply the selected take consistently across the scene, translation, breakdown and replay. Update the transcript, slide cues and chapter marks whenever the timing changes. Set each track’s `audioRevision` to the first 12 hexadecimal characters of the finished MP3’s SHA-256 so browsers fetch the matching mix.
