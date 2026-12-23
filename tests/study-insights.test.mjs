import test from 'node:test'
import assert from 'node:assert/strict'
import {studyInsights} from '../platform/insights/model.ts'

const day = 86_400_000
const now = Date.UTC(2026, 11, 22, 17)
const sessions = [{id:'B01-E01-S009'}, {id:'FB02-E01-S001'}]
const sessionId = sessions[0].id
const scope = {learnerId:'guest:example', courseId:'ja-aobane', language:'ja'}
const baseline = {...scope, completed:[sessionId], reviewCount:71,
  cards:[{sessionId, cardId:'A', stage:2, dueAt:now-day}]}
function event(sequence, ageDays, fields) {
  return {...scope, sequence, eventId:'e'+sequence, version:1, deviceId:'tablet', sessionId,
    occurredAt:now - ageDays * day, revision:'v1', ...fields}
}
function report(events, days=30, zone='UTC') {
  return studyInsights({events, baseline}, sessions, now, days, zone, true)
}

test('insights ignore legacy totals, future activity, other learners, courses and languages', () => {
  const result = report([
    event(1, 1, {type:'complete', learnerId:'guest:other'}),
    event(2, 3, {type:'active', durationMs:500, courseId:'ja-other'}),
    event(3, 1, {type:'complete', language:'de'}),
    event(4, -1, {type:'complete'}),
    event(5, 0, {type:'practice', activityId:'A'})
  ])
  assert.equal(result.sessions,0)
  assert.equal(result.current.count,0)
  assert.equal(result.studyDays,0)
  assert.equal(result.activeMs,null)
  assert.equal(result.next,undefined)
})

test('delayed card ratings use actual elapsed gaps and a separate preceding period', () => {
  const review = (seq,days,grade,id=sessionId) => event(seq,days,{type:'review', sessionId:id,
    grade, cardId:'A', stage:0, dueAt:now})
  const events = [review(1,185,2),review(2,100,2),review(3,40,1),review(4,30,0),
    review(5,29.5,2), review(6,29,2),review(7,28,2),review(8,21,0,sessions[1].id)]
  const result = report([...events.reverse(), ...events])
  assert.deepEqual(result.current,{good:1, hard:0, again:1, count:2})
  assert.deepEqual(result.previous,{good:0, hard:1, again:0, count:1})
  assert.equal(report(events,90).current.count,3)
  assert.equal(report(events,180).current.count,4)
  assert.deepEqual(report(events,30,'Australia/Sydney').current, result.current)
})

test('an immediate retry cannot erase a miss or manufacture an independent success', () => {
  const attempt = (seq,days,outcome,extra={}) => event(seq,days,
    {type:'attempt', activityId:'A1', skillId:'listen', outcome, ...extra})
  const events = [attempt(1,3,'miss'),attempt(2,3,'supported'),attempt(3,3,'independent'),
    attempt(4,3,'ungraded',{skillId:'speak'}),attempt(5,2,'independent',{turnId:'T002'}),
    attempt(6,2,'supported',{skillId:'read',sessionId:sessions[1].id}),
    event(7,2,{type:'help',activityId:'A1',source:'transcript'})]
  const result = report(events)
  assert.equal(result.help.transcript,1)
  assert.deepEqual(result.skills,[
    {label:'Reading', total:1, independent:0, supported:1, missed:0},
    {label:'Listening', total:2, independent:1, supported:0, missed:1}
  ])
  assert.equal(result.next.session.id,sessions[1].id)
  const narrow = studyInsights({baseline,events}, sessions.slice(0,1), now,30,'UTC',false)
  assert.equal(narrow.next.session.id,sessionId)
  events.push(attempt(8,0,'independent'),attempt(9,0,'independent',{skillId:'read',sessionId:sessions[1].id}))
  assert.equal(report(events).next,undefined)
})

test('time zone regroups days without changing durations, chapters or unique lessons', () => {
  const bookmark = {type:'checkpoint',chapterId:'C1',offsetMs:300,delivery:'natural'}
  const events = [
    event(1,0.5,{type:'complete'}),event(2,0,{type:'complete'}),
    event(3,0,{type:'active',durationMs:87_000}),event(4,0,bookmark),
    event(5,0,{...bookmark,offsetMs:1000}),event(6,0,{...bookmark,delivery:'practice'}),
    event(7,0,{type:'listen',chapterId:'C1',delivery:'natural',replay:true})
  ]
  const result = report([...events,...events])
  assert.equal(result.activeMs,87_000)
  assert.equal(result.sessions,1)
  assert.equal(result.studyDays,1)
  assert.deepEqual([...result.completedToday],[sessionId])
  assert.equal(result.activeToday,87_000)
  assert.deepEqual(result.audio,{natural:1,clear:0,practice:1,guided:0})
  const away = report(events,30,'Australia/Sydney')
  assert.equal(away.studyDays,2)
  assert.equal(away.activeMs,result.activeMs)
  assert.equal(away.sessions,result.sessions)
  const early = [event(9,0.5,{type:'active',durationMs:23_000}),event(10,0.5,{type:'complete'})]
  assert.equal(report(early).activeToday,23_000)
  assert.equal(report(early,30,'Australia/Sydney').activeToday,0)
  assert.equal(report(early,30,'Australia/Sydney').completedToday.size,0)
})

