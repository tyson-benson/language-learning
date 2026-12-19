import assert from 'node:assert/strict'
import {test} from 'node:test'
import {practiceSummary} from '../platform/progress/model.ts'

test('practice log preserves order, completion and the next action during a replay', () => {
  const entries = [
    {ref:'B01-01', session:{done:true, read:'First try', listen:'Retried', spoke:'independent'}},
    {ref:'B01-02', session:{done:true, inProgress:true, step:0, spoke:'supported'}},
    {ref:'B01-03', session:{}},
    {ref:'B01', session:{step:1, spoke:'later'}}
  ]
  const {completed, rows} = practiceSummary({entries, ways:[]})
  assert.equal(completed, 2)
  assert.deepEqual(rows.map(row => row.ref), entries.map(entry => entry.ref))
  assert.deepEqual(rows.map(row => row.action), ['Replay','Resume','Start','Resume'])
  assert.deepEqual(rows.map(row => row.speak), ['Self-rated independent','With help','No attempt','Deferred'])
  assert.equal(rows[0].listen, 'Retried')
  assert.equal(rows[2].read, 'No attempt')
})

test('speech style summaries count the most recent response to each audience by skill', () => {
  const ways = [{notice:{0:true, 1:false}}, {notice:{0:true}}]
  const initial = practiceSummary({entries:[], ways})
  assert.equal(initial.notice, '2 of 3')
  assert.equal(initial.say, 'Not tried yet')
  ways[0].notice[1] = true
  ways[0].say = {1:false}
  const updated = practiceSummary({entries:[], ways})
  assert.equal(updated.notice, '3 of 3')
  assert.equal(updated.say, '0 of 1')
})
