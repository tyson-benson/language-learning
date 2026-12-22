import {replayLearning} from '../learning-events.ts'
import type {StudyEvidence} from '../evidence.ts'
import type {Session} from '../studio.ts'

const day = 86_400_000
export const periods = [30, 90, 180] as const
export type Period = typeof periods[number]
const labels = new Map([
  ['read', 'Reading'], ['listen', 'Listening'], ['speak', 'Speaking'],
  ['recall', 'Recall'], ['notice', 'Recognising context']
])
type Skill = {label: string; independent: number; supported: number; missed: number; total: number}
type Gap = {session: Session; skill: string; at: number}
const ratings = () => ({good:0, hard:0, again:0, count:0})

/** Scope replay to a single journal. A course view includes reference exercises,
 * even if their source session is unknown. Narrower views require a known session.
 * Windows are elapsed time. Changing zone can regroup study days, never grades. */
export function studyInsights(source: StudyEvidence, sessions: readonly Session[], now: number,
  days: Period, timeZone: string, allTracks: boolean) {
  const {history} = replayLearning(source.events, source.baseline, now, source.baseline)
  const known = new Map(sessions.map(s => [s.id, s]))
  const from = now - days * day
  const calendar = new Intl.DateTimeFormat('en-CA', {timeZone, year:'numeric', month:'2-digit', day:'2-digit'})
  const today = calendar.format(now)
  const completedToday = new Set<string>()
  let activeToday = 0
  const studied = new Set<string>()
  const finished = new Set<string>()
  const previous = ratings(), current = ratings()
  const last = new Map<string, number>()
  const skills = new Map<string, Skill>()
  const gaps = new Map<string, Gap>()
  const helped = new Map<string, number>()
  const help = {transcript:0, hint:0, example:0}
  const audio = {natural:0, clear:0, practice:0, guided:0}
  const chapters = new Set<string>()
  let activeMs: number | null = null

  // A quick retry, even a successful one, must not become fresh recall evidence.
  // Check older events as well, so the period boundary doesn't reset an item.
  function elapsed(key: string, at: number) {
    const prior = last.get(key)
    last.set(key, at)
    return prior === undefined ? undefined : at - prior
  }

  for (const event of history) {
    const {sessionId, occurredAt: at} = event
    if (at > now || (!allTracks && !known.has(sessionId))) continue
    if (event.type === 'review') {
      const gap = elapsed(JSON.stringify([sessionId, event.cardId]), at)
      if (gap !== undefined && gap >= day && at >= from - days * day) {
        const bucket = at >= from ? current : previous
        bucket.count++
        if (event.grade === 2) bucket.good++
        else if (event.grade === 1) bucket.hard++
        else bucket.again++
      }
    }
    // A self-rating can still say "independent" after revealing a model.
    // Pair recent help with the next graded response to the same exercise.
    if (event.type === 'help')
      helped.set(JSON.stringify([sessionId, event.activityId, event.turnId]), at)
    if (event.type === 'attempt' && event.outcome !== 'ungraded') {
      const exercise = JSON.stringify([sessionId, event.activityId, event.turnId])
      const recentHelp = at - (helped.get(exercise) ?? -Infinity) < day
      helped.delete(exercise)
      const key = JSON.stringify([sessionId, event.skillId, event.activityId, event.turnId])
      const gap = elapsed(key, at)
      if (at >= from && (gap === undefined || gap >= day)) {
        const label = labels.get(event.skillId) ?? 'Other exercises'
        const row = skills.get(label) ?? {label, independent:0, supported:0, missed:0, total:0}
        row.total++
        if (event.outcome === 'independent' && !recentHelp) {
          row.independent++
          gaps.delete(key)
        } else {
          if (event.outcome === 'miss') row.missed++
          else row.supported++
          const session = known.get(sessionId)
          if (session) gaps.set(key, {session, skill:label, at})
        }
        skills.set(label, row)
      }
    }
    if (at < from) continue
    // Opening a screen, seeking or leaving a tab open isn't proof of study.
    if (['active','complete','review','attempt','help','listen'].includes(event.type)) {
      const date = calendar.format(at)
      studied.add(date)
      if (event.type === 'active') {
        activeMs = (activeMs ?? 0) + event.durationMs
        if (date === today) activeToday += event.durationMs
      }
      if (event.type === 'complete') {
        finished.add(sessionId)
        if (date === today) completedToday.add(sessionId)
      }
    }
    if (event.type === 'help') help[event.source]++
    if (event.type === 'checkpoint') {
      const key = JSON.stringify([sessionId, event.chapterId, event.delivery])
      if (!chapters.has(key)) audio[event.delivery]++
      chapters.add(key)
    }
  }
  const rows = [...skills.values()].sort((a,b) => a.independent/a.total - b.independent/b.total)
  const priority = new Map(rows.map((row,index) => [row.label, index]))
  const next = [...gaps.values()].sort((a,b) => priority.get(a.skill)! - priority.get(b.skill)! || b.at-a.at)[0]
  return {current, previous, skills:rows, next, help, audio, bookmarked:chapters.size > 0,
    activeMs, activeToday, completedToday, studyDays:studied.size, sessions:finished.size}
}
