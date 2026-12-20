import type {Course} from '../studio.ts'

export type ProfileCourse = Course & {
  resumeSessions?: readonly Readonly<{id: string; title: string}>[]
}

export type Language = {
  language: string
  level: 'beginner' | 'intermediate' | 'advanced'
  dailyMinutes: number
  readingAid: 'none' | 'kana' | 'romaji'
  speechSpeed: 'natural' | 'slow'
}
export type Profile = {
  version: 1
  displayName: string
  timeZone: string
  dailyMinutes: number
  languages: Language[]
  enrolments: {language: string; course: string; resume: string | null}[]
}

export function newProfile(): Profile {
  return {version:1, displayName:'', timeZone:Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC',
    dailyMinutes:15, languages:[], enrolments:[]}
}

export function languageSettings(profile: Profile, language: string): Language {
  const existing = profile.languages.find(item => item.language.toLowerCase() === language.toLowerCase())
  if (existing) return existing
  const settings: Language = {language, level:'beginner', dailyMinutes:profile.dailyMinutes,
    readingAid:language === 'ja' ? 'kana' : 'none', speechSpeed:'natural'}
  profile.languages.push(settings)
  return settings
}

// Course positions are independent, even for courses sharing a language.
// Never replace an existing enrolment (and its resume ID) to edit preferences.
export function enrol(profile: Profile, course: Course) {
  if (profile.enrolments.some(item => item.course === course.id)) return
  languageSettings(profile, course.language)
  profile.enrolments.push({language:course.language, course:course.id, resume:null})
}

// Course membership comes from the catalogue. Never turn a stale, aliased
// or foreign position from a stored profile into a navigation target.
export function resumeLink(course: ProfileCourse, entry: Profile['enrolments'][number]) {
  if (entry.course !== course.id || entry.language.toLowerCase() !== course.language.toLowerCase()) return
  const session = course.resumeSessions?.find(item => item.id === entry.resume)
  return session ? '?' + new URLSearchParams({course:course.id, lesson:session.id}) : undefined
}

function fields(value: unknown, names: string): value is Record<string, unknown> {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return false
  const keys = names.split(' ')
  return Object.keys(value).length === keys.length && keys.every(key => Object.hasOwn(value, key))
}
const minutes = (n: unknown) => typeof n === 'number' && Number.isInteger(n) && n > 0 && n <= 1440
const choice = (value: unknown, allowed: string[]) => typeof value === 'string' && allowed.includes(value)

// Validate both stores at the boundary. Preserve enrolments missing from this
// build of the catalogue, but never accept arbitrary data or a future schema.
export function checkedProfile(value: unknown): Profile {
  if (!fields(value, 'version displayName timeZone dailyMinutes languages enrolments') ||
    value.version !== 1 || typeof value.displayName !== 'string' || value.displayName.length > 60 ||
    /\p{Cc}/u.test(value.displayName) || !minutes(value.dailyMinutes) ||
    typeof value.timeZone !== 'string' || !/^[A-Za-z][A-Za-z0-9_+./-]{0,99}$/.test(value.timeZone) ||
    !Array.isArray(value.languages) || value.languages.length > 32 ||
    !Array.isArray(value.enrolments) || value.enrolments.length > 128) throw Error('Invalid profile')
  new Intl.DateTimeFormat('en', {timeZone:value.timeZone})
  const languages = new Set<string>()
  for (const item of value.languages) {
    if (!fields(item, 'language level dailyMinutes readingAid speechSpeed') ||
      typeof item.language !== 'string' || item.language.length > 35 ||
      !/^[a-z]{2,3}(-[a-zA-Z0-9]{1,8})*$/.test(item.language) ||
      languages.has(item.language.toLowerCase()) || !minutes(item.dailyMinutes) ||
      !choice(item.level, ['beginner','intermediate','advanced']) ||
      !choice(item.readingAid, ['none','kana','romaji']) ||
      !choice(item.speechSpeed, ['natural','slow'])) throw Error('Invalid language')
    languages.add(item.language.toLowerCase())
  }
  const courses = new Set<string>()
  for (const item of value.enrolments) {
    if (!fields(item, 'language course resume') || typeof item.language !== 'string' ||
      !languages.has(item.language.toLowerCase()) || typeof item.course !== 'string' ||
      !/^[a-z0-9-]{1,64}$/.test(item.course) || courses.has(item.course) ||
      !(item.resume === null || typeof item.resume === 'string' && /^[a-zA-Z0-9._:-]{1,128}$/.test(item.resume)))
      throw Error('Invalid enrolment')
    courses.add(item.course)
  }
  return value as Profile
}

export const guestProfileKey = 'language-learning.guest.profile.v1'

// A missing, unreadable or newer profile must never prevent a lesson opening.
export function guestLanguage(language: string) {
  try {
    const raw = localStorage.getItem(guestProfileKey)
    return raw ? checkedProfile(JSON.parse(raw)).languages.find(item => item.language.toLowerCase() === language.toLowerCase()) : undefined
  } catch { return undefined }
}
