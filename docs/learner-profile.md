# Learner profile

Open **Learner profile** in the built studio. Choose a display name, time zone and daily goal for all courses. Pick your level, daily goal and speech speed for each language. Japanese also offers a preferred reading aid. Choose **Enrol** beside a course, then **Save profile**. After saving, another enrolled course opens with its own lesson history. You can study as a guest without enrolling.

The picker lists installed courses from [the catalogue](../web/catalog.js). The language selector appears when the catalogue contains more than one language. Switching courses drops the previous lesson and reference links while keeping the selected dashboard view.

## What gets saved

| Scope | Contents | Location |
| --- | --- | --- |
| Guest | Display name, time zone, overall goal, language preferences and enrolments | One localStorage entry named `language-learning.guest.profile.v1` per browser profile and origin |
| Test account | The same settings for the authenticated learner | [Learner API](learner-api.md) test store, lost on worker restart |
| Guest course | Checkpoints, practice history, reviews and playback choices | [Existing course save and mirror](guest-store.md) for each course |

Daily goals represent minutes of study. An overall goal and the targets for each language are independent. The initial target is 15 minutes. A new language starts with the overall target. Changing that target leaves existing language preferences alone. Aobane shows rōmaji on the reference shelf when selected. Kana keeps available word guide readings and hides rōmaji on the shelf. None also hides furigana above words in the guide. Individual lessons still control their own teaching examples. The level is a preference and does not lock lessons. Aobane uses the guest speech speed for new course data. Existing learners see the current course’s example speed when opening their profile. Saving a change updates that setting without replacing a recorded lesson mix.

A course reset leaves the shared profile intact. Profile edits preserve existing enrolment resume IDs even when a course is absent from this build. Lesson controllers continue to own the actual guest checkpoints. Profile edits do not copy lesson history between browsers or send guest progress to an account. A course progress backup is separate from this settings record.

## Recovery and account isolation

The [guest store](../platform/profile/store.ts) validates the profile and checks the previously read value before saving. Where available, Web Locks serialise same-origin profile edits. Browsers without Web Locks retain a small race between comparison and write. Use one tab at a time. Reopen the editor after another tab changes the record. A denied, malformed or unsupported record blocks profile editing while lessons can still open. Guest settings are visible to anyone sharing that browser profile.

The account editor receives an authenticated session and trusted API origin. It loads a new draft from the server, never from the guest store. A save sends the profile with the last ETag. A stale edit requires reopening. A rejected session or changed learner ID clears the account draft and returns to the guest editor. You can sign in again in the same dialog. A network failure leaves the draft available for retry and the guest data untouched. Signing out must abort the session before another learner opens the editor. Credentials and account profiles are never written to the guest store. Use test data only until durable account storage is available.

## Checks

Run `node --test tests/learner-profile.test.mjs` for two Japanese courses and a Chinese course, stale edits, unavailable storage, account separation and session expiry. In a built browser session, change the display name, enrol, save and reopen. Change the speech speed, check the course audio settings, then verify a second tab cannot overwrite a newer profile. Close the editor without saving to discard the draft.
