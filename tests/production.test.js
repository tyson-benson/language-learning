const {test} = require('node:test')
const assert = require('node:assert/strict')
const {build,buildFrom,brief,wave,progress,sync} = require('../production/ja-aobane/plan.cjs')
const pilots = require('../production/ja-aobane/pilots.cjs')
const {estimate,minute,hour,model,label,reconcile} = require('../production/ja-aobane/timing.cjs')
const {readCourse} = require('../tools/course-reader.cjs')
const {lessonMixes} = require('./audio-data')
const baseline = require('./public-sessions.cjs')
const {buildFixture,sessions,extras} = require('./session-fixture.cjs')
const preview = require('../production/ja-aobane/github.cjs')
// Measure every playable session independently from later ledger sign-offs.
const reader = readCourse('ja-aobane')
const emptyLedger = {sessions:[],episodes:{},modules:{}}
const plan = buildFrom(reader,emptyLedger)

function checkInventory(plan,courseMap) {
  assert.equal(plan.sessions.size,courseMap.sessions.size)
  assert.equal(plan.sessionsById.size,courseMap.sessions.size)
  for (const [id,episode] of courseMap.episodes) {
    const row = plan.episodes.get(id)
    assert.deepEqual(row.sessions.map(s=>s.canonicalId),Array.from(episode.sessions),id)
    assert.equal(row.ms>0,episode.sessions.length>0,id)
    for (const session of row.sessions) {
      assert.equal(session.episode,id)
      assert.equal(plan.sessionsById.get(session.canonicalId),session)
      assert.equal(plan.sessions.get(session.id),session)
    }
  }
  for (const [id,[key,ms]] of Object.entries(baseline)) {
    assert.equal(plan.sessionsById.get(id).id,key)
    assert.equal(plan.sessions.get(key).ms,ms,id)
  }
}

test('the register covers every planned episode once, in story order, without crediting unproduced time',()=>{
  assert.equal(plan.modules.size,reader.courseMap.byId.size)
  assert.equal(plan.episodes.size,reader.courseMap.episodes.size)
  assert.equal(plan.bands.reduce((n,b)=>n+b.arcs,0),47)
  assert.equal(plan.targetMs,3900*hour)
  assert.equal(plan.paths.length,reader.tracks.length)
  assert.equal(plan.paths[0].ms,plan.bands.slice(0,3).reduce((n,b)=>n+b.ms,0))
  assert.equal(plan.paths[0].complete,false)
  assert.equal(plan.releasedMs,0)
  checkInventory(plan,reader.courseMap)
  assert.ok(plan.bands.every(b=>b.decision==='Finish planned work'))
  for (const b of plan.bands) {
    const sum = b.modules.flatMap(m=>m.episodes).reduce((n,e)=>n+e.targetMs,0)
    assert.equal(sum,b.targetMs)
  }
  assert.ok(Math.abs([...plan.sessions.values()].reduce((n,s)=>n+s.ms,0)-plan.ms)<.001)
})

test('the checked-in register and learner time estimates match the current ledger',()=>{
  const live = build()
  assert.ok(live.sessions.size>=plan.sessions.size)
  assert.ok(live.releasedMs<=live.ms)
  sync(live)
})

