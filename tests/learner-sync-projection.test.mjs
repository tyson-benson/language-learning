import test from 'node:test'
import assert from 'node:assert/strict'
import Learning from '../web/shared/platform.js'
import {project} from '../platform/sync/projection.ts'

const {nextReview} = Learning
const scope = {learnerId:'demo:River', language:'ja', courseId:'ja-aobane'}
const sessionId = 'B01-E01-S009'
const start = Date.UTC(2026, 11, 21)
const day = 86_400_000
const event = (deviceId, sequence, fields) => Object.freeze({
  ...scope, version:1, deviceId, sequence, eventId:deviceId + ':' + sequence,
  occurredAt:start, sessionId, revision:'edition-1', ...fields
})
function review(deviceId, sequence, grade, occurredAt, extra = {}) {
  const {stage, at} = nextReview(0, grade, occurredAt)
  return event(deviceId, sequence, {type:'review', cardId:'R001', grade, occurredAt, stage, dueAt:at, ...extra})
}

test('two offline grades advance the same card twice even after a late upload and a retried response', () => {
  const first = review('phone', 1, 2, start)
  const second = review('laptop', 1, 2, start + 500, {revision:'edition-2'})
  const due = second.occurredAt + 3 * day
  assert.equal(project([second], scope, due, nextReview).due[0].stage, 1)
  const delivery = Object.freeze([second, first, structuredClone(second), structuredClone(first)])
  const merged = project(delivery, scope, due, nextReview)
  assert.deepEqual(merged, project([first, second], scope, due, nextReview))
  assert.deepEqual(merged.due, [{sessionId, cardId:'R001', stage:2, dueAt:due}])
  assert.equal(project(delivery, scope, due - 1, nextReview).due.length, 0)
  assert.deepEqual(merged.history, [first, second])
  assert.equal(merged.history[1].dueAt, second.occurredAt + day)
  assert.equal(merged.reviewCount, 2)
  assert.throws(() => project([...delivery, {...first, grade:0}], scope, due, nextReview), /Conflicting/)
})

test('equal clocks use device, numeric sequence and event ID before recomputing reviews', () => {
  const grades = [
    review('A', 20, 0, start),
    review('a', 2, 2, start),
    review('a', 10, 1, start, {eventId:'b'}),
    review('a', 10, 2, start, {eventId:'c'})
  ]
  const merged = project([...grades].reverse(), scope, start + day, nextReview)
  assert.deepEqual(merged.history, grades)
  assert.deepEqual(merged.due, [{sessionId, cardId:'R001', stage:1, dueAt:start + day}])
  assert.equal(merged.reviewCount, 4)
})

test('baseline schedules remain independent by session and learner, including due-time ties', () => {
  const other = 'B01-E01-S001'
  const due = start + 14 * day
  const untouched = Object.freeze({sessionId, cardId:'R002', stage:5, dueAt:due})
  const baseline = Object.freeze({...scope, completed:Object.freeze([other]), reviewCount:11,
    cards:Object.freeze([untouched, Object.freeze({sessionId, cardId:'R001', stage:3, dueAt:start})])})
  const events = [
    review('phone', 1, 2, start),
    review('laptop', 1, 0, due - 600_000, {sessionId:other}),
    review('other', 1, 0, start, {learnerId:'demo:Fern'}),
    review('other', 2, 0, start, {courseId:'ja-other'})
  ]
  const result = project(events, scope, due, nextReview, baseline)
  assert.deepEqual(result.due, [
    {sessionId:other, cardId:'R001', stage:0, dueAt:due},
    {sessionId, cardId:'R001', stage:4, dueAt:due},
    untouched
  ])
  assert.ok(result.completed.has(other))
  assert.equal(result.reviewCount, 13)
  assert.equal(result.history.length, 2)
  assert.equal(result.activeMs, null)
  assert.equal(baseline.cards[1].stage, 3)
  assert.throws(() => project(events, scope, due, nextReview, {...baseline, learnerId:'demo:Fern'}), /baseline/)
})

test('a later rewind wins over distance while completions, attempts and study time survive retries', () => {
  const checkpoint = {type:'checkpoint', chapterId:'C02', cueId:'Q001', delivery:'natural'}
  const attempt = {type:'attempt', activityId:'A009', skillId:'listen', outcome:'independent'}
  const rewind = event('laptop', 3, {...checkpoint, offsetMs:120, occurredAt:start + 100})
  const events = [
    rewind,
    event('phone', 1, {...checkpoint, offsetMs:4200}),
    event('phone', 2, {type:'practice', activityId:'A009', turnId:'T001'}),
    event('phone', 3, attempt),
    event('phone', 4, {type:'active', durationMs:3000}),
    event('laptop', 1, attempt),
    event('laptop', 2, {type:'active', durationMs:1200}),
    event('phone', 5, {type:'complete', occurredAt:start + 10})
  ]
  const result = project([...events, ...structuredClone(events)], scope, start + 200, nextReview)
  assert.equal(result.audio.get(sessionId).eventId, rewind.eventId)
  assert.equal(result.practice.size, 0)
  assert.ok(result.completed.has(sessionId))
  assert.equal(result.activeMs, 4200)
  assert.equal(result.history.filter(e => e.type === 'attempt').length, 2)
  assert.equal(result.reviewCount, 0)
  assert.equal(result.cards.size, 0)
})

test('an unsafe computed due date stops the merge', () => {
  const event = review('phone', 1, 2, start, {occurredAt:Number.MAX_SAFE_INTEGER})
  assert.throws(() => project([event], scope, start, nextReview), /Invalid review schedule/)
})
