# Learner profile

Open **Learner profile** in the built studio. Choose a display name, time zone and daily goal for all courses. Pick your level, daily goal and speech speed for each language. Japanese also offers a preferred reading aid. Choose **Enrol** beside a course, then **Save profile**. After saving, another enrolled course opens with its own lesson history. You can study as a guest without enrolling.

The picker lists installed courses from [the catalogue](../web/catalog.js). The language selector appears when the catalogue contains more than one language. Switching courses drops the previous lesson and reference links while keeping the selected dashboard view.

## What gets saved

| Scope | Contents | Location |
| --- | --- | --- |
| Guest | Display name, time zone, overall goal, language preferences and enrolments | One localStorage entry named `language-learning.guest.profile.v1` per browser profile and origin |
| Test account | The same settings for the authenticated learner | [Staging profile API](learner-storage.md#deployment-decision) backed by Azure SQL |
| Guest course | Checkpoints, practice history, reviews and playback choices | [Existing course save and mirror](guest-store.md) for each course |

Daily goals represent minutes of study. An overall goal and the targets for each language are independent. The initial target is 15 minutes. A new language starts with the overall target. Changing that target leaves existing language preferences alone. Aobane shows rōmaji on the reference shelf when selected. Kana keeps available word guide readings and hides rōmaji on the shelf. None also hides furigana above words in the guide. Individual lessons still control their own teaching examples. The level is a preference and does not lock lessons. Aobane uses the guest speech speed for new course data. Existing learners see the current course’s example speed when opening their profile. Saving a change updates that setting without replacing a recorded lesson mix.

A course reset leaves the shared profile intact. Profile edits preserve existing enrolment resume IDs even when a course is absent from this build. Lesson controllers continue to own the actual guest checkpoints. Profile edits do not copy lesson history between browsers or send guest progress to an account. A course progress backup is separate from this settings record.

## Recovery and account isolation

The [guest store](../platform/profile/store.ts) validates the profile and checks the previously read value before saving. Where available, Web Locks serialise same-origin profile edits. Browsers without Web Locks retain a small race between comparison and write. Use one tab at a time. Reopen the editor after another tab changes the record. A denied, malformed or unsupported record blocks profile editing while lessons can still open. Guest settings are visible to anyone sharing that browser profile.

The account editor receives an authenticated session and trusted API origin. It loads a new draft from the server, never from the guest store. A save sends the profile with the last ETag. A stale edit requires reopening. A rejected session or changed learner ID clears the account draft and returns to the guest editor. You can sign in again in the same dialog. A network failure leaves the draft available for retry and the guest data untouched. Signing out must abort the session before another learner opens the editor. Switching to guest leaves the account profile behind. A learner can choose to import an exported file into a different profile. Use sample details on staging.

## Profile backup

Open **Learner profile → Profile backup**. Save or discard unsaved edits first.

1. **Download profile** saves the last confirmed settings, including each enrolled course’s saved lesson. Keep the file private. It can contain a display name and personal preferences.
2. In the destination profile, use **Choose profile file**. The preview shows changes to language settings, enrolments and lesson links. A missing course or an unrecognised lesson prevents replacement. **Cancel import** leaves the destination unchanged.
3. Check the destination before choosing **Replace profile**. A signed-in import writes to that account using the current profile revision. A guest import writes only to this browser. Importing a matching file skips the write. If another device changed the profile, reopen it before trying again.
4. **Undo import** writes the previous settings back using the same revision checks. The fallback copy lives only in this open editor until the next successful save, account change, expiry or close. Download the destination profile first for a longer-lived fallback.

Existing guest lesson settings stay with the course save. The backup excludes practice attempts, saved cards, recordings, account identifiers, session credentials and device keys. Use [course backup and restore](guest-store.md) separately for guest study progress.

The optional account study build also supports [study files](study-files.md).
They include the saved profile and one course's confirmed journal. Check them
in **Account history → Study files**. Profile backup accepts only profile files.

### Profile file version 1

The [reader and writer](../platform/profile/portable.ts) use UTF-8 JSON up to 256 KiB. The four envelope fields are required. The nested [profile schema](../platform/profile/model.ts) rejects unknown fields, duplicate languages and course IDs, and enrolments without a matching language.

| Field | Value |
| --- | --- |
| `format` | `language-learning.profile` |
| `version` | Integer `1` |
| `exportedAt` | Unix time in milliseconds, informational only |
| `profile` | Version 1 with `displayName`, `timeZone`, `dailyMinutes`, `languages` and `enrolments` |
| `profile.languages[]` | `language`, `level`, `dailyMinutes`, `readingAid` and `speechSpeed` |
| `profile.enrolments[]` | `language`, `course` and `resume`. A null resume means no saved lesson. A lesson ID must belong to that course in the destination catalogue. |

## Checks

Run `node --test tests/learner-profile*.test.mjs tests/guest-preview.test.mjs` for two Japanese courses and a Chinese course, stale edits, unavailable storage, account separation and session expiry. In a built browser session, change the display name, enrol, save and reopen. Change the speech speed, check the course audio settings, then verify a second tab cannot overwrite a newer profile. Close the editor without saving to discard the draft.
