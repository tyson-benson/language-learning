// Convert observed actions and progress changes into the same portable records used by replay.
import { validateEvent, type Delivery, type Evidence, type LearningEvent, type LegacySummary } from './learning-events.ts'
import type {Measure} from './practice-clock.ts'

export { validateEvent }
export type Course = { id: string; language: string; revision?: string; legacyKey?: string }
export type Stamp = { id: string; revision: number; sequence: number; resetAt?: number }
export type Practice = { done?: boolean; inProgress?: boolean; step?: number; visits?: number
  attempt?: { stepId?: string; rounds?: { turn?: number }[] } }
export type Bookmark = { chapterId?: string; cueId?: string; cueOffset?: number; position: number; delivery?: Delivery }
export type Snapshot = {
  guestMirror?: Stamp
  sessions: Practice[]
  arrivals?: Record<string, Practice>
  audioLessons?: Record<string, Bookmark>
  meetRen?: Bookmark
  history?: number
  cards: Record<string, {stage: number; at: number}>
  progressIds?: {
    scenes: Record<string, string>
    arrivals: Record<string, string>
    audio: Record<string, string>
    cards: Record<string, [string,string]>
  }
}

export type Action =
  | (Extract<Evidence, {type: 'listen'}> & {sessionId: string; cueId: string})
  | (Extract<Evidence, {type: 'attempt' | 'help'}> & {sessionId: string})
  | {type: 'review'; slot: string; grade: 0 | 1 | 2}
  | {type: 'drill'; slot: string; skillId: 'read' | 'listen' | 'speak' | 'notice'; outcome: 'independent' | 'miss'}

function scope(stamp: Stamp, course: Course) {
  return {courseId:course.id, language:course.language, learnerId:'guest:' + stamp.id + ':' + (stamp.resetAt ?? 0)}
}

function progress(snapshot: Snapshot) {
  const items = new Map<string, Practice>()
  for (const [slot, key] of Object.entries(snapshot.progressIds?.scenes ?? {}))
    items.set(key, snapshot.sessions[+slot] ?? {})
  for (const [slot, key] of Object.entries(snapshot.progressIds?.arrivals ?? {}))
    items.set(key, snapshot.arrivals?.[slot] ?? {})
  return items
}

// Reference cards have permanent keys but no owning practice session. Encode
// the Foundation row suffix as delimited Unicode code points for the v1 ASCII ID.
function reference(slot: string) {
  if (/^(?:ex-\w+-\d+|way:[\w-]+:\d+)$/.test(slot)) return slot
  const row = /^(fd:[\w-]+:)([^:]+)$/.exec(slot)
  if (row) return row[1]! + Array.from(row[2]!, c => c.codePointAt(0)!.toString(36)).join('.')
  return undefined
}

function card(snapshot: Snapshot, slot: string) {
  if (!Object.hasOwn(snapshot.cards, slot)) return
  const [sessionId, cardId] = snapshot.progressIds?.cards[slot] ?? ['reference', reference(slot)]
  if (!cardId || cardId.length > 160) return
  const {stage, at} = snapshot.cards[slot]!
  return {sessionId, cardId, stage, dueAt:at}
}

// Only import summaries. A count or a scheduled card is not a past review event.
export function baseline(after: Snapshot, stamp: Stamp, course: Course): LegacySummary {
  const completed = [...progress(after)].filter(([, value]) => value.done).map(([key]) => key)
  const cards = Object.keys(after.cards).flatMap(slot => card(after, slot) ?? [])
  return {...scope(stamp,course), completed, cards, reviewCount:after.history ?? 0}
}

type Observation = Evidence & {sessionId: string}