test('new scenes, sequences and station practice count once in their own episodes and reports',t=>{
  const {reader,plan:expanded,outputs} = buildFixture(t,{extraBus:true,station:true})
  checkInventory(expanded,reader.courseMap)
  const added = [...expanded.sessionsById.values()].filter(s=>!plan.sessionsById.has(s.canonicalId))
  const bus = expanded.sessions.get(sessions.scene.id)
  const sourceBus = plan.sessions.get('B01')
  const sequence = plan.sessions.get('B01-09')
  const station = expanded.sessions.get(extras.station.id)
  assert.equal(expanded.sessions.get(sessions.second.id).ms,sequence.ms)
  assert.equal(expanded.sessions.get(sessions.club.id).ms,sequence.ms)
  assert.equal(bus.components.audio,undefined)
  assert.deepEqual(bus.activities,sourceBus.activities.filter(a=>!['audio','clear'].includes(a.kind)))
  assert.equal(expanded.sessions.get(extras.bus.id).ms,bus.ms)
  assert.equal(station.components.speak,model.seconds.speak*1000)
  assert.equal(station.components.reflect,model.seconds.reflect*1000)
  assert.equal(station.components.audio,undefined)
  assert.deepEqual(station.activities.filter(a=>a.kind==='clip').map(a=>a.source),
    plan.sessions.get('B01-03').activities.filter(a=>a.kind==='clip').map(a=>a.source))
  const core = sequence.ms+2*bus.ms, fandom = sequence.ms+station.ms
  const delta = (row,base,ms)=>assert.ok(Math.abs(row.ms-base.ms-ms)<.001,row.key)
  delta(expanded.episodes.get('B01-E02'),plan.episodes.get('B01-E02'),sequence.ms+bus.ms)
  delta(expanded.episodes.get('B01-E03'),plan.episodes.get('B01-E03'),bus.ms)
  delta(expanded.episodes.get('FB01-E01'),plan.episodes.get('FB01-E01'),sequence.ms)
  for (const [id,ms] of [['B01',core],['FB01',fandom]]) {
    const module = expanded.modules.get(id)
    delta(module,plan.modules.get(id),ms)
    const track = p=>p.paths.find(t=>t.key===module.track)
    delta(track(expanded),track(plan),ms)
  }
  delta(expanded,plan,core+fandom)
  assert.equal(expanded.targetMs,plan.targetMs)
  const register = outputs['register.md']
  assert.ok(register.includes(expanded.sessions.size+' playable sessions across '+
    new Set(reader.courseMap.sessions.values()).size+' episodes'))
  for (const s of added) {
    const row = '| '+s.episode+' | '+s.title+' | '
    const matching = expanded.episodes.get(s.episode).sessions.filter(item=>item.title===s.title)
    assert.equal(register.split(row).length-1,matching.length,row)
    const csv = outputs['backlog.csv'].split('\n').find(line=>line.startsWith('"'+s.episode+'",'))
    assert.equal(Number(csv.split('","')[14]),expanded.episodes.get(s.episode).sessions.length)
  }
})

test('the ledger cannot hide missing practice, unlisted sessions or stale playlist ownership',()=>{
  const [first,...rest] = pilots(reader)
  const stale = {...first,id:'B01-E01-S999',canonicalId:'B01-E01-S999'}
  assert.throws(()=>buildFrom(reader,{...emptyLedger,sessions:[first]},rest),/Missing playable sessions/)
  assert.throws(()=>buildFrom(reader,emptyLedger,[stale,...rest]),/Unlisted session/)
  assert.throws(()=>buildFrom(reader,{...emptyLedger,sessions:[stale]}),/Unlisted session/)
  assert.throws(()=>buildFrom(reader,emptyLedger,[{...first,id:'wrong'},...rest]),/Wrong session key/)
  const audioLessons = new Map(reader.audioLessons)
  const lesson = audioLessons.get('meet-ren')
  audioLessons.set(lesson.id,{...lesson,practice:'removed'})
  assert.throws(()=>pilots({...reader,audioLessons}),/Unmatched audio lessons/)
  audioLessons.set(lesson.id,{...lesson,sessionId:stale.id})
  assert.throws(()=>pilots({...reader,audioLessons}),/Wrong playlist owner/)
})

test('every module can preview complete issue drafts for itself and its episodes without GitHub access',()=>{
  const seen = new Set()
  for (const m of plan.modules.values()) {
    const rows = wave(plan,m.key)
    assert.equal(preview(rows,[]).length,m.episodes.length+1)
    for (const row of rows) {
      assert.ok(!seen.has(row.key))
      seen.add(row.key)
      assert.ok(row.body.includes(row.parent ? plan.episodes.get(row.key).task : m.brief.checkpoint))
      assert.doesNotMatch(row.body,/undefined|\bNaN\b/)
      assert.equal(row.body.match(/^- \[ \] /gm).length,row.parent ? 32 : 30)
      assert.ok(row.title.length<256 && row.body.length<65536)
    }
  }
  assert.equal(seen.size,plan.modules.size+plan.episodes.size)
  assert.throws(()=>brief(plan,'B01-01'),/Unknown/)
  assert.throws(()=>wave(plan,'B01-E01'),/module/)
})

