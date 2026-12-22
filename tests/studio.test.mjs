import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readCourse} from '../tools/course-reader.cjs'
import {aobane} from '../platform/aobane/adapter.ts'
import {dashboard} from '../platform/studio.ts'
import {reserveSession} from './session-fixture.cjs'

// Accessing chapters through the source getter would load the whole podcast.
function fixture(content = readCourse('ja-aobane')) {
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
  return {content, db, mark, studio, actions, model:()=>dashboard(studio,500)}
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

test('typed reader uses story order, resolves all manifest sessions and routes to the original controllers',()=>{
  const {content, studio, actions, model} = fixture()
  const ids = new Set()
  for (const track of studio.reader.tracks) {
    studio.selectTrack(track.id)
    const data = model()
    assert.equal(data.track.id,track.id)
    assert.ok(data.audio.length)
    const paths = content.courseMap.paths[content.tracks.findIndex(t=>t.id===track.id)]
    const authored = paths.flatMap(path=>path.items.flatMap(item=>item.module.episodes.flatMap(e=>e.sessions)))
    assert.deepEqual(Array.from(data.sessions,item=>item.id),Array.from(authored))
    for (const item of data.sessions) ids.add(item.id)
  }
  assert.deepEqual(ids,new Set(content.courseMap.sessions.keys()))
  for (const [alias,id] of Object.entries(content.courseMap.aliases)) {
    if (alias.startsWith('session:')) assert.ok(ids.has(id),alias)
  }
  studio.selectTrack('core')
  assert.equal(model().next.id,'B01-E01-S001')
  assert.equal(model().next.time,'7 min')
  const badge = model().audio.find(item=>item.id==='B01-E01-S009')
  studio.media.prepare(badge.id)
  studio.media.play(badge.id)
  studio.practice(badge.id)
  studio.practice('B01-E03-S001')
  studio.reviews.open()
  const arrival = content.arrivals.findIndex(item=>item.id==='B01-09')
  const bus = content.scenes.findIndex(item=>item.ref==='B01')
  assert.deepEqual(actions,[['warm','badge-mix-up'],['play','badge-mix-up',true],['arrival',arrival],['scene',bus],['go','review']])
  assert.throws(()=>studio.media.play('invalid'))
})

test('after Meet Ren the dashboard offers Five vowels with separate audio and practice controls',()=>{
  const {studio, db, model, actions, mark, content} = fixture()
  db.arrivals['B01-01'] = {done:true}
  const {next, audio} = model()
  assert.equal(next.id,'B01-E01-S002')
  assert.equal(next.audio.title,'Five vowels')
  assert.equal(next.audio.image,'classes/lessons/five-vowels/ticket.webp')
  assert.deepEqual(Array.from(audio.slice(0,2),s=>s.id),['B01-E01-S001',next.id])
  studio.media.prepare(next.id)
  studio.media.play(next.id)
  mark['five-vowels']={index:3,position:14}
  assert.equal(model().next.audio.position,'Chapter 4 · 0:14')
  studio.practice(next.id)
  assert.deepEqual(actions,[['warm','five-vowels'],['play','five-vowels',true],
    ['arrival',content.sessions.get(next.id).index]])
  assert.equal(model().done,1)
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

test('dashboard opens a station without audio and resumes its sibling scene independently',()=>{
  const content = readCourse('ja-aobane')
  const episode = content.courseMap.episodes.get('B01-E02')
  const scene = {id:reserveSession(episode.id),kind:'pilot',index:content.scenes.length,title:'Another bus'}
  const station = {id:reserveSession(episode.id),kind:'arrival',index:content.arrivals.length,title:'Bus timetable'}
  episode.sessions = [scene.id,station.id]
  content.scenes.push({ref:scene.id,about:'Ask where to board'})
  content.arrivals.push({id:station.id,goal:'Read the departures',kind:'station'})
  for (const row of [station,scene]) {
    content.sessions.set(row.id,{...row,key:row.id,episodeId:episode.id,moduleId:'B01'})
  }
  const {studio,db,model,actions} = fixture(content)
  db.arrivals[station.id]={done:true}
  db.sessions[scene.index]={inProgress:true,step:1}
  const rows = model().sessions.filter(item=>episode.sessions.includes(item.id))
  assert.deepEqual(Array.from(rows,item=>item.id),episode.sessions)
  assert.equal(rows[1].audio,undefined)
  assert.equal(rows[1].done,true)
  assert.equal(rows[0].done,false)
  assert.equal(model().next.id,scene.id)
  studio.practice(station.id)
  studio.practice(scene.id)
  assert.deepEqual(actions,[['arrival',station.index],['scene',scene.index]])
})