test('showing the model keeps that first self-check out of unaided successes', () => {
  const prompt = {activityId:'speak',turnId:'T001'}
  const help = event(1,1,{type:'help',source:'example',...prompt})
  const response = event(2,1,{type:'attempt',skillId:'speak',outcome:'independent',...prompt})
  const result = report([response,help])
  assert.equal(result.skills[0].supported,1)
  assert.equal(result.skills[0].independent,0)
  assert.equal(result.next.session.id,sessionId)
  const older = report([{...help, occurredAt:now-2*day},response])
  assert.equal(older.skills[0].independent,1)
})

test('line identity spans periods and player restarts without inflating time or demonstrated skills',()=>{
  const play = {type:'listen', chapterId:'C02', cueId:'Q001', delivery:'natural', replay:false}
  const events = [
    event(1,32,play), event(2,3,{...play,delivery:'practice'}), event(3,2,{...play,chapterId:'C03'}),
    event(4,1,{...play,delivery:'clear',replay:true, cueId:'Q003'}),
    event(5,0,{type:'checkpoint',chapterId:'C05',cueId:'Q002',delivery:'guided',offsetMs:0})
  ]
  const result = report([...events,...events])
  assert.deepEqual(result.listening,{first:1,replays:2,natural:1,practice:1,clear:1,guided:0})
  assert.equal(result.audio.guided,1)
  assert.equal(result.activeMs,null)
  assert.equal(result.skills.length,0)
  assert.equal(result.independent.length,0)
  assert.equal(report(events,90).listening.first,2)
})

test('first-try comparisons exclude retries and credit requires a later completion with no recent help',()=>{
  const attempt = {type:'attempt',skillId:'listen',activityId:'A1',outcome:'independent'}
  const result = report([event(1,34,attempt),event(2,33.9,attempt),
    event(3,30.1,{type:'help',source:'transcript',activityId:'A1'}),event(4,29.9,attempt),
    event(5,9,{...attempt,activityId:'A2'}),event(6,8,{type:'complete'}),event(7,1,attempt)])
  assert.deepEqual(result.earlier,{independent:1,total:1})
  assert.deepEqual(result.skills,[{label:'Listening',independent:2,supported:1,missed:0,total:3}])
  assert.deepEqual(result.independent.map(e=>e.activityId),['A2'])
})

test('course, language and overall totals share days but keep lesson identities and timed evidence separate', async()=>{
  const {studyTotals} = await import('../platform/insights/totals.ts')
  function course(language,courseId,learnerId=scope.learnerId) {
    const source = {...baseline,language,courseId,learnerId}
    const at = (sequence,age,fields)=>event(sequence,age,{language,courseId,learnerId,...fields})
    const timed = at(1,0,{type:'active',durationMs:30000})
    return {baseline:source,events:[timed,timed,at(2,0,{type:'complete'}),at(3,1,{type:'complete'}),
      at(4,0,{type:'listen',chapterId:'intro',cueId:'hello',delivery:'natural',replay:false}),
      at(5,0,{type:'listen',chapterId:'intro',cueId:'hello',delivery:'clear',replay:true}),
      at(6,-1,{type:'active',durationMs:90000}),at(7,31,{type:'active',durationMs:60000})]}
  }
  const source = course('ja','ja-aobane')
  const other = course('ja','ja-harbour')
  const bad = course('fr','fr-incomplete')
  bad.events[1] = {...bad.events[0],durationMs:5000}
  source.otherCourses = [other,bad,source,course('zh','zh-lantern'),other,course('ja','secret','other')]
  const local = studyInsights(source,[{id:sessionId,time:'1 h 7 min'}],now,30,'UTC',true)
  assert.equal(local.estimated,67)
  const totals = studyTotals(source,local,now,30,'UTC')
  assert.deepEqual(totals.rows.map(r=>[r.language,r.courses,r.activeMs,r.sessions,r.dates.size]),
    [['ja',2,60000,2,2],['zh',1,30000,1,2]])
  assert.equal(totals.all.sessions,3)
  assert.equal(totals.all.activeMs,90000)
  assert.equal(totals.all.first,3)
  assert.equal(totals.all.replays,3)
  assert.equal(totals.all.dates.size,2)
  assert.deepEqual([...totals.missing],['fr'])
  const later = studyInsights(source,[],now,90,'UTC',true)
  assert.equal(studyTotals(source,later,now,90,'UTC').all.activeMs,270000)
})