function observed(action: Action, after: Snapshot): Observation {
  if (action.type === 'listen') {
    if (!action.cueId || !Object.values(after.progressIds?.audio ?? {}).includes(action.sessionId))
      throw Error('Invalid listening action')
    return action
  }
  if (action.type === 'review') {
    const schedule = card(after, action.slot)
    if (!schedule || Object.keys(action).some(key => !['type','slot','grade'].includes(key)))
      throw Error('Invalid review action')
    return {type:'review', grade:action.grade, ...schedule}
  }
  if (action.type === 'drill') {
    const activityId = reference(action.slot)
    if (!activityId || !['read','listen','speak','notice'].includes(action.skillId) ||
        !['independent','miss'].includes(action.outcome) ||
        Object.keys(action).some(key => !['type','slot','skillId','outcome'].includes(key)))
      throw Error('Invalid drill action')
    return {type:'attempt', sessionId:'reference', activityId, skillId:action.skillId, outcome:action.outcome}
  }
  if (action.type !== 'attempt' && action.type !== 'help') throw Error('Invalid practice action')
  return action
}

// Compare canonical bookmarks. Slug, playlist index and absolute position can
// all change on a content update without the learner moving within a cue.
function checkpoints(snapshot: Snapshot) {
  const values = new Map<string, Extract<Evidence, {type:'checkpoint'}>>()
  for (const [slug, key] of Object.entries(snapshot.progressIds?.audio ?? {})) {
    const b = slug === 'meet-ren' ? snapshot.meetRen : snapshot.audioLessons?.[slug]
    if (!b?.delivery || !b.chapterId) continue
    const offset = b.cueId ? b.cueOffset : b.position
    if (offset === undefined) continue
    values.set(key, {type:'checkpoint', chapterId:b.chapterId, delivery:b.delivery,
      ...(b.cueId ? {cueId:b.cueId} : {}), offsetMs:Math.round(offset * 1000)})
  }
  return values
}

function changes(before: Snapshot, after: Snapshot): Observation[] {
  const events: Observation[] = []
  const turn = (p?: Practice) => p?.attempt?.rounds?.[p.step ?? 0]?.turn
  const prior = progress(before)
  for (const [sessionId, p] of progress(after)) {
    const old = prior.get(sessionId)
    if (p.done && (!old?.done || (p.visits ?? 0) > (old.visits ?? 0)))
      events.push({sessionId, type:'complete'})
    const activityId = p.attempt?.stepId
    if (p.inProgress && activityId &&
      (!old?.inProgress || old.attempt?.stepId !== activityId || turn(old) !== turn(p))) {
      const n = turn(p)
      events.push({sessionId, type:'practice', activityId,
        ...(n === undefined ? {} : {turnId:'T' + String(n + 1).padStart(3,'0')})})
    }
  }
  const oldAudio = checkpoints(before)
  for (const [sessionId, b] of checkpoints(after)) {
    const old = oldAudio.get(sessionId)
    if (old?.chapterId !== b.chapterId || old.cueId !== b.cueId ||
      old.delivery !== b.delivery || old.offsetMs !== b.offsetMs) events.push({sessionId, ...b})
  }
  return events
}

// Both stores use the same evidence. Each allocates its own envelope and sequence.
export function observations(before: Snapshot | undefined, after: Snapshot, actions: readonly Action[]) {
  const observedNow = actions.map(action => observed(action, after))
  if (before?.progressIds && after.progressIds) observedNow.push(...changes(before, after))
  return observedNow
}

export function capture(before: Snapshot | undefined, after: Snapshot, stamp: Stamp, course: Course,
  actions: readonly Action[] = [], measure?: Measure): LearningEvent[] {
  const observedNow = observations(before,after,actions)
  if (!observedNow.length) return []
  const interval = measure?.(observedNow)
  if (interval) observedNow.push(interval)
  const common = {...scope(stamp,course), version:1 as const, occurredAt:Date.now(),
    deviceId:stamp.id, revision:course.revision ?? 'unknown'}
  let sequence = stamp.sequence
  const events = observedNow.map(item => {
    const identity = {...common, sequence:++sequence, eventId:stamp.id + ':' + sequence}
    if (Object.keys(item).some(key => Object.hasOwn(identity, key))) throw Error('Invalid learning event fields')
    const event = {...item, ...identity}
    validateEvent(event)
    return event
  })
  // An invalid action must never advance the sequence of the last good save.
  stamp.sequence = sequence
  return events
}
