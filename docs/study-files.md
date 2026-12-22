# Account study files

The [optional account study build](identity.md#optional-study-history-build)
offers a private download. Production remains guest-only. Azure staging
currently saves profiles only.

1. Save your profile. Open **Account history** and choose **Check account progress**.
2. Wait for **Synced**. Check the last successful sync time. If another device
   is offline, reconnect it first, then refresh this view.
3. Open **Study files** and choose **Download account study**. Store the
   download privately. It contains a display name, study times and personal
   preferences.
4. Use **Check a study file** to check the format and read the totals on this
   device. This never writes to the account, posts a file or replaces a guest
   save. A successful check does not establish authorship or guarantee that
   every referenced lesson is installed.

The file includes the last server-confirmed profile, all its enrolments
and the Aobane journal available to this browser at the last successful sync.
A saved lesson link for another course does not imply that course's activity
was downloaded. Unsynced work on other devices is outside the file. Data
that was never recorded cannot be reconstructed from a lesson count.

For recovery, sign into the original account and reopen its journal. This
file is for inspection and offline replay. It cannot be submitted as new
evidence or merged into a live journal. Replacing profile settings and
restoring guest progress still use the separate [profile](learner-profile.md#profile-backup)
and [guest](guest-store.md) downloads.

## Version 1

The [writer and reader](../platform/sync/portable.ts) use UTF-8 JSON. Times
are milliseconds since the Unix epoch. The file limit is 16 MiB.

| Field | Meaning |
| --- | --- |
| `format`, `version` | `language-learning.study` and integer `1` |
| `exportedAt` | Instant used to assess the review queue on replay |
| `profile` | [Profile v1](learner-profile.md#profile-file-version-1), including language preferences and enrolment bookmarks |
| `courses` | Selected course records for the same learner. Each language and course ID must match a saved enrolment. |
| `courses[].language`, `courseId` | Course language and stable course ID |
| `courses[].baseline` | Null or the legacy summary with completed session IDs, scheduled cards and the pre-journal review count |
| `courses[].events` | Versioned [learning events](../platform/learning-events.ts) with file-local identifiers |

Each baseline card has a session ID, card ID, stage and due time. An
imported count does not create historical grades. Practice checkpoints
identify an activity and optional turn. Audio bookmarks identify a chapter,
delivery, optional cue and offset. Reviews retain the original grade. Each
active interval retains its duration. A saved vocabulary item retains its
sense ID. The hosted writer currently lacks the vocabulary registry, so
saved words are exercised using multilingual fixtures. Missing study
time is reported as unavailable.

Each course carries its scope once. Events omit the learner, language and
course fields. Device IDs use `D00000001`, `D00000002` and so on, in
the original device sort order. Event IDs use `E00000001`, `E00000002`
and so on across courses in file order. Events sort by time, then
device, sequence and event ID within each course. The reader permits a
clock difference of up to 15 minutes into the future for event and export
times. Due dates can be further ahead.

Device aliases preserve ordering when clocks tie. The reader gives events
a local learner scope for replay. The file omits the original learner,
device and event IDs, guest source key, server receipts, access tokens,
device keys, notes and recordings. It contains no proof of ownership.
Unknown fields and unsupported versions fail validation.

## Verification

Run `node --test tests/learner-sync-portable.test.mjs` for the multilingual
round trip and malformed files. With bundled course media, Chromium and
WebKit installed, run `npm run build` and
`node tools/check-profile-preview.mjs --mobile` for account downloads and
read-only validation from mobile and desktop browsers.
