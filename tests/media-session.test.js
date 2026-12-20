const test = require('node:test')
const assert = require('node:assert/strict')
const {readFileSync} = require('node:fs')
const {join} = require('node:path')
const vm = require('node:vm')
const {player,playlist} = require('../web/shared/platform')

const source = readFileSync(join(__dirname,'../web/shared/media-session.js'),'utf8')
const recording = (body='mp3', headers={}) =>
  new Response(body,{headers:{'content-type':'audio/mpeg',...headers}})
const settle = () => new Promise(resolve => setImmediate(resolve))

function session(fetch) {
  const env = {
    fetch, AbortController, Blob, URL, location:{protocol:'https:'},
    navigator:{connection:{effectiveType:'4g'}}
  }
  vm.runInNewContext(source,env)
  return {cache:env.LearningMedia.create(),env}
}
function element() {
  return {
    currentTime:0, paused:true,
    pause(){this.paused=true}, play(){this.paused=false},
    hasAttribute(key){return key in this}, removeAttribute(key){delete this[key]}, load(){}
  }
}

test('only three unique hints are retained, two run concurrently and stale requests are cancelled',async()=>{
  const pending=[]
  const {cache}=session((url,{signal})=>new Promise(resolve=>pending.push({url,signal,resolve})))
  cache.warm(['a','a','b','c','d'])
  cache.warm(['a','b','c'])
  assert.deepEqual(pending.map(r=>r.url),['a','b'])
  pending[0].resolve(recording())
  await settle()
  assert.deepEqual(pending.map(r=>r.url),['a','b','c'])
  assert.ok(cache.take('a') instanceof Blob)
  cache.warm(['e'])
  assert.ok(pending[1].signal.aborted && pending[2].signal.aborted)
  pending[1].resolve(recording())
  pending[2].resolve(recording())
  await settle()
  assert.equal(cache.take('b'),undefined)
  assert.equal(pending[3].url,'e')
  cache.clear()
  assert.ok(pending[3].signal.aborted)
})

test('file bundles, offline, constrained networks and Save-Data avoid speculative requests',()=>{
  let calls=0
  const {cache,env}=session(()=>calls++)
  for(const policy of [
    ()=>env.location.protocol='file:',
    ()=>{env.location.protocol='https:';env.navigator.onLine=false},
    ()=>{env.navigator.onLine=true;env.navigator.connection.saveData=true},
    ()=>{env.navigator.connection.saveData=false;env.navigator.connection.effectiveType='2g'}
  ]){
    policy()
    cache.warm(['a'])
    assert.equal(cache.enabled,false)
  }
  assert.equal(calls,0)
})

test('failed, oversized, partial and incorrect content all fall back to direct playback',async()=>{
  const fixtures=[
    ()=>{throw Error('CORS')},
    ()=>recording('small',{'content-length':'999999'}),
    ()=>recording(new Uint8Array(768*1024+1)),
    ()=>new Response('partial',{status:206,headers:{'content-type':'audio/mpeg'}}),
    ()=>new Response('<html></html>')
  ]
  for(const fetch of fixtures) {
    const {cache}=session(fetch)
    const audio=element()
    const clip=player(id=>id,()=>assert.fail('failed playback'),audio,cache)
    clip.warm(['spoken.mp3'])
    await settle()
    clip.play('spoken.mp3')
    assert.equal(audio.src,'spoken.mp3')
    assert.equal(audio.paused,false)
    clip.stop()
  }
})

test('an immediate tap cancels the pending hint and calls play synchronously',async()=>{
  let request, finish
  const {cache}=session((url,opts)=>new Promise(resolve=>{request=opts;finish=resolve}))
  const audio=element()
  const clip=player(id=>id,()=>assert.fail('failed playback'),audio,cache)
  clip.warm(['intro'])
  clip.play('intro')
  assert.ok(request.signal.aborted)
  assert.equal(audio.src,'intro')
  assert.equal(audio.paused,false)
  finish(recording())
  await settle()
  assert.equal(audio.src,'intro')
  assert.equal(cache.take('intro'),undefined)
  clip.stop()
})

