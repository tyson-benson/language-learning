import type {StudyEvidence} from '../evidence.ts'
import {studyInsights, type Period} from './model.ts'

export function languageName(language:string) {
  try { return new Intl.DisplayNames(['en'], {type:'language'}).of(language) || language }
  catch { return language }
}

function empty() {
  return {activeMs:null as number | null, activeToday:0, sessions:0, dates:new Set<string>(),
    first:0, replays:0, courses:0}
}
type Totals = ReturnType<typeof empty>
function add(target:Totals, report:ReturnType<typeof studyInsights>) {
  target.courses++
  if (report.activeMs!==null) target.activeMs = (target.activeMs ?? 0) + report.activeMs
  target.activeToday += report.activeToday
  target.sessions += report.sessions
  target.first += report.listening.first
  target.replays += report.listening.replays
  for (const date of report.studied) target.dates.add(date)
}

// The base report always covers the full course. A filtered lesson list can
// influence the plan's suggestions but never the shared activity allowance.
export function studyTotals(source:StudyEvidence, current:ReturnType<typeof studyInsights>,
  now:number, days:Period, zone:string) {
  const all = empty()
  const languages = new Map<string,Totals>()
  const missing = new Set(source.unavailable?.map(id=>id.toLowerCase()))
  const seen = new Set<string>()
  for (const course of [source,...source.otherCourses ?? []]) {
    const {learnerId,language,courseId} = course.baseline
    if (learnerId!==source.baseline.learnerId) continue
    const id = language.toLowerCase()
    const key = JSON.stringify([id,courseId])
    if (seen.has(key)) continue
    seen.add(key)
    try {
      const report = course===source ? current : studyInsights(course,[],now,days,zone,true)
      const row = languages.get(id) ?? empty()
      add(row,report)
      languages.set(id,row)
      add(all,report)
    } catch { missing.add(id) }
  }
  const rows = [...languages].map(([language,data])=>({language,name:languageName(language),...data}))
  return {all,rows,missing,localOnly:!!source.localOnly}
}
