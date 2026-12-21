import {replayLearning, type LearningEvent, type LearningScope, type LegacySummary} from '../learning-events.ts'

type Schedule = (stage: number, grade: 0 | 1 | 2, now: number) => {stage: number; at: number}
type Card = LegacySummary['cards'][number]
const key = (card: Card) => JSON.stringify([card.sessionId, card.cardId])

// Two offline devices can grade the same card from the same starting stage.
// Preserve both original decisions in history, but use every distinct grade
// in study order to compute the shared schedule, even for a late arrival.
export function project(events: readonly LearningEvent[], scope: LearningScope, now: number,
  schedule: Schedule, baseline?: LegacySummary): ReturnType<typeof replayLearning> {
  const result = replayLearning(events, scope, now, baseline)
  const cards = new Map(baseline?.cards.map(card => [key(card), card]))
  for (const event of result.history) {
    if (event.type !== 'review') continue
    const id = key(event)
    const {stage, at} = schedule(cards.get(id)?.stage ?? 0, event.grade, event.occurredAt)
    if (!Number.isSafeInteger(stage) || stage < 0 || !Number.isSafeInteger(at) || at < 0)
      throw Error('Invalid review schedule')
    cards.set(id, {sessionId: event.sessionId, cardId: event.cardId, stage, dueAt: at})
  }

  // Match the journal's ordinal tie-breaker on session and card IDs.
  const due = [...cards].filter(([, card]) => card.dueAt <= now)
    .sort(([a, left], [b, right]) => left.dueAt - right.dueAt || (a < b ? -1 : a > b ? 1 : 0))
    .map(([, card]) => card)
  return {...result, cards, due}
}
