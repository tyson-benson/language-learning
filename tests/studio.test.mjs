import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readCourse} from '../tools/course-reader.cjs'
import {aobane} from '../platform/aobane/adapter.ts'
import {dashboard} from '../platform/studio.ts'

function fixture() {
  // Accessing chapters through the source getter would load the whole podcast.
  const content = readCourse('ja-aobane')
  const mark = {}
  const db = {sessions:[], arrivals:{}, cards:{}, lastSession:{}}
  const actions = []
  let track = 0
  const studio = aobane({
    course:{id:'ja-aobane', root:'classes/'}, catalog:[], content,
    times:{'B01-01':'7 min'}, duration:()=>'4:00', clock:()=> '0:14',
    selected:()=>track, chooseTrack:n=>{track=n}, progress:()=>db,
    bookmark:id=>mark[id], status:()=>'device', mediaURL:url=>url,
    openArrival:n=>actions.push(['arrival',n]), start:n=>actions.push(['scene',n]),
    warmLesson:id=>actions.push(['warm',id]), openLesson:(play,id)=>actions.push(['play',id,play]),
    go:page=>actions.push(['go',page])
  })
  return {db, mark, studio, actions, model:()=>dashboard(studio,500)}
}

test('the story action resumes from the first scene without leaking to another track',()=>{
  const {db,studio,model} = fixture()
  studio.selectTrack('love')
  assert.equal(model().continueReading,false)
  db.lastChapter=0
  assert.equal(model().continueReading,true)
  studio.selectTrack('core')
  assert.equal(model().continueReading,false)
  studio.selectTrack('love')
  db.lastChapter=null
  assert.equal(model().continueReading,false)
})

test('typed reader uses story order, resolves all 24 stable sessions and routes to the original controllers',()=>{
  const {studio, actions, model} = fixture()
  const ids = new Set()
  for (const track of studio.reader.tracks) {
    studio.selectTrack(track.id)
    const data = model()
    assert.equal(data.track.id,track.id)
    assert.ok(data.audio.length)
    for (const item of data.sessions) ids.add(item.id)
  }
  assert.equal(ids.size,24)
  studio.selectTrack('core')
  assert.equal(model().next.id,'B01-E01-S001')
  assert.equal(model().next.time,'7 min')
  const badge = model().audio[1]
  studio.media.prepare(badge.id)
  studio.media.play(badge.id)
  studio.practice(badge.id)
  studio.practice('B01-E03-S001')
  studio.reviews.open()
  assert.deepEqual(actions,[['warm','badge-mix-up'],['play','badge-mix-up',true],['arrival',8],['scene',0],['go','review']])
  assert.throws(()=>studio.media.play('invalid'))
})

test('practice and audio bookmarks stay independent while due counts and session completion stay live',()=>{
  const {db,mark,studio,model} = fixture()
  db.arrivals['B01-01']={done:true}
  db.arrivals['B01-03']={inProgress:true,step:0}
  db.cards = {now:{at:500},later:{at:501}}
  assert.equal(model().done,1)
  assert.equal(model().next.title,'Two beats')
  assert.deepEqual(model().reviews,{due:1,total:2})
  db.lastSession.core='B01-E01-S009'
  mark['badge-mix-up']={index:1,position:14}
  assert.equal(model().next.audio.position,'Chapter 2 · 0:14')
  assert.equal(model().next.started,false)
  mark['badge-mix-up'].finished=true
  assert.equal(model().next.title,'Two beats')
  studio.selectTrack('snow')
  assert.equal(model().next.id,'SB01-E01-S001')
  assert.equal(model().done,0)
  assert.equal(model().reviews.due,1)
})

test('the dashboard projection accepts another language without any Aobane slots',()=>{
  const track={id:'city',title:'Paris'}
  const course={id:'fr-paris',language:'fr'}
  const model=dashboard({
    reader:{course,tracks:[track],sessions:()=>[{id:'market',trackId:'city',done:false}]},
    progress:{currentTrack:()=>track.id,lastSession:()=>undefined},
    reviews:{summary:()=>({total:0,due:0})},sync:{status:()=>'temporary'}
  },0)
  assert.equal(model.next.id,'market')
  assert.equal(model.status,'temporary')
})
