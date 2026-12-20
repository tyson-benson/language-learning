const test = require('node:test')
const assert = require('node:assert/strict')
const {readFileSync} = require('node:fs')
const vm = require('node:vm')
const data = require('./audio-data.js')
const {timeline} = require('../platform/player/playhead.ts')

const podcast = readFileSync(require.resolve('../web/courses/ja/aobane/podcast.js'),'utf8')

// Exercise the live course adapter without classic player elements or event
// listeners. The view receives a clock tick even when the caption is unchanged.
function player(id) {
  const actions = [], updates = []
  let api, report, tracks
  const deck = {
    load(index){ actions.push(['load',index]) },
    seek(at,play=true){ actions.push(['seek',at,play]) },
    replaceTracks(next){ tracks = next }
  }
  const root = {}
  const context = {
    ...data, CourseReader:data, course:{root:''}, db:{tracks:[],sessions:data.scenes.map(()=>({}))},
    WordGuide:{...data.WordGuide,mount:scope=>{ assert.equal(scope,root); return {update(){}} }},
    main:{querySelector:selector=>{assert.equal(selector,'.pod'); return root}},
    $:id=>{assert.equal(id,'modal'); return {open:false}},
    cleanup(){}, rememberSession(){}, lessonLink(){}, nav(){}, topPage(){},
    SessionPackages:{has:()=>true}, ProgressIds:{resumeAudio(){}},
    Shelf:{isOpen:false}, sessionProgress:{playback:()=>()=>{}},
    Learning:{playlist(lesson,base,redraw){ tracks=lesson; report=redraw; return deck }},
    studioView:{enabled:true,showPlayer(host,page,start){
      api=page.api
      start((...args)=>updates.push(args))
    }}
  }
  vm.runInNewContext(podcast,context)
  context.openLesson(false,id)
  function tick(position) {
    const frame = {track:tracks[0],index:0,line:0,word:-1,mark:-1,position,playing:false,finished:false}
    report(frame)
    return frame
  }
  return {api,actions,updates,tick}
}

test('player events use the active recording and distinguish paused scrubs from transcript jumps',()=>{
  const {api,actions,updates,tick} = player('meet-ren')
  const first = tick(0)
  const next = tick(.1)
  assert.equal(updates[0][1].track,first.track)
  assert.equal(updates[0][2],first)
  assert.deepEqual(updates[1],[undefined,undefined,next])
  api.seek(1.25)
  api.playLine(1)
  assert.deepEqual(actions,[['seek',1.25,false],['seek',first.track.cues[1].at,true]])

  const short = player('club-chat')
  short.tick(0)
  short.api.playLine(1)
  assert.deepEqual(short.actions,[['load',1]])
})

test('the playhead tracks exact seeks and updates accessible time when the duration changes',()=>{
  const labels = []
  const slider = {
    setAttribute(name,value){ assert.equal(name,'aria-valuetext'); labels.push(value) },
    style:{setProperty(name,value){ assert.equal(name,'--played'); this.played=value }}
  }
  const elapsed = {}
  const tick = timeline(slider,elapsed,seconds=>String(Math.round(seconds)))
  tick({position:2,track:{duration:10}})
  tick({position:2.25,track:{duration:10}})
  assert.equal(slider.value,'2.25')
  assert.equal(slider.style.played,'22.5%')
  assert.deepEqual(labels,['2 of 10'])
  tick({position:2.25,track:{duration:20}})
  assert.equal(slider.max,'20')
  assert.equal(slider.style.played,'11.25%')
  tick({position:0,track:{duration:20}})
  assert.equal(elapsed.textContent,'0')
  assert.deepEqual(labels,['2 of 10','2 of 20','0 of 20'])
})
