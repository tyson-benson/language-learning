import {bus, lodge, type Scene} from '../conversation/scenes.ts'
import {dashboard, type Session, type Studio} from '../studio.ts'
import {studyTotals, languageName} from '../insights/totals.ts'
import {studyInsights, curriculumMinutes} from '../insights/model.ts'
import type {StudyEvidence, StudyPreferences} from '../evidence.ts'

export type Suggestion = {
  id: string
  session?: string
  revision?: Scene
  kind: 'practice' | 'audio' | 'review'
  title: string
  action: string
  reason: string
  minutes: number
}

// Preserve each language's requested time when possible. Share a smaller
// budget proportionally, rotating ties across local calendar days.
function allocations(language: string, prefs: StudyPreferences, day: number) {
  const goals = new Map(prefs.languageGoals?.map(g => [g.language.toLowerCase(),g.dailyMinutes]))
  goals.set(language, prefs.languageMinutes)
  const total = [...goals.values()].reduce((a,b) => a + b, 0)
  if (total <= prefs.dailyMinutes) return goals
  const sorted = [...goals.keys()].sort()
  const turn = (i: number) => (i + day) % goals.size
  if (prefs.dailyMinutes < goals.size) return new Map(sorted.map((id,i)=>[id,Number(turn(i)<prefs.dailyMinutes)]))
  const pool = prefs.dailyMinutes - goals.size
  const shares = sorted.map((id, i) => {
    const minutes = goals.get(id)!
    const weight = pool * minutes / total
    return {id, minutes:1 + Math.floor(weight), fraction:weight % 1, tie:turn(i)}
  })
  const extra = prefs.dailyMinutes - shares.reduce((sum, g) => sum + g.minutes, 0)
  shares.sort((a,b) => b.fraction - a.fraction || a.tie - b.tie)
  return new Map(shares.map((g,i)=>[g.id,g.minutes + Number(i<extra)]))
}

// Use the same first-attempt and assistance rules as Study insights.
// Count active practice in this course across all tracks. Only suggest
// revision sessions the current track can open.
function recent(history: StudyEvidence | undefined, sessions: readonly Session[], now: number, zone: string) {
  if (!history) return
  try {
    const report = studyInsights(history, sessions, now, 30, zone, true)
    const {ratedToday, measured, completedToday, next} = report
    return {totals:studyTotals(history,report,now,30,zone), ratedToday, measured,
      focus:next && !completedToday.has(next.session.id) ? next : undefined}
  } catch { return undefined }
}

// Session.time is the production estimate for the whole route. Separate
// measured playback from practice so the plan doesn't count it twice.
function durations(session: Session) {
  const clock = /^(\d+):(\d{2})$/.exec(session.audio?.duration ?? '')
  const audio = clock ? Number(clock[1]) + Number(clock[2]) / 60 : 0
  const total = curriculumMinutes(session.time)
  const playback = Math.ceil(audio)
  return {audio:Math.max(1,playback), practice:Math.max(1,total - playback)}
}

