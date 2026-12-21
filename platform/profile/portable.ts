import {checkedProfile, type Profile, type ProfileCourse} from './model.ts'

const format = 'language-learning.profile'
export const maxProfileBytes = 256 * 1024

export type ProfilePreview = {
  profile: Profile
  exportedAt: number
  same: boolean
  unknown: string[]
  changes: string[]
}

// Only the shared profile schema belongs here. The profile API response also
// contains account metadata, and individual courses have their own backups.
export function exportProfile(profile: Profile): string {
  return JSON.stringify({format, version:1, exportedAt:Date.now(), profile:checkedProfile(profile)}, null, 2)
}

// Compare the named settings and memberships. The order of object keys,
// languages and courses can differ between a browser and the profile API.
function changesBetween(before: Profile, after: Profile) {
  const changes: string[] = []
  if (before.displayName !== after.displayName) changes.push('Display name')
  if (before.timeZone !== after.timeZone) changes.push('Time zone')
  if (before.dailyMinutes !== after.dailyMinutes) changes.push('Daily goal')

  function compare<T>(label: string, previous: T[], next: T[], key: (entry: T) => string,
                      differs: (a: T, b: T) => boolean) {
    const remaining = new Map(previous.map(entry => [key(entry),entry]))
    let added = 0, changed = 0
    for (const entry of next) {
      const id = key(entry)
      const old = remaining.get(id)
      if (old === undefined) added++
      else if (differs(old,entry)) changed++
      remaining.delete(id)
    }
    const counts = []
    if (added) counts.push(added + ' added')
    if (changed) counts.push(changed + ' changed')
    if (remaining.size) counts.push(remaining.size + ' removed')
    if (counts.length) changes.push(label + ' · ' + counts.join(', '))
  }

  compare('Language preferences', before.languages, after.languages, item => item.language.toLowerCase(),
    (a,b) => a.dailyMinutes !== b.dailyMinutes || a.level !== b.level ||
      a.readingAid !== b.readingAid || a.speechSpeed !== b.speechSpeed)
  compare('Enrolments', before.enrolments, after.enrolments, item => item.course,
    (a,b) => a.language.toLowerCase() !== b.language.toLowerCase())
  compare('Resume positions', before.enrolments.filter(e => e.resume), after.enrolments.filter(e => e.resume),
    item => item.course, (a,b) => a.resume !== b.resume)
  return changes
}

export function sameProfile(a: Profile, b: Profile): boolean {
  return !changesBetween(checkedProfile(a),checkedProfile(b)).length
}

// This function never writes. The editor owns confirmation, stale-write
// checks and undo. A bookmark must belong to its own course to be recognised.
export function previewProfile(text: string, current: Profile, catalog: readonly ProfileCourse[]): ProfilePreview {
  if (text.length > maxProfileBytes || new TextEncoder().encode(text).length > maxProfileBytes)
    throw Error('Profile file too large')
  const data = JSON.parse(text)
  if (!data || data.format !== format || data.version !== 1 || Object.keys(data).length !== 4 ||
      !Number.isSafeInteger(data.exportedAt) || data.exportedAt < 0 || data.exportedAt > 8640000000000000)
    throw Error('Invalid profile backup')
  const profile = checkedProfile(data.profile)
  const unknown: string[] = []
  for (const entry of profile.enrolments) {
    const course = catalog.find(item => item.id === entry.course)
    if (!course) {
      unknown.push('Course · ' + entry.course)
      continue
    }
    if (entry.language.toLowerCase() !== course.language.toLowerCase()) throw Error('Wrong course language')
    if (entry.resume && !course.resumeSessions?.some(item => item.id === entry.resume))
      unknown.push(course.title + ' · ' + entry.resume)
  }
  const changes = changesBetween(checkedProfile(current),profile)
  return {profile, exportedAt:data.exportedAt, same:!changes.length, changes, unknown}
}