test('exercise and review reuse a complete recording and release playback URLs on stop and finish',async t=>{
  const requested=[]
  const {cache}=session(async url=>{requested.push(url);return recording()})
  const audio=element()
  const clip=player(id=>'recordings/'+id,()=>assert.fail('failed playback'),audio,cache)
  const revoke=t.mock.method(URL,'revokeObjectURL')
  clip.warm(['intro'])
  await settle()
  clip.play('intro')
  const first=audio.src
  assert.match(first,/^blob:/)
  clip.play('intro',true)
  assert.equal(audio.playbackRate,.78)
  assert.match(audio.src,/^blob:/)
  audio.onended()
  assert.deepEqual(requested,['recordings/intro'])
  assert.deepEqual(revoke.mock.calls.map(c=>c.arguments[0]),[first,audio.src])
  clip.clear()
  assert.equal(cache.take('recordings/intro'),undefined)
})

test('the playlist warms next and short takes, reuses them with matching clocks and clears on close',async t=>{
  const requests=[]
  const {cache}=session(async url=>{requests.push(url);return recording()})
  const audio=element(), revoke=t.mock.method(URL,'revokeObjectURL')
  const cue=take=>[{at:0,take},{at:take==='natural'?2:4,take}]
  const scene={file:'scene.mp3',audioRevision:'abc',duration:10,cues:cue('natural'),
    versions:{practice:{file:'slow.mp3',duration:15,audioRevision:'def'},guided:{file:'long.mp3',duration:45}}}
  const tracks=[{file:'intro.mp3',cues:cue(),duration:5},scene,{file:'next.mp3',duration:40,cues:cue()}]
  const deck=playlist(tracks,'course/',()=>{},{},audio,cache)
  try {
    assert.equal(audio.preload,'auto')
    assert.equal(audio.paused,true)
    await settle()
    deck.load(1,2)
    const natural=audio.src
    assert.match(natural,/^blob:/)
    await settle()
    deck.replaceTracks([tracks[0],{...scene,...scene.versions.practice,cues:cue('practice')},tracks[2]])
    assert.match(audio.src,/^blob:/)
    assert.equal(audio.currentTime,4)
    assert.equal(audio.playbackRate,1)
    deck.replaceTracks(tracks)
    assert.match(audio.src,/^blob:/)
    assert.equal(audio.currentTime,2)
    assert.deepEqual(requests,['course/scene.mp3?v=abc','course/next.mp3','course/slow.mp3?v=def'])
    assert.equal(revoke.mock.calls[0].arguments[0],natural)
  } finally {deck.close()}
  assert.equal(cache.take('course/next.mp3'),undefined)
  assert.equal(revoke.mock.callCount(),3)
})

test('prefetch uses the bookmarked chapter and take, and an abandoned package cannot warm the wrong lesson',async()=>{
  const requests=[]
  const {env}=session(async url=>{requests.push(url);return recording()})
  let release
  const first={id:'one',sessionId:'E01-S001',path:'one/',chapters:[{file:'01.mp3'}]}
  const second={id:'two',sessionId:'E01-S002',path:'two/',chapters:[
    {file:'intro.mp3',id:'C01'},
    {file:'scene.mp3',id:'C02',versions:{clear:{file:'clear.mp3',audioRevision:'updated'}}}
  ]}
  const bookmark=Object.freeze({chapterId:'C02',index:0,scene:'clear'})
  const context=vm.createContext({...env,course:{root:'test/'},
    Learning:require('../web/shared/platform'),
    ProgressIds:require('../web/shared/progress-ids'),
    SessionPackages:{load:id=>id===first.sessionId ? new Promise(resolve=>{release=resolve}) : Promise.resolve()},
    CourseReader:{delivery:(_,settings)=>settings.scene},
    audioLessons:new Map([[first.id,first],[second.id,second]]),
    db:{audioLessons:{two:bookmark}},lessonPlayer:{clear(){}},studioView:{warmPlayer(){}}
  })
  vm.runInContext(readFileSync(join(__dirname,'../web/courses/ja/aobane/podcast.js'),'utf8'),context)
  const late=context.warmLesson(first.id)
  await context.warmLesson(second.sessionId)
  await context.warmLesson(second.id)
  release()
  await late
  assert.deepEqual(requests,['test/two/clear.mp3?v=updated'])
  assert.equal(bookmark.index,0)
  context.leaveLesson()
})
