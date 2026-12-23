import test from 'node:test'
import assert from 'node:assert/strict'
import {compare,current,fixture,replay,retrievability,trial,update} from '../tools/compare-review.mjs'

const day = 86_400_000
const close = (value,expected) => assert.ok(Math.abs(value-expected) < 1e-8)

test('FSRS-7 default parameters retain the short/long distinction and apply the lapse cap',()=>{
  const first = update(null,2,0)
  close(first.long,3.9221)
  close(first.short,3.13768)
  close(first.difficulty,3.5307239813)
  close(retrievability(first,1).recall,0.9371998380)
  close(retrievability(first,1).recent,0.2898836046)
  const second = update(first,2,day)
  close(second.long,8.2143939796)
  close(second.short,135.7699578492)
  assert.ok(update(first,1,day).long < second.long)
  const missed = update(second,0,4*day)
  assert.ok(missed.long <= second.long)
  assert.ok(missed.short <= 0.8*missed.long)
  assert.ok(missed.difficulty > second.difficulty)
})

test('legacy and sparse schedules stay exact, lapses wait ten minutes and replay is reversible',()=>{
  const source = fixture()
  const original = structuredClone(source)
  const baseline = replay(source)
  const candidate = replay(source,trial)
  assert.equal(baseline.version,current)
  assert.equal(candidate.version,trial)
  assert.deepEqual(candidate.history,baseline.history)
  assert.deepEqual(candidate.baseline,source.baseline)
  assert.deepEqual(candidate.schedule[0],{...source.baseline.cards[0],sparse:true,lapse:false,predicted:null})
  assert.equal(candidate.schedule.filter(c=>c.sparse).length,11)
  assert.equal(candidate.schedule.filter(c=>c.lapse).length,10)
  for (const [i,card] of candidate.schedule.entries()) {
    if (card.sparse || card.lapse) assert.deepEqual(card,baseline.schedule[i])
    const last = baseline.history.findLast(e=>e.cardId===card.cardId)
    if (!last) continue
    assert.equal(baseline.schedule[i].dueAt,last.dueAt)
    assert.equal(baseline.schedule[i].stage,last.stage)
    if (card.lapse) assert.equal(card.dueAt,last.occurredAt+600_000)
  }
  assert.notDeepEqual(candidate.schedule,baseline.schedule)
  assert.deepEqual(replay({...source,events:candidate.history},current),baseline)
  assert.deepEqual(source,original)
  assert.throws(()=>replay(source,'unknown'),/Unknown scheduler/)
  assert.throws(()=>replay(source,trial,1),/Invalid retention/)
})

test('a second device, late grades, retransmission, travel and DST leave deterministic schedules',()=>{
  const source = fixture()
  const first = source.events[0]
  const extra = {...first,eventId:'other',grade:0,deviceId:'watch',stage:0,dueAt:first.occurredAt+600_000}
  const events = [...source.events,extra]
  const before = process.env.TZ
  try {
    process.env.TZ = 'Australia/Sydney'
    const reference = [current,trial].map(v=>replay({...source,events},v))
    const joined = [...events.toReversed(),extra,...source.events,{...first,eventId:'future',occurredAt:source.now+1}]
    for (const zone of ['America/Los_Angeles','UTC','Pacific/Auckland']) {
      process.env.TZ = zone
      assert.deepEqual([current,trial].map(v=>replay({...source,events:joined},v)),reference)
    }
    assert.throws(()=>replay({...source,events:[first,{...first,grade:0}]}),/Conflicting/)
  } finally {
    if (before===undefined) delete process.env.TZ
    else process.env.TZ=before
  }
})

test('fixed 30-day first-due workload and forecast remain reproducible, including overdue cards',()=>{
  const reports = compare()
  assert.deepEqual(reports.map(r=>[r.target,r.due,r.peak]),[[null,70,49],[0.9,41,37],[0.95,70,37]])
  for (const row of reports) {
    assert.equal(row.daily.length,30)
    assert.equal(row.daily.reduce((a,b)=>a+b),row.due)
    assert.equal(row.mean,row.due/30)
  }
  close(reports[0].predicted,0.9446881428)
  close(reports[1].predicted,0.9045952497)
  close(reports[2].predicted,0.9348736393)
})