export function dailyPlan(studio: Studio, now: number, evidence?: StudyEvidence, limit = 0) {
  const account = !!studio.progress.accountKey || studio.sync.status() === 'account'
  const {next, track, reviews, sessions} = dashboard(studio,now)
  const {course} = studio.reader
  const prefs: StudyPreferences = studio.progress.preferences?.() ?? {dailyMinutes:15,languageMinutes:15,timeZone:'UTC'}
  const date = new Intl.DateTimeFormat('en-AU',{timeZone:prefs.timeZone})
  const parts = Object.fromEntries(date.formatToParts(now).map(p => [p.type,Number(p.value)]))
  const today = Date.UTC(parts.year!,parts.month! - 1,parts.day!) / 86_400_000
  const language = course.language.toLowerCase()
  const goals = allocations(language, prefs, today)
  const goal = goals.get(language)!
  const history = evidence?.baseline.courseId === course.id && evidence.baseline.language === course.language
    ? recent(evidence, sessions, now, prefs.timeZone) : undefined
  // Round only after summing. Two half-minutes in different courses
  // consume one shared minute even when neither alone reaches a minute.
  const sharedActive = Math.floor((history?.totals.all.activeToday ?? 0) / 60_000)
  const sharedLeft = Math.max(0,prefs.dailyMinutes - sharedActive)
  const languages = [...goals].map(([id,minutes])=>{
    const row = history?.totals.rows.find(r=>r.language===id)
    return {language:id,name:languageName(id),goal:minutes,
      active:row ? Math.floor(row.activeToday / 60_000) : undefined}
  })
  const active = languages.find(r=>r.language===language)?.active ?? 0
  const remaining = Math.min(sharedLeft,Math.max(0,goal - active))
  const weak = history?.focus?.session
  const items: Suggestion[] = []
  // The course timing model estimates 12 seconds per card. Bound catch-up
  // even after a long absence. Opening Review never changes its schedule.
  const due = account && limit ? Math.min(reviews.due, Math.max(0,limit - (history?.ratedToday ?? 0))) : reviews.due
  if (due) items.push({
    id:'review', kind:'review', action:'Open review', title:'Quick review',
    reason:due < reviews.due ? 'Review ' + due + ' of ' + reviews.due + ' due cards within your daily limit.'
      : due + (due === 1 ? ' card is' : ' cards are') + ' due across all tracks.',
    minutes:Math.min(3, Math.ceil(due / 5))
  })
  function practice(s: Session, fallback: string) {
    const skill = s === weak ? history?.focus?.skill.toLowerCase() : undefined
    // An attempted but unfinished episode must not disclose the rest of its story.
    const revision = !account && skill && s.done && course.id === 'ja-aobane'
      ? s.id === 'B01-E03-S001' ? bus : s.id === 'SB02-E03-S001' ? lodge : undefined
      : undefined
    const estimate = durations(s).practice
    const elapsed = account && history?.measured.get(s.id)
    // Blend in the learner's latest completed run. A few quick actions
    // should not reduce a long practice step to a fraction of a minute.
    const minutes = elapsed ? Math.ceil((estimate + Math.min(estimate * 2, elapsed / 60_000)) / 2) : estimate
    const reason = skill ? 'Try ' + skill + ' again. A recent answer needed another try or a hint.' : fallback
    items.push({revision, id:'practice:' + s.id, session:s.id, kind:'practice', title:s.title,
      action:s.started ? 'Resume practice' : s.done ? 'Practise again' : 'Start practice',
      reason:minutes === estimate ? reason : reason + ' Time adjusted to your recent pace.', minutes})
  }
  function audio(s: Session) {
    if (!s.audio) return
    items.push({id:'audio:' + s.id, session:s.id, kind:'audio', title:s.audio.title,
      action:s.audio.position ? 'Resume audio' : s.audio.finished ? 'Replay audio' : 'Play audio',
      reason:s.audio.position ? 'Pick up at ' + s.audio.position + '.' : 'Hear the dialogue in context before you practise.',
      minutes:durations(s).audio})
  }
  const resume = next?.started || next?.audio?.position
  if (weak && weak !== next && !resume) practice(weak, '')
  if (next) {
    if (!next.started && !next.audio?.finished) audio(next)
    practice(next, next.started ? 'Pick up where you left off.' :
      next.done ? 'Revisit a familiar session.' : next.goal || 'Your next step in ' + next.episode + '.')
  }
  if (weak && weak !== next && resume) practice(weak, '')
  for (const s of sessions) {
    if (s === next || s === weak || s.level !== next?.level || s.done) continue
    if (!s.started && !s.audio?.finished) audio(s)
    practice(s, s.goal || 'Continue the story in ' + s.episode + '.')
    if (items.length >= 6) break
  }
  if (next && (next.started || next.audio?.finished)) audio(next)
  return {items, track, next, today, active, goal, daily:prefs.dailyMinutes, remaining, languages, sharedActive,
    zone:prefs.timeZone, partial:!!history?.totals.missing.size || (languages.length>1 && !!history?.totals.localOnly),
    unavailable:account && !history, limited:reviews.due > 0 && due === 0}
}

export function fitPlan(items: readonly Suggestion[], minutes: number) {
  const steps: Suggestion[] = []
  let left = minutes
  for (const item of items) {
    if (left <= 0 || steps.length === 4) break
    const limit = item.kind === 'review' && items.length > 1 ? Math.max(1, Math.floor(minutes / 3)) : left
    const time = Math.min(left,limit,item.minutes)
    let reason = item.reason
    if (item.kind === 'review') reason += ' Stop after ' + time + ' min.'
    else if (time < item.minutes) reason += ' Pause after ' + time + ' min and return later.'
    steps.push({...item, reason, minutes:time})
    left -= time
  }
  return {steps, planned:minutes - left}
}
