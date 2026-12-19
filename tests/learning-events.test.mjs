import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { canonicalSessionId, replayLearning } from '../platform/learning-events.ts'
import Learning from '../web/shared/platform.js'

const aliases = JSON.parse(readFileSync(new URL('../courses/ja/aobane/compat/v1-aliases.json', import.meta.url)))
const scope = { learnerId: 'guest:1', language: 'ja', courseId: 'ja-aobane' }
const now = Date.UTC(2026, 11, 19, 10)
const sessionId = 'B01-E01-S009'
const event = (sequence, fields) => Object.freeze({
  ...scope, version: 1, eventId: 'id-' + sequence, deviceId: 'phone', occurredAt: now,
  sequence, sessionId, revision: '7d090dda73cf', ...fields
})
const cue = { chapterId: 'C02', cueId: 'Q001', delivery: 'clear' }
const exercise = { activityId: 'A009', turnId: 'T002' }

test('the badge lesson and two-turn practice keep independent bookmarks after a content move', () => {
  const newAliases = { ...aliases, 'lesson:ren-at-the-desk': sessionId }
  assert.equal(canonicalSessionId('lesson:badge-mix-up', newAliases), sessionId)
  assert.equal(canonicalSessionId('session:B01-09', newAliases), sessionId)
  assert.equal(canonicalSessionId('lesson:ren-at-the-desk', newAliases), sessionId)
  assert.equal(canonicalSessionId(sessionId, newAliases), sessionId)
  assert.throws(() => canonicalSessionId('lesson:missing', newAliases), /Unresolved/)
  const events = [
    event(1, { type: 'checkpoint', ...cue, offsetMs: 300 }),
    event(2, { type: 'practice', ...exercise }),
    event(3, { type: 'listen', ...cue, replay: true }),
    event(4, { type: 'help', ...exercise, source: 'transcript' }),
    event(5, { type: 'attempt', ...exercise, skillId: 'listening', outcome: 'supported' }),
    event(6, { type: 'checkpoint', ...cue, delivery: 'practice', offsetMs: 40, revision: 'next' }),
    event(7, { type: 'save-word', senseId: 'ren.name' })
  ]
  const result = replayLearning(events, scope, now)
  assert.equal(result.audio.get(sessionId).offsetMs, 40)
  assert.equal(result.practice.get(sessionId).turnId, 'T002')
  assert.ok(result.senses.has('ren.name'))
  assert.equal(result.reviewCount, 0)
  assert.equal(result.history.length, events.length)
  const done = replayLearning([...events, event(8, { type: 'complete' })], scope, now)
  assert.equal(done.practice.size, 0)
  assert.equal(done.audio.get(sessionId).delivery, 'practice')
  assert.ok(done.completed.has(sessionId))
})

test('duplicate and out-of-order retries produce identical time, completion and due cards', () => {
  const review = (n, s, grade) => {
    const { stage, at } = Learning.nextReview(0, grade, now)
    return event(n, { type: 'review', cardId: 'R001', stage, dueAt: at, grade, sessionId: s })
  }
  const other = 'B01-E01-S001'
  const history = [
    event(1, { type: 'active', durationMs: 3000 }),
    event(2, { type: 'complete' }),
    event(3, { type: 'active', durationMs: 1100, deviceId: 'laptop' }),
    review(4, sessionId, 0), review(5, other, 0), review(6, sessionId, 2)
  ]
  const cutoff = now + 600_000
  const projection = replayLearning(history, scope, cutoff)
  const retry = JSON.parse(JSON.stringify([...history].reverse()))
  assert.deepEqual(replayLearning([...retry, ...history], scope, cutoff), projection)
  assert.equal(projection.reviewCount, 3)
  assert.equal(projection.activeMs, 4100)
  assert.deepEqual([...projection.completed], [sessionId])
  assert.deepEqual(projection.due.map(c => c.sessionId), [other])
  assert.equal(replayLearning(history, scope, cutoff - 1).due.length, 0)
})

test('guest, account and each course have isolated progress with no inferred history', () => {
  const old = { ...scope, reviewCount: 10, completed: [sessionId],
    cards: [{ sessionId, cardId: 'R001', stage: 3, dueAt: now }] }
  const events = [
    event(1, { type: 'active', durationMs: 20, courseId: 'ja-second' }),
    event(2, { type: 'complete', language: 'fr', courseId: 'fr-first' }),
    event(3, { type: 'complete', learnerId: 'account:1' })
  ]
  const result = replayLearning(events, scope, now, old)
  assert.equal(result.history.length, 0)
  assert.equal(result.activeMs, null)
  assert.equal(result.reviewCount, 10)
  assert.deepEqual(result.due, old.cards)
  assert.equal(replayLearning(events, events[0], now).activeMs, 20)
  assert.equal(replayLearning(events, events[1], now).completed.size, 1)
  assert.throws(() => replayLearning([], events[2], now, old), /baseline/)
})

test('reject incompatible data without returning partial progress or leaking the submitted values', () => {
  const valid = event(1, { type: 'active', durationMs: 1000 })
  for (const changes of [
    { version: 2 }, { durationMs: -2 }, { type: 'unknown' }, { sequence: 0 }, { occurredAt: Infinity },
    { transcript: 'private' }, { recording: 'private' }, { sessionId: '' }, { sessionId: 'a display title' }
  ]) {
    assert.throws(() => replayLearning([{ ...valid, ...changes }], scope, now),
      e => !e.message.includes('private') && /learning event/.test(e.message))
  }
  assert.throws(() => replayLearning([valid, { ...valid, durationMs: 2000 }], scope, now), /Conflicting/)
})
