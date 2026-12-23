import test from 'node:test'
import assert from 'node:assert/strict'
import {skillReview} from '../platform/review/skills.ts'

const day = 86_400_000
const now = Date.parse('2026-10-04T11:00:00Z') // Sydney's spring clock change
const scope = {learnerId:'guest:one', language:'ja', courseId:'ja-aobane'}
const sessions = [{id:'B01', title:'Meet Ren'}, {id:'FB02', title:'Tickets'}]
const baseline = {...scope,completed:['B01'],reviewCount:80,cards:[{sessionId:'B01',cardId:'C',stage:4,dueAt:now}]}
function attempt(sequence,skillId,fields={}) {
  return {...scope,sessionId:'B01',version:1,revision:'v1',deviceId:'phone',eventId:'e'+sequence,sequence,
    occurredAt:now-day,type:'attempt',activityId:skillId,skillId,outcome:'independent',...fields}
}
function help(sequence,skill,source,fields={}) {
  const {skillId,outcome,...origin} = attempt(sequence,skill,fields)
  return {...origin,type:'help',source}
}
const run = events => skillReview({events,baseline},sessions,now)
const totals = report => report.rows.map(({checked,self,supported,missed,due})=>[checked,self,supported,missed,due])

test('choices, self-assessments and reference drills do not credit other skills or legacy cards',()=>{
  const before = structuredClone(baseline)
  const result = run([
    attempt(1,'read'),attempt(2,'listen'),attempt(3,'recall'),attempt(4,'speak'),
    attempt(5,'read',{sessionId:'reference',activityId:'fd:kana:abcd'}),
    attempt(6,'listen',{sessionId:'reference',activityId:'fd:kana:abcd'}),
    attempt(7,'notice',{sessionId:'reference',activityId:'way:meal:0'})
  ])
  assert.equal(result.version,'practice-v1')
  assert.deepEqual(totals(result),[[2,1,0,0,3],[1,1,0,0,2],[0,1,0,0,1],[0,1,0,0,1]])
  assert.equal(result.items.size,7)
  assert.deepEqual(baseline,before)
  assert.equal(run([]).items.size,0)
})

test('help applies only to the next graded turn, with no success on a quick retry',()=>{
  const source = [help(1,'listen','transcript'),attempt(2,'listen'),
    help(3,'speak','example',{turnId:'T1'}),attempt(4,'speak',{turnId:'T1'}),
    attempt(5,'speak',{turnId:'T2'}),help(6,'recall','hint',{occurredAt:now-2*day}),
    attempt(7,'recall'),attempt(8,'read',{outcome:'miss'}),attempt(9,'read'),
    attempt(10,'recall',{outcome:'supported',sessionId:'FB02'})]
  const report = run(source)
  assert.deepEqual(report.help,{transcript:1,hint:1,example:1})
  assert.deepEqual(totals(report),[[0,0,0,1,1],[0,0,1,0,1],[0,1,1,0,2],[0,1,1,0,2]])
  assert.deepEqual(run([...source,...source].reverse()),report)
})

test('future, passive, unrated, unknown and foreign evidence are excluded',()=>{
  const result = run([attempt(1,'listen',{outcome:'ungraded'}),attempt(2,'read',{language:'en'}),
    attempt(3,'read',{courseId:'other'}),attempt(4,'listen',{learnerId:'second'}),
    attempt(5,'speak',{occurredAt:now+1}),attempt(6,'speak',{type:'review'}),
    attempt(7,'listen',{type:'listen'}),attempt(8,'other'),attempt(9,'recall',{version:2}),
    help(10,'read','hint',{courseId:'other'})])
  assert.equal(result.items.size,0)
  assert.equal(result.help.hint,0)
})

test('elapsed days, hard practice, lapses and returning from offline lessons keep separate due times',()=>{
  const events = [attempt(1,'listen',{occurredAt:now-8*day}),attempt(2,'listen',{occurredAt:now-7*day}),
    attempt(3,'listen',{occurredAt:now-4*day,outcome:'supported'}),
    attempt(4,'listen',{occurredAt:now-3*day,sessionId:'FB02'}),
    attempt(5,'listen',{occurredAt:now-2*day,sessionId:'archived'}),
    attempt(6,'read',{occurredAt:now-day+1})]
  const report = run(events)
  assert.equal(report.rows[1].lesson.id,'B01')
  assert.equal(report.rows[1].due,3)
  assert.match(report.rows[1].reason,/used help/)
  assert.equal(report.rows[0].due,0)
  assert.equal(report.rows[0].nextDays,1)
  assert.deepEqual([...report.items.values()].map(i=>[i.stage,i.dueAt]),
    [[1,now-3*day],[1,now-2*day],[1,now-day],[1,now+1]])
  const lapse = run([...events,attempt(7,'listen',{outcome:'miss'})])
  assert.equal([...lapse.items.values()][0].stage,0)
  assert.equal(lapse.rows[1].lesson.id,'FB02')
  assert.match(lapse.rows[1].reason,/1-day review/)
  assert.deepEqual(run([events[1],...events.toReversed()]),report)
})

test('equal timestamps tie-break by device, sequence, then ID in either merge order',()=>{
  const miss = attempt(2,'read',{deviceId:'A',outcome:'miss',eventId:'a'})
  const later = [attempt(1,'read',{deviceId:'B'}),attempt(2,'read',{deviceId:'A',eventId:'b'}),
    attempt(3,'read',{deviceId:'A'})]
  assert.deepEqual(run([...later,miss]),run([miss,...later]))
  assert.equal(run([...later,miss]).rows[0].missed,1)
  assert.throws(()=>run([miss,{...miss,outcome:'independent'}]),/Conflicting/)
})
