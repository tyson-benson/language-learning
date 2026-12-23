import type {LearningEvent, LegacySummary} from './learning-events.ts'
import {checkedProfile, guestProfileKey, newProfile} from './profile/model.ts'

export type CourseEvidence = {events: readonly LearningEvent[]; baseline: LegacySummary}
export type StudyEvidence = CourseEvidence & {
  otherCourses?: readonly CourseEvidence[]
  unavailable?: readonly string[]
  localOnly?: boolean
}
export type StudyPreferences = {
  dailyMinutes: number
  timeZone: string
  languageMinutes: number
  languageGoals?: readonly {language: string; dailyMinutes: number}[]
}

// Re-read on each open so a profile edit, timezone change or another tab
// takes effect without waiting for the next full course load.
export function studyPreferences(language: string): StudyPreferences {
  let profile = newProfile()
  try {
    const raw = localStorage.getItem(guestProfileKey)
    if (raw) profile = checkedProfile(JSON.parse(raw))
  } catch { /* An unavailable profile still has a useful local default. */ }
  const {dailyMinutes, timeZone, languages} = profile
  return {dailyMinutes, timeZone,
    languageMinutes: languages.find(item => item.language.toLowerCase() === language.toLowerCase())?.dailyMinutes ?? dailyMinutes,
    languageGoals: languages.map(({language, dailyMinutes}) => ({language, dailyMinutes}))}
}
