// Portable, typed evidence shared by browser storage, the API and replay tests.
export interface LearningScope {
  readonly learnerId: string
  readonly language: string
  readonly courseId: string
}

type Envelope = LearningScope & {
  version: 1
  eventId: string
  deviceId: string
  sequence: number
  occurredAt: number
  revision: string
  sessionId: string
}

export type Delivery = 'natural' | 'clear' | 'practice' | 'guided'
type Exercise = { activityId: string; turnId?: string }
type Cue = { chapterId: string; cueId?: string; delivery: Delivery }
type Schedule = { cardId: string; stage: number; dueAt: number }
export type Evidence =
  | ({ type: 'checkpoint'; offsetMs: number } & Cue)
  | ({ type: 'practice' } & Exercise)
  | { type: 'complete' }
  | { type: 'active'; durationMs: number }
  | ({ type: 'listen'; replay: boolean } & Cue)
  | ({ type: 'help'; source: 'transcript' | 'hint' | 'example' } & Exercise)
  | ({ type: 'attempt'; skillId: string; outcome: 'independent' | 'supported' | 'miss' | 'ungraded' } & Exercise)
  | ({ type: 'review'; grade: 0 | 1 | 2 } & Schedule)
  | { type: 'save-word'; senseId: string }

export type LearningEvent = Readonly<Envelope & Evidence>
export type Receipt = Readonly<{ eventId: string; receivedAt: number; cursor: string }>
type Card = Readonly<Schedule & { sessionId: string }>

// Import actual summaries separately. Never invent old event IDs, attempts or times.
export type LegacySummary = LearningScope & {
  completed: readonly string[]
  cards: readonly Card[]
  reviewCount: number
}

export function canonicalSessionId(id: string, aliases: Readonly<Record<string, string>>): string {
  if (!id.startsWith('lesson:') && !id.startsWith('session:')) return id
  if (!Object.hasOwn(aliases, id)) throw new Error('Unresolved legacy session')
  return aliases[id]!
}

const common = ['version', 'eventId', 'deviceId', 'sequence', 'occurredAt', 'learnerId',
  'language', 'courseId', 'revision', 'sessionId', 'type']

const isId = (value: unknown) => typeof value === 'string' && /^[a-zA-Z0-9._:-]{1,160}$/.test(value)
const count = (value: number) => Number.isSafeInteger(value) && value >= 0
const validCard = (card: Card) => isId(card.sessionId) && isId(card.cardId) && count(card.stage) && count(card.dueAt)
const sameScope = (a: LearningScope, b: LearningScope) =>
  a.learnerId === b.learnerId && a.courseId === b.courseId && a.language === b.language

// Whitelist flat records so accidental text, recording data and future schemas cannot
// silently enter a v1 projection. Never interpolate a rejected record into an error.
function check(event: LearningEvent) {
  if (event.version !== 1) throw new Error('Unsupported learning event version')
  if (![event.learnerId, event.courseId, event.language, event.deviceId, event.eventId,
    event.sessionId, event.revision].every(isId) || !count(event.occurredAt) ||
    !count(event.sequence) || !event.sequence) throw new Error('Invalid learning event identity or clock')

  const only = (...fields: string[]) => Object.keys(event).every(k => common.includes(k) || fields.includes(k))
  const exercise = (e: Exercise) => isId(e.activityId) && (e.turnId === undefined || isId(e.turnId))
  const cue = (e: Cue) => isId(e.chapterId) && (e.cueId === undefined || isId(e.cueId)) &&
    ['natural', 'clear', 'practice', 'guided'].includes(e.delivery)
  switch (event.type) {
    case 'complete': return only()
    case 'active': return only('durationMs') && count(event.durationMs) && event.durationMs > 0
    case 'checkpoint': return only('chapterId', 'cueId', 'delivery', 'offsetMs') && cue(event) && count(event.offsetMs)
    case 'listen': return only('chapterId', 'cueId', 'delivery', 'replay') && cue(event) && typeof event.replay === 'boolean'
    case 'practice': return only('activityId', 'turnId') && exercise(event)
    case 'attempt': return only('activityId', 'turnId', 'skillId', 'outcome') && exercise(event) &&
      isId(event.skillId) && ['independent', 'supported', 'miss', 'ungraded'].includes(event.outcome)
    case 'help': return only('activityId', 'turnId', 'source') && exercise(event) &&
      ['transcript', 'hint', 'example'].includes(event.source)
    case 'review': return only('cardId', 'stage', 'dueAt', 'grade') && validCard(event) && [0, 1, 2].includes(event.grade)
    case 'save-word': return only('senseId') && isId(event.senseId)
    default: return false
  }
}

export function validateEvent(event: LearningEvent): void {
  if (!check(event)) throw new Error('Invalid learning event data')
}

const compare = (a: string, b: string) => a < b ? -1 : a > b ? 1 : 0
const cardKey = (card: Card) => JSON.stringify([card.sessionId, card.cardId])

/** Rebuild one course from an optional frozen baseline and all later events. */
export function replayLearning(events: readonly LearningEvent[], scope: LearningScope, now: number, legacy?: LegacySummary) {
  if (!count(now)) throw new Error('Invalid replay clock')
  if (legacy && (!sameScope(legacy, scope) || !legacy.completed.every(isId) ||
    !legacy.cards.every(validCard) || !count(legacy.reviewCount))) throw new Error('Invalid progress baseline')
  const unique = new Map<string, LearningEvent>()
  for (const event of events) {
    if (!sameScope(event, scope)) continue
    validateEvent(event)
    const prior = unique.get(event.eventId)
    if (prior) {
      const keys = [...Object.keys(prior), ...Object.keys(event)]
      if (keys.some(k => Reflect.get(prior, k) !== Reflect.get(event, k))) throw new Error('Conflicting learning event')
    } else unique.set(event.eventId, event)
  }
  const history = [...unique.values()].sort((a, b) => a.occurredAt - b.occurredAt ||
    compare(a.deviceId, b.deviceId) || a.sequence - b.sequence || compare(a.eventId, b.eventId))

  const completed = new Set(legacy?.completed)
  const cards = new Map(legacy?.cards.map(card => [cardKey(card), card]))
  const audio = new Map<string, Extract<LearningEvent, {type: 'checkpoint'}>>()
  const practice = new Map<string, Extract<LearningEvent, {type: 'practice'}>>()
  const senses = new Set<string>()
  let activeMs: number | null = null
  let reviewCount = legacy?.reviewCount ?? 0
  for (const event of history) {
    switch (event.type) {
      case 'checkpoint': audio.set(event.sessionId, event); break
      case 'practice': practice.set(event.sessionId, event); break
      case 'complete':
        completed.add(event.sessionId)
        practice.delete(event.sessionId)
        break
      case 'active': activeMs = (activeMs ?? 0) + event.durationMs; break
      case 'review': {
        const {sessionId, cardId, stage, dueAt} = event
        cards.set(cardKey(event), {sessionId, cardId, stage, dueAt})
        reviewCount++
        break
      }
      case 'save-word': senses.add(event.senseId); break
      // Listens, help and attempts remain evidence in history, never implicit grades.
    }
  }
  const due = [...cards.values()].filter(card => card.dueAt <= now)
    .sort((a, b) => a.dueAt - b.dueAt || compare(cardKey(a), cardKey(b)))
  return {completed, audio, practice, activeMs, cards, due, reviewCount, senses, history}
}