test('progress reports follow the course order and leave checklists to the live issues',()=>{
  const minutes = ms=>Number((ms/minute).toFixed(2))
  for (const m of plan.modules.values()) {
    const summary = progress(plan,m.key)
    assert.ok(summary.includes('Estimated first pass **'+minutes(m.ms)+' min**'))
    assert.deepEqual(summary.split('\n').filter(s=>s.startsWith('| '+m.key+'-E')).map(s=>s.split(' ')[1]),
      m.episodes.map(e=>e.key))
    for (const e of m.episodes) {
      const detail = progress(plan,e.key)
      assert.ok(detail.includes('Playable sessions **'+e.sessions.length+'**'))
      assert.equal(detail.includes('| Session |'),e.sessions.length>0)
      for (const s of e.sessions) assert.ok(detail.includes('| '+s.canonicalId+' · '+s.title+' | '+minutes(s.ms)+' |'))
      assert.doesNotMatch(detail,/\[[ x]\]|undefined|NaN/)
    }
  }
  assert.throws(()=>progress(plan,'B01-E01-S001'),/module or episode/)
})

test('progress separates playable time, optional activities and recorded sign-off',()=>{
  const extra = {episode:'B01-E01',title:'New | practice',id:'bonus',activities:[
    {id:'practice',kind:'timed',ms:4*hour,source:'timed task'},
    {id:'replay',kind:'audio',ms:hour,source:'bonus replay',optional:true}
  ]}
  const episodes = {'B01-E01':{review:'review link',release:'release link'}}
  const expanded = build({...emptyLedger,episodes,sessions:[extra]})
  const after = progress(expanded,'B01-E01')
  const before = progress(plan,'B01-E01')
  assert.ok(before.includes('Episode signed off **No**'))
  assert.ok(after.includes('Episode signed off **Yes**'))
  assert.ok(after.includes('min above target'))
  assert.ok(after.includes('New \\| practice | 240 |'))
  assert.equal(before.match(/Default audio [\d.]+ min/)[0],after.match(/Default audio [\d.]+ min/)[0])
  assert.ok(progress(expanded,'B01').includes('Episodes signed off **1 / 5**'))
})

test('Meet Ren counts exactly the default mix, one separate Clear replay, and distinct practice work',()=>{
  const session = plan.sessions.get('B01-01')
  const c = session.components
  const playback = lessonMixes({scene:'natural',examples:'guided'}).reduce((n,t)=>n+Math.round(t.duration*1000),0)
  assert.equal(c.audio,playback)
  assert.equal(c.clear,Math.round(lessonMixes({scene:'clear',examples:'guided'})[7].duration*1000))
  assert.equal(c.mcq,2*model.seconds.mcq*1000)
  assert.equal(c.speak,model.seconds.speak*1000)
  assert.equal(c.listen,model.seconds.listen*1000)
  assert.equal(session.display,'7 min')
  for (const id of ['FB01','SB01','LB01']) {
    assert.ok(plan.sessions.get(id).components.audio>0)
    assert.equal(plan.sessions.get(id).components.clear,undefined)
  }
})

test('Five vowels counts one guided route, the Clear replay and all five listening prompts',()=>{
  const session = plan.sessions.get('B01-02')
  const c = session.components
  assert.equal(session.episode,'B01-E01')
  assert.equal(session.display,'8 min')
  assert.equal(session.activities.filter(a=>a.kind==='audio').length,8)
  assert.equal(c.audio,195785)
  assert.equal(c.clear,3275)
  assert.equal(c.clip,6220)
  for (const [kind,count] of Object.entries({mcq:6,listen:5,recall:3,reflect:1}))
    assert.equal(c[kind],count*model.seconds[kind]*1000,kind)
})

test('the guest list counts one route through eight chapters and fifteen activities',()=>{
  const session = plan.sessions.get('B01-09')
  const c = session.components
  assert.equal(session.episode,'B01-E01')
  assert.equal(session.display,'20 min')
  assert.equal(c.audio,282383)
  assert.equal(c.clear,9489)
  assert.equal(c.clip,28080)
  for (const [kind,count] of Object.entries({mcq:7,listen:4,speak:8,recall:4,reflect:8}))
    assert.equal(c[kind],count*model.seconds[kind]*1000,kind)
  assert.ok(c.english>0 && c.japanese>0)
  assert.equal(session.activities.filter(a=>a.kind==='audio').length,8)
})

