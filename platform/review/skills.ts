import type {StudyEvidence} from '../evidence.ts'
import type {Session} from '../studio.ts'

// Version 1 replays the source journal. No inferred grades are written to it.
export const skillVersion = 'practice-v1'
const day = 86_400_000
const intervals = [1, 3, 7, 14, 30, 60]
const labels = ['Recognition', 'Listening', 'Recall', 'Speaking']
type Practice = {
  sessionId: string
  skill: number
  at: number
  stage: number
  dueAt: number
  reason: string
}
const compare = (a: string, b: string) => a < b ? -1 : a > b ? 1 : 0

export function skillReview({events, baseline}: StudyEvidence, sessions: readonly Pick<Session, 'id'|'title'>[], now: number) {
  const rows = labels.map(label => ({
    label, due: 0, checked: 0, self: 0, supported: 0, missed: 0, nextDays: 0,
    reason:'', lesson: undefined as Pick<Session, 'id'|'title'> | undefined
  }))
  const help = {hint: 0, transcript: 0, example: 0}
  const assisted = new Map<string, number>()
  const items = new Map<string, Practice>()
  const latest = new Map<string, number>()
  const seen = new Map<string, StudyEvidence['events'][number]>()
  const history = events.filter(e => e.version === 1 && e.learnerId === baseline.learnerId &&
    e.courseId === baseline.courseId && e.language === baseline.language && e.occurredAt <= now &&
    (e.type === 'attempt' || e.type === 'help'))
    .sort((a,b) => a.occurredAt - b.occurredAt || compare(a.deviceId,b.deviceId) ||
      a.sequence - b.sequence || compare(a.eventId,b.eventId))

  for (const e of history) {
    if (e.type !== 'attempt' && e.type !== 'help') continue
    const priorEvent = seen.get(e.eventId)
    if (priorEvent) {
      if ([...Object.keys(priorEvent),...Object.keys(e)].some(k => Reflect.get(priorEvent,k) !== Reflect.get(e,k)))
        throw Error('Conflicting learning event')
      continue
    }
    seen.set(e.eventId,e)
    const {sessionId, activityId, turnId, occurredAt: at} = e
    const exercise = JSON.stringify([sessionId, activityId, turnId])
    if (e.type === 'help') {
      help[e.source]++
      assisted.set(exercise,at)
      continue
    }
    const skill = ['read','listen','recall','speak'].indexOf(e.skillId === 'notice' ? 'read' : e.skillId)
    if (skill < 0 || e.outcome === 'ungraded') continue
    // Spoken replies, model comparisons and Foundations drills use the learner's own judgement.
    const self = skill >= 2 || (sessionId === 'reference' && activityId.startsWith('fd:'))
    const key = JSON.stringify([exercise, skill, self])
    const recentHelp = at - (assisted.get(exercise) ?? -Infinity) < day
    assisted.delete(exercise)
    const prior = latest.get(key)
    latest.set(key,at)
    // Keep first attempts. A quick retry cannot erase a miss or extend a due date.
    if (prior !== undefined && at - prior < day) continue
    const row = rows[skill]!
    const missed = e.outcome === 'miss'
    const supported = e.outcome === 'supported' || recentHelp
    const previous = items.get(key)?.stage ?? 0
    const stage = missed ? 0 : supported ? Math.max(0, previous - 1) : Math.min(intervals.length,previous + 1)
    const dueAt = at + day * (missed || supported ? 1 : intervals[previous] ?? 60)
    const delay = (dueAt - at) / day
    const reason = missed ? 'You missed this exercise at least a day ago.'
      : supported ? 'You used help on this exercise at least a day ago.'
      : 'You completed this exercise unaided. Your ' + delay + '-day review is due.'
    items.set(key,{sessionId, skill, at, stage, dueAt, reason})
    if (missed) row.missed++
    else if (supported) row.supported++
    else if (self) row.self++
    else row.checked++
  }
  const known = new Map(sessions.map(s => [s.id,s]))
  for (const item of [...items.values()].sort((a,b) => a.dueAt - b.dueAt)) {
    const row = rows[item.skill]!
    if (item.dueAt > now) {
      row.nextDays ||= Math.ceil((item.dueAt - now)/day)
      continue
    }
    row.due++
    if (!row.lesson && known.has(item.sessionId)) {
      row.lesson = known.get(item.sessionId)
      row.reason = item.reason
    }
  }
  return {version: skillVersion, rows, help, items}
}
