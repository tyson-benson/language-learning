import assert from 'node:assert/strict'
import test from 'node:test'
import {readCourse} from '../tools/course-reader.cjs'
import {studyMilestones} from '../platform/insights/milestones.ts'
import {studyInsights} from '../platform/insights/model.ts'

const course = readCourse('ja-aobane')
const sessions = [...course.sessions.values()]
const sequences = new Map(course.arrivals.filter(row=>row.kind==='sequence')
  .map(row=>[row.sessionId,course.sequence(row).steps]))
const now = Date.UTC(2026,11,22)
const day = 86_400_000
const guest = {learnerId:'guest:example', courseId:'ja-aobane', language:'ja'}
const bus = 'B01-E03-S001', badge = 'B01-E01-S009', vowels = 'B01-E01-S002'
const complete = {type:'complete'}
const attempt = (skillId, extra={}) => ({type:'attempt', skillId, activityId:skillId, outcome:'independent', ...extra})

function report(actions, {sessionId=bus, selected=sessions, scope=guest, days=30}={}) {
  const baseline = {...scope, completed:[sessionId], cards:[], reviewCount:0}
  const events = actions.map((action, i) => ({...scope, sequence:i+1, eventId:'e'+i, version:1,
    deviceId:'phone', revision:'v1', sessionId, occurredAt:now, ...action}))
  const {independent, finished} = studyInsights({baseline, events}, selected, now, days, 'UTC', true)
  return studyMilestones(scope, selected, independent, finished)
}

test('each published short lesson describes the exact skill practised, including self-ratings', () => {
  const statements = new Set()
  for (const {id} of sessions) {
    if (sequences.has(id)) continue
    const listening = id === vowels
      ? [3,1,4,5,2].map(n => attempt('listen',{turnId:'T00'+n})) : [attempt('listen')]
    const rows = report([attempt('read'),...listening,attempt('speak'),complete],{sessionId:id})
    assert.deepEqual(rows.map(row => row.skill), ['Speaking','Listening','Reading'], id)
    for (const row of rows) {
      assert.equal(row.session.id,id)
      assert.match(row.statement,/^I can .+\.$/)
      assert.equal(row.basis,row.skill === 'Speaking' ? 'Self-rated without help' : 'First try without help')
      assert.ok(!statements.has(row.statement),row.statement)
      statements.add(row.statement)
    }
  }
  const [reading] = report([attempt('read'),complete])
  assert.match(reading.statement,/destination sign/)
})

test('each sequence task needs its own matching session, activity, skill and turn', () => {
  const statements = new Set()
  for (const [sessionId,steps] of sequences) for (const step of steps) {
    const skill = step.options ? step.clips ? 'listen' : 'read' : step.clips ? 'speak' : 'recall'
    const action = attempt(skill,{activityId:step.id, ...(step.prompts ? {turnId:'T002'} : {})})
    const [row] = report([action, complete],{sessionId})
    assert.equal(row.session.id,sessionId)
    assert.ok(!statements.has(row.statement),row.statement)
    statements.add(row.statement)
    assert.equal(row.basis,step.options ? 'First try without help' : 'Self-rated without help',step.id)
    assert.deepEqual(report([{...action,turnId:'T001'},complete],{sessionId}),[])
    if (sessionId===badge && step.id === 'A003') assert.match(row.statement,/checks a guest’s name/)
    if (sessionId===badge && step.id === 'A013') assert.match(row.statement,/hear a name again/)
    if (sessionId==='B01-E05-S001' && step.id==='A003') assert.match(row.statement,/Hoshikawa/)
  }
  const latest = report([
    attempt('read',{activityId:'A001'}), attempt('read',{activityId:'A003'}), complete
  ],{sessionId:badge})
  assert.equal(latest.length,1)
  assert.match(latest[0].statement,/checks a guest’s name/)
  assert.deepEqual(report([
    attempt('read'), attempt('speak',{activityId:'A008',turnId:'T001'}),
    attempt('listen',{activityId:'A001'}), attempt('recall',{activityId:'A099'}), complete
  ],{sessionId:badge}),[])
})

test('a partial set of vowel sounds cannot earn all five, even with duplicate or unknown turns', () => {
  const partial = [1,2,3,4,4,6].map(n => attempt('listen',{turnId:'T00'+n}))
  assert.deepEqual(report([...partial,attempt('listen'),complete],{sessionId:vowels}),[])
})

test('require completion and unaided first tries in the selected period, even across its boundary', () => {
  const read = attempt('read')
  assert.deepEqual(report([complete]),[])
  assert.deepEqual(report([read]),[])
  assert.deepEqual(report([{...complete,occurredAt:now-day},read]),[])
  const older = [{...read,occurredAt:now-31*day},complete]
  assert.deepEqual(report(older),[])
  assert.equal(report(older,{days:90}).length,1)
  assert.deepEqual(report([read,{...complete,occurredAt:now+1}]),[])
  const boundary = now-30*day
  const events = [
    {...read,outcome:'miss',occurredAt:boundary-1}, {...read,occurredAt:boundary},
    {type:'help',activityId:'speak',source:'example',occurredAt:boundary-1},
    attempt('speak',{occurredAt:boundary}), attempt('listen',{outcome:'supported'}),
    attempt('listen',{outcome:'ungraded'}), complete
  ]
  assert.deepEqual(report(events),[])
  const repeated = [...events,{...read,occurredAt:now-day},complete,read,complete]
  assert.deepEqual(report(repeated).map(row => row.skill),['Reading'])
})

test('shared session IDs never award another course, language or learner a milestone', () => {
  const events = [attempt('read'), complete]
  assert.deepEqual(report(events,{selected:sessions.filter(s => s.id !== bus)}),[])
  assert.deepEqual(report(events,{sessionId:'unmapped'}),[])
  assert.deepEqual(report(events,{scope:{...guest,courseId:'ja-other'}}),[])
  assert.deepEqual(report(events,{scope:{...guest,language:'fr'}}),[])
  for (const other of [{courseId:'ja-other'},{language:'fr'},{learnerId:'guest:other'}])
    assert.deepEqual(report([attempt('read',other),complete]),[])
})
