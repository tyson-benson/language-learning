import test from 'node:test'
import assert from 'node:assert/strict'
import {observeLesson} from '../platform/insights/listening.ts'

const session = 'B01-E01-S001'
const track = {id:'C02', duration:6, mode:'guided', versions:{guided:{}}, cues:[
  {id:'Q1', at:0, model:'x', take:'natural'}, {id:'Q2', at:2, model:'y', take:'practice'},
  {id:'Q3', at:4, translation:'z'}
]}

test('continuous coverage counts at 80% once per pass using the actual Japanese take', () => {
  const heard = []
  const play = observeLesson(session, e=>heard.push(e))
  play(track,0,1)
  play(track,1,1.59)
  assert.equal(heard.length,0)
  play(track,1.59,1.6)
  play(track,1.6,5.5)
  play(track,5.5,6)
  assert.deepEqual(heard.map(e=>[e.cueId,e.delivery,e.replay]),[['Q1','natural',false],['Q2','practice',false]])
  const other = {...track, mode:'clear', cues:[{id:'Q1', at:0, model:'x'}, ...track.cues.slice(1)]}
  play(other,0,2)
  assert.deepEqual(heard[2],{type:'listen', sessionId:session, chapterId:'C02', cueId:'Q1', delivery:'clear', replay:true})
})

test('seeks, split passes, take changes, missing owners and non-dialogue cannot manufacture coverage', () => {
  const heard = []
  const play = observeLesson(session,e=>heard.push(e))
  play(track,0,1)
  play(track,1.1,2)
  play(track,2,3)
  play({...track},3,4)
  play(track,4,6)
  play(track,6,6)
  play(track,6,0)
  observeLesson('',e=>heard.push(e))(track,0,6)
  play({...track,id:''},0,6)
  assert.deepEqual(heard,[])
})

test('single-take dialogue uses natural pace and stable IDs even on the final line',()=>{
  const heard = []
  const play = observeLesson(session,e=>heard.push(e))
  const single = {id:'C01', duration:3, mode:'practice', cues:[{at:0, model:'missing ID'}, {at:1, id:'Q1', model:'x'}]}
  play(single,0,3)
  play(single,1,3)
  play({...single,id:'C02'},1,3)
  assert.deepEqual(heard.map(e=>[e.delivery,e.replay]),[['natural',false],['natural',true],['natural',false]])
})
