# Learning events v1

The [event contract and replay function](../platform/learning-events.ts) model evidence separately from a screen or storage engine. Replay is pure. It does not write browser saves, upload recordings or send telemetry. The current [save reader](../web/shared/progress-ids.js) remains responsible for mapping legacy slots.

## Identity

- Give each guest a random local `guest:<id>`. A signed-in learner has an independent opaque ID. A server must derive account ownership from authentication. A client-supplied ID alone grants no access.
- Partition history by learner, language and course. A device can hold several partitions. The content revision identifies the material used during an attempt. A re-recording changes the revision while retaining the session and its completion.
- Resolve prefixed legacy references using `canonicalSessionId('lesson:badge-mix-up', aliases)` or `canonicalSessionId('session:B01-09', aliases)` before writing. Both map to `B01-E01-S009`. Use the [frozen aliases](../courses/ja/aobane/compat/v1-aliases.json) and [permanent content IDs](course-structure.md#keep-identity-separate-from-sequence). An unknown alias requires recovery before import.
- Keep cue IDs within chapters, turns within activities and cards within sessions. A turn without an authored ID uses a permanent ordinal such as `T002` assigned once and frozen by the adapter. Never recalculate it from a reordered list. Scope sense and skill IDs by language. Keep the course and session as evidence of the encounter.

## Worked example

The learner pauses a quarter of a second into Haru’s first cue in the station exchange. Timestamps, durations and offsets in this contract are integer milliseconds. The player converts its seconds at the boundary.

```json
{
  "version": 1,
  "eventId": "e2aff915-807b-4df3-a748-44fe83a2cbd8",
  "deviceId": "phone-3a6b",
  "sequence": 42,
  "occurredAt": 1797674400000,
  "learnerId": "guest:5c12",
  "language": "ja",
  "courseId": "ja-aobane",
  "revision": "7d090dda73cf",
  "sessionId": "B01-E01-S009",
  "type": "checkpoint",
  "chapterId": "C02",
  "cueId": "Q001",
  "delivery": "natural",
  "offsetMs": 250
}
```

| Type | Meaning |
| --- | --- |
| `checkpoint` | Audio bookmark relative to a cue, or to the chapter when no cue has started. Resolve against the current timeline on resume. |
| `practice`, `complete` | Resume an exercise and optional turn, or complete the session. Completion retires the practice bookmark and preserves the listening bookmark. A later rehearsal can start another attempt. |
| `active` | A positive, non-overlapping interval of active study. The collector must exclude idle time and overlapping timers before recording. |
| `listen`, `help` | Record natural, clear, practice or guided playback and replay, or use of a hint, example or transcript. |
| `attempt` | Capture the exercise, skill, optional turn and independent, supported, missed or ungraded outcome. An ungraded reply supplies no correctness evidence. |
| `review` | Capture the card ID, grade (0 again, 1 hard, 2 good), resulting stage and due time from the scheduler. Retain the decision for reproducible replay. |
| `save-word` | Record the stable sense ID of a saved entry. |

## Replay and recovery

1. Allocate a fresh event ID once per observation and a sequence starting at 1 per device and learner partition. A retry must reuse the original event unchanged. Retain the original occurrence time in UTC milliseconds. Store any server receipt with its opaque pull cursor separately.
2. Call `replayLearning(events, scope, now, legacy)` with that course's immutable pre-journal summary and only subsequent events. Imported counts, completions and scheduled cards are a baseline. Leave missing study time unknown (`activeMs === null`). Never turn a historical total into synthetic attempts.
3. Replay filters by scope and deduplicates identical event IDs. It orders by occurrence time, then device ID, sequence and event ID using deterministic string ordering. It preserves distinct attempts and completed sessions. The last recorded schedule per session and card wins. Cards due at or before the supplied clock enter the queue. Receipt order cannot move the queue.
4. Treat replay errors as a failed read. Retain the source and prior good projection. Conflicting retries, unsupported versions and extra payload fields need explicit resolution before a new projection replaces an old one. Diagnostics can report an error category and count. Omit event payloads, identity, speech, transcripts and free text.

This is a deterministic local projection. Reconciling skewed clocks, competing bookmarks and simultaneous review decisions across devices belongs to the sync service. It must resolve those conflicts before committing a shared projection. Replay assumes a trusted, typed adapter. Validate untrusted input and course membership separately at every import and API boundary.

Run `node --test tests/learning-events.test.mjs` on Node 24 to exercise the B01 example, content moves, different languages, imports and retries.
