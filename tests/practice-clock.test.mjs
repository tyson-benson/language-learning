import assert from 'node:assert/strict'
import test from 'node:test'
import {capture, observations} from '../platform/guest-events.ts'
import {replayLearning} from '../platform/learning-events.ts'
import {practiceClock} from '../platform/practice-clock.ts'

const sessionId = 'B01-E01-S009'
const help = {sessionId,type:'help',activityId:'A008',source:'transcript'}
const answer = {sessionId,type:'attempt',activityId:'A008',skillId:'speak',outcome:'supported'}

test('active time is one observed interval per save, including a turn change, even after replay',()=>{
  const clock = practiceClock()
  const stamp = {id:'phone',revision:1,sequence:0}
  const course = {id:'ja-aobane',language:'ja',revision:'first'}
  const before = {
    sessions:[],cards:{},arrivals:{desk:{inProgress:true,attempt:{stepId:'A008'}}},
    progressIds:{scenes:{},arrivals:{desk:sessionId},audio:{},cards:{}}
  }
  const after = structuredClone(before)
  after.arrivals.desk.attempt.stepId = 'A009'
  const events = [
    ...capture(before,before,stamp,course,[help],items=>clock.sample(items,200)),
    ...capture(before,after,stamp,course,[answer],items=>clock.sample(items,1250.4))
  ]
  assert.deepEqual(events.map(e=>e.type),['help','attempt','practice','active'])
  assert.equal(events[3].durationMs,1050)
  const state = replayLearning([...events,...events],events[0],Date.now())
  assert.equal(state.activeMs,1050)
  assert.equal(state.reviewCount,0)
  assert.equal(state.practice.get(sessionId).activityId,'A009')
  assert.deepEqual(observations(before,after,[answer]).map(e=>e.type),['attempt','practice'])
  assert.throws(()=>capture(before,after,stamp,course,[{type:'active',sessionId,durationMs:600}]))
})

test('practice time never bridges idle gaps, backgrounding, a new session or completion',()=>{
  const {sample,reset} = practiceClock()
  const item = at=>sample([answer],at)
  assert.equal(item(0),undefined)
  assert.equal(item(61_000),undefined)
  assert.equal(item(65_000).durationMs,4000)
  reset()
  assert.equal(item(65_500),undefined)
  assert.equal(sample([{...help,sessionId:'B01-E01-S010'}],66_000),undefined)
  assert.equal(item(66_500),undefined)
  assert.equal(sample([answer,{sessionId,type:'complete'}],67_000).durationMs,500)
  assert.equal(item(68_000),undefined)
  assert.equal(item(68_000),undefined)
  assert.equal(item(67_000),undefined)
})

test('replays, bookmarks, drills, grades and mixed sessions cannot add practice time',()=>{
  for (const batch of [[],[{type:'listen',sessionId}],[{type:'checkpoint',sessionId}],
    [{type:'review',sessionId}],[{...answer,sessionId:'reference'}],
    [help,{...answer,sessionId:'B01-E01-S010'}]]) {
    const {sample} = practiceClock()
    assert.equal(sample([help],100),undefined)
    assert.equal(sample(batch,500),undefined)
    assert.equal(sample([answer],1200),undefined)
  }
})
