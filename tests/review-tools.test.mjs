import {test} from 'node:test'
import assert from 'node:assert/strict'
import {ReviewRun} from '../platform/review/run.ts'
import {reviewLimit, reviewLimitKey} from '../platform/review/preference.ts'

const before = Date.parse('2026-10-03T13:59:59.000Z')
const after = before + 1000
const first = {id:'intro-8-0', prompt:'Introduce yourself'}
const event = (eventId, occurredAt) => ({type:'review', eventId, occurredAt})

test('the daily limit stays with one account and never falls back to guest settings', () => {
  const key = (status,accountKey) => reviewLimitKey({
    reader:{course:{id:'ja-aobane'}},progress:{accountKey},sync:{status:() => status}
  })
  const first = key('account','first')
  assert.equal(first,key('temporary','first'))
  assert.notEqual(first,key('account','second'))
  assert.notEqual(first,key('device'))
  assert.equal(key('account'),undefined)
  assert.equal(key('device'),'language-learning.ja-aobane.guest.review-limit')
})

test('the review limit follows profile days, unique real ratings and the Sydney spring transition', () => {
  const run = new ReviewRun('Australia/Sydney')
  run.setLimit('1')
  run.load([event('previous',before), event('done',after), event('done',after),
    {type:'help',eventId:'hint',occurredAt:after}, {type:'attempt',eventId:'try',occurredAt:after}])
  assert.deepEqual(run.progress(before),{done:1,target:1,full:true})
  assert.deepEqual(run.progress(after),{done:1,target:1,full:true})
  run.extend(after)
  assert.deepEqual(run.progress(after),{done:1,target:6,full:false})
  assert.equal(run.progress(before).full,true)
  for (let i=0;i<5;i++) run.record(first,false,after)
  assert.equal(run.progress(after).full,true)
  assert.deepEqual(run.progress(after+23*3600000),{done:0,target:1,full:false})
})

test('a late limit uses current ratings once, including when there is no accessible journal', () => {
  const run = new ReviewRun('UTC')
  run.record(first,true,before)
  assert.equal(run.progress(before).full,false)
  run.setLimit('1')
  assert.equal(run.progress(before).full,true)
  run.load([event('one',before)])
  assert.deepEqual(run.progress(before),{done:1,target:1,full:true})
  assert.equal(run.missed.size,1)
  run.record(first,false,after)
  assert.equal(run.missed.size,0)
  run.extend(after)
  run.setLimit('5')
  assert.deepEqual(run.progress(after),{done:2,target:5,full:false})
  for (const invalid of [null,'0','NaN','-1','200','Infinity','2.5']) assert.equal(reviewLimit(invalid),0)
})

test('restoring pauses respects track filters and restores newest first', () => {
  const run = new ReviewRun()
  run.paused.push('one','two','three','four')
  assert.equal(run.restore(['two','one'],false),'two')
  assert.deepEqual(run.paused,['one','three','four'])
  assert.equal(run.restore(['three','one'],true),'three')
  assert.deepEqual(run.paused,['four'])
})