test('a standard route excludes detours, rejects invalid rows and keeps short unit fractions',()=>{
  const estimateRows = activities=>estimate({id:'one',activities},'Intermediate').ms
  const text = {id:'a',kind:'read',enWords:220,jaChars:120}
  const media = {id:'b',kind:'clear',ms:10719,source:'reviewed take'}
  assert.equal(estimateRows([text,media,{id:'c',kind:'speak',count:3,optional:true}]),2*minute+10719)
  assert.equal(estimateRows([{id:'review',kind:'review',count:10}]),120000)
  assert.throws(()=>estimateRows([text,text]),/repeated/)
  assert.throws(()=>estimateRows([text,{id:'x',kind:'mystery',count:1}]),/Unknown/)
  assert.throws(()=>estimateRows([{...text,enWords:-1}]),/Invalid/)
  assert.throws(()=>estimateRows([{...media,ms:0}]),/timing/)
  assert.throws(()=>estimateRows([media,{...media,id:'other'}]),/Duplicate Clear/)
  assert.equal(label(424092),'7 min')
  assert.equal(label(33.53*minute),'35 min')
  assert.equal(label(151*minute),'2 h 30 min')
  assert.equal(label(5.4*hour),'5 h 30 min')
  assert.equal(label(0),'Unproduced')
})

test('a sign-off needs supporting evidence and uses unrounded time, even for a useful overrun',()=>{
  const evidence = {review:'review record',release:'release record'}
  const input = {episodes:{'B01-E01':evidence},modules:{},sessions:[]}
  const base = build(input)
  assert.equal(base.releasedMs,base.episodes.get('B01-E01').ms)
  assert.equal(base.modules.get('B01').complete,false)
  assert.throws(()=>build({...input,modules:{B01:evidence}}),/Unreleased/)
  const empty = [...plan.episodes.values()].find(e=>!e.ms)
  const noClear = [...plan.episodes.values()].find(e=>e.ms && e.sessions.every(s=>!s.components.clear))
  assert.throws(()=>build({...input,episodes:{[empty.key]:evidence}}),/No material/)
  assert.throws(()=>build({...input,episodes:{[noClear.key]:evidence}}),/Clear replay/)
  assert.throws(()=>build({...input,episodes:{'B01-E01':{}}}),/evidence/)
  const extra = {episode:'B01-E01',title:'Extension',id:'new-session',
    activities:[{id:'one',kind:'timed',ms:4*hour,source:'verified independent activities'}]}
  const expanded = build({...input,sessions:[extra]})
  assert.equal(expanded.releasedMs,base.releasedMs+4*hour)
  assert.equal(expanded.targetMs,base.targetMs)
  assert.throws(()=>build({...input,sessions:[extra,extra]}),/duplicate/)
})

test('shortfalls are assessed within the completed level against its own episode and arc size',()=>{
  const outcome = gap=>reconcile({targetMs:200*hour,ms:(200-gap)*hour,complete:true,episodeMs:4*hour,arcMs:100*hour})
  assert.equal(outcome(-10),'Keep overrun')
  assert.equal(outcome(0),'On target')
  assert.equal(outcome(1),'Extend practice')
  assert.equal(outcome(6),'Scope extra episodes')
  assert.equal(outcome(20),'Scope new module')
  assert.equal(outcome(80),'Scope new arc')
})

test('B01 reaches the guesthouse in order with an eight-chapter lesson before every practice',()=>{
  const route = plan.modules.get('B01').episodes.flatMap(e=>e.sessions)
  assert.deepEqual(route.map(s=>s.canonicalId),[
    ...Array.from({length:9},(_,i)=>'B01-E01-S00'+(i+1)),
    'B01-E02-S001','B01-E03-S001','B01-E04-S001','B01-E05-S001'
  ])
  for (const session of route) {
    const order = session.activities.map(a=>a.kind)
    assert.deepEqual(order.slice(0,9),[...Array(8).fill('audio'),'clear'],session.canonicalId)
    assert.ok(session.components.clear>0)
    assert.ok(session.components.listen>0,session.canonicalId)
    // The five individual sounds use short spoken recalls.
    assert.ok(session.components[session.id==='B01-02'?'recall':'speak']>0,session.canonicalId)
    assert.equal(order.filter(k=>k==='audio').length,8)
  }
  const challenge = route.at(-1).activities
  assert.equal(route.at(-1).components.speak,6*model.seconds.speak*1000)
  for (const [kind,total] of [['mcq',4],['listen',2],['speak',3],['recall',3]])
    assert.equal(challenge.filter(a=>a.kind===kind).length,total,kind)
})
