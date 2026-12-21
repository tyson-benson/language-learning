// In-memory rehearsal only. A connection supplies the verified account and
// device separately from the untrusted wire document, as a future API must.
import {validateEvent, type LearningScope, type Receipt} from '../learning-events.ts'
import {batchLimit, checkSeed, fingerprint, same, SyncError, type Partition, type Pull, type Push, type Seed,
  type Transport, type WireEvent} from './protocol.ts'

type Accepted = {event: WireEvent; receipt: Receipt}
type Course = {
  partition: Partition
  history: WireEvent[]
  devices: Set<string>
  retired: Set<string>
  seed?: Seed
}
type Account = {
  courses: Map<string, Course>
  // IDs are unique across all of this learner's courses. A tombstone retains
  // only the ID, never the deleted activity or receipt.
  accepted: Map<string, Accepted | null>
}

const id = (v: unknown) => typeof v === 'string' && /^[a-zA-Z0-9._:-]{1,160}$/.test(v)
const count = (v: number) => Number.isSafeInteger(v) && v >= 0

function requireValid(valid: boolean) {
  if (!valid) throw new SyncError('invalid')
}

function only(value: object, keys: string) {
  const allowed = keys.split(' ')
  requireValid(!!value && typeof value === 'object' && !Array.isArray(value) &&
    Object.keys(value).every(key => allowed.includes(key)))
}

// Clone on both sides of the transport. A caller cannot edit stored evidence
// through a previous request or response, including nested baseline cards.
function copy<T>(value: T): T {
  try { return structuredClone(value) }
  catch { throw new SyncError('invalid') }
}

export class Replica {
  private readonly now: () => number
  private readonly accounts = new Map<string, Account>()

  constructor(now: () => number = Date.now) { this.now = now }

  private open({learnerId, language, courseId}: LearningScope) {
    requireValid(id(learnerId) && id(language) && id(courseId))
    let account = this.accounts.get(learnerId)
    if (!account) {
      account = {courses:new Map(), accepted:new Map()}
      this.accounts.set(learnerId, account)
    }
    const key = JSON.stringify([language, courseId])
    let course = account.courses.get(key)
    if (!course) {
      course = {partition:{version:1, language, courseId, generation:1},
        history:[], devices:new Set(), retired:new Set()}
      account.courses.set(key, course)
    }
    return {account, course}
  }

  generation(scope: LearningScope) { return this.open(scope).course.partition.generation }

  reset(scope: LearningScope) {
    const {account, course} = this.open(scope)
    for (const event of course.history) account.accepted.set(event.eventId, null)
    for (const device of course.devices) course.retired.add(device)
    course.devices.clear()
    course.history = []
    delete course.seed
    course.partition.generation++
  }

  connect(scope: LearningScope, device: string, session: AbortSignal): Transport {
    requireValid(id(device))
    const {account, course} = this.open(scope)
    const {learnerId} = scope
    const partition = {...course.partition}
    const {language, courseId, generation} = partition
    if (!session.aborted && !course.retired.has(device)) course.devices.add(device)

    function check(request: Push | Pull, fields: string) {
      if (session.aborted) throw new SyncError('expired')
      only(request, 'version language courseId generation after ' + fields)
      requireValid(request.version === 1 && request.language === language && request.courseId === courseId &&
        count(request.generation) && count(request.after))
      if (!course.devices.has(device) || generation !== course.partition.generation || request.generation !== generation)
        throw new SyncError('deleted')
      if (request.after > course.history.length) throw new SyncError('stale')
    }

    return {
      learnerId,
      push: async input => {
        const request = copy(input)
        check(request, 'events seed')
        const {after, events, seed} = request
        requireValid(Array.isArray(events) && events.length <= batchLimit && (events.length > 0 || seed !== undefined))
        if (seed !== undefined) {
          checkSeed(seed, {learnerId, language, courseId}, device)
          if (course.seed && fingerprint(course.seed) !== fingerprint(seed)) throw new SyncError('conflict')
        }

        // Stage every ID before touching the journal. No awaits between the
        // revision check and commit, even for two simultaneous writers.
        const pending = new Map<string, WireEvent>()
        for (const event of events) {
          requireValid(!!event && !Object.hasOwn(event, 'learnerId') && event.deviceId === device &&
            event.language === language && event.courseId === courseId)
          try { validateEvent({...event, learnerId}) }
          catch { throw new SyncError('invalid') }
          const stored = account.accepted.get(event.eventId)
          if (stored === null) throw new SyncError('deleted')
          const prior = stored?.event ?? pending.get(event.eventId)
          if (!prior) pending.set(event.eventId, event)
          else if (!same(prior, event)) throw new SyncError('conflict')
        }
        // A lost response can be retried against the old cursor. Only new
        // evidence requires the caller to bring its local journal up to date.
        if (after !== course.history.length && (pending.size || (seed && !course.seed)))
          throw new SyncError('stale')
        if (pending.size) {
          const receivedAt = this.now()
          requireValid(count(receivedAt))
          for (const [eventId, event] of pending) {
            const cursor = String(course.history.push(event))
            account.accepted.set(eventId, {event, receipt:{eventId, receivedAt, cursor}})
          }
        }
        if (seed) course.seed ??= seed
        const receipts = events.map(e => account.accepted.get(e.eventId)!.receipt)
        return copy({...partition, receipts, ...(seed ? {seedKey:seed.key} : {})})
      },
      pull: async input => {
        const request = copy(input)
        check(request, 'limit')
        const {after, limit} = request
        requireValid(count(limit) && limit > 0 && limit <= batchLimit)
        const events = course.history.slice(after, after + limit)
        const next = after + events.length
        // A guest baseline can arrive after another device has caught up.
        return copy({...partition, after, next, events, more:next < course.history.length,
          ...(course.seed ? {seed:course.seed} : {})})
      }
    }
  }
}
