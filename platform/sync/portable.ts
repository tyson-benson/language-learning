import {replayLearning, type Evidence, type LearningEvent, type LearningScope, type LegacySummary} from '../learning-events.ts'
import {checkedProfile, type Profile} from '../profile/model.ts'
import type {Schedule} from './device.ts'
import {project} from './projection.ts'

const format = 'language-learning.study'
const maxDate = 8640000000000000
const skew = 15 * 60 * 1000
export const maxStudyBytes = 16 * 1024 * 1024

export type StudySource = {
  scope:LearningScope
  events:readonly LearningEvent[]
  baseline?:LegacySummary
}
type Summary = Omit<LegacySummary,keyof LearningScope>
type Entry = Omit<LearningEvent,keyof LearningScope> & Evidence
type Course = {language:string; courseId:string; baseline:Summary|null; events:Entry[]}
type File = {format:typeof format; version:1; exportedAt:number; profile:Profile; courses:Course[]}

function check(valid:unknown): asserts valid {
  if (!valid) throw Error('Invalid study backup')
}
function fields(value:object, names:string) {
  const keys = names.split(' ')
  check(value && typeof value==='object' && !Array.isArray(value) &&
    Object.keys(value).length===keys.length && keys.every(k=>Object.hasOwn(value,k)))
}
function list(items:readonly unknown[]) {
  check(Array.isArray(items))
  const keys = Object.keys(items)
  check(keys.length===items.length && keys.every((key,i)=>key===String(i)))
}
function bounded(text:string) {
  check(typeof text==='string' && text.length<=maxStudyBytes && new TextEncoder().encode(text).length<=maxStudyBytes)
}
function enrolments(profile:Profile) {
  checkedProfile(profile)
  list(profile.languages)
  list(profile.enrolments)
  const remaining = new Map(profile.enrolments.map(e=>[e.course,e.language.toLowerCase()]))
  return ({language,courseId}:Pick<LearningScope,'language'|'courseId'>)=>{
    check(typeof language==='string' && remaining.get(courseId)===language.toLowerCase())
    remaining.delete(courseId)
  }
}

// The replay validator checks IDs, counts and schedules. Also reject extra
// fields and duplicates that a Set or Map would otherwise silently collapse.
function summary(value:Summary, scope:LearningScope):LegacySummary {
  fields(value,'completed cards reviewCount')
  list(value.completed)
  list(value.cards)
  check(new Set(value.completed).size===value.completed.length)
  const cards = new Set<string>()
  for (const card of value.cards) {
    fields(card,'sessionId cardId stage dueAt')
    check(card.dueAt<=maxDate)
    cards.add(JSON.stringify([card.sessionId,card.cardId]))
  }
  check(cards.size===value.cards.length)
  return {...scope,...value}
}
// Offline devices can run ahead of the browser making the file.
function validateProgress(progress:ReturnType<typeof replayLearning>,now:number) {
  check(Number.isSafeInteger(progress.reviewCount) &&
    (progress.activeMs===null || Number.isSafeInteger(progress.activeMs)))
  for (const event of progress.history) check(event.occurredAt<=Math.min(maxDate,now+skew) &&
    (event.type!=='review' || event.dueAt<=maxDate))
  for (const card of progress.cards.values()) check(card.dueAt<=maxDate)
}

const alias = (prefix:string, n:number)=>prefix+String(n).padStart(8,'0')

// The caller supplies a verified saved profile and confirmed activity only.
// No transport, guest seed key, account identity or receipt enters this file.
export function exportStudy(saved:Profile, journals:readonly StudySource[]):string {
  // Read plain data once. Never invoke a custom JSON serializer from a save.
  const {profile,sources} = structuredClone({profile:saved,sources:journals})
  const enrolled = enrolments(profile)
  list(sources)
  check(sources.length>0 && sources.length<=profile.enrolments.length)
  const exportedAt = Date.now()
  const ids = new Set<string>(), devices = new Set<string>()
  const courses = sources.map(source=>{
    fields(source,Object.hasOwn(source,'baseline') ? 'scope events baseline' : 'scope events')
    const {scope,events,baseline} = source
    fields(scope,'learnerId language courseId')
    enrolled(scope)
    const {learnerId,language,courseId} = scope
    check(typeof learnerId==='string' && /^[a-zA-Z0-9._:-]{1,160}$/.test(learnerId) &&
      !learnerId.startsWith('guest:') && learnerId===sources[0]!.scope.learnerId)
    list(events)
    let legacy:LegacySummary|undefined
    if (baseline!==undefined) {
      const {learnerId:owner,language:lang,courseId:id,...rest} = baseline
      check(owner===learnerId && lang===language && id===courseId)
      legacy = summary(rest,scope)
    }
    const progress = replayLearning(events,scope,exportedAt,legacy)
    validateProgress(progress,exportedAt)
    check(progress.history.length===events.length)
    for (const event of progress.history) {
      check(!ids.has(event.eventId))
      ids.add(event.eventId)
      devices.add(event.deviceId)
    }
    return {language,courseId,baseline:legacy ? {completed:legacy.completed,cards:legacy.cards,
      reviewCount:legacy.reviewCount} : null,history:progress.history}
  })
  // Ordinal device order, then numeric sequence and original event order,
  // determine ties. Replacing IDs in receipt order could reverse a review.
  const names = new Map([...devices].sort().map((id,i)=>[id,alias('D',i+1)]))
  let next = 0
  const file:File = {format,version:1,exportedAt,profile,courses:courses.map(({history,...course})=>({
    ...course,events:history.map(({learnerId,language,courseId,...event})=>({
      ...event,deviceId:names.get(event.deviceId)!,eventId:alias('E',++next)
    }))
  }))}
  const text = JSON.stringify(file)
  bounded(text)
  return text
}

// Replay at the export time. Keep the preview entirely local and detached
// from any signed-in learner, browser save, catalogue or course controller.
export function readStudy(text:string, schedule:Schedule) {
  bounded(text)
  let file:File
  try { file = JSON.parse(text) } catch { throw Error('Invalid study backup') }
  fields(file,'format version exportedAt profile courses')
  const {exportedAt,profile} = file
  const now = Date.now()
  check(file.format===format && file.version===1 && Number.isSafeInteger(exportedAt) &&
    exportedAt>=0 && exportedAt<=Math.min(maxDate,now+skew))
  const enrolled = enrolments(profile)
  check(Array.isArray(file.courses) && file.courses.length>0 && file.courses.length<=profile.enrolments.length)
  const devices = new Set<string>()
  let next = 0
  const courses = file.courses.map(course=>{
    fields(course,'language courseId baseline events')
    enrolled(course)
    const {language,courseId,baseline} = course
    const scope = {learnerId:'portable:preview',language,courseId}
    const legacy = baseline===null ? undefined : summary(baseline,scope)
    check(Array.isArray(course.events))
    const events = course.events.map(event=>{
      check(event && !Array.isArray(event) && !Object.keys(scope).some(k=>Object.hasOwn(event,k)) &&
        event.eventId===alias('E',++next))
      devices.add(event.deviceId)
      return {...event,...scope}
    })
    const progress = project(events,scope,exportedAt,schedule,legacy)
    validateProgress(progress,now)
    check(progress.history.every((event,i)=>event.eventId===events[i]!.eventId))
    return {language,courseId,progress}
  })
  for (let i=1;i<=devices.size;i++) check(devices.has(alias('D',i)))
  return {profile,exportedAt,courses}
}
