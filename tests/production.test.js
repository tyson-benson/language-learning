const {test} = require('node:test')
const assert = require('node:assert/strict')
const {build,brief,wave,sync} = require('../production/ja-aobane/plan.cjs')
const {estimate,minute,hour,model,label,reconcile} = require('../production/ja-aobane/timing.cjs')
const {arrivals,scenes,lessonMixes} = require('./audio-data')
const preview = require('../production/ja-aobane/github.cjs')
// Keep the pilot fixture independent from later session additions and sign-offs.
const plan = build({sessions:[],episodes:{},modules:{}})

test('the register covers every planned episode once, in story order, without crediting unproduced time',()=>{
  assert.equal(plan.modules.size,212)
  assert.equal(plan.episodes.size,1060)
  assert.equal(plan.bands.reduce((n,b)=>n+b.arcs,0),47)
  assert.equal(plan.targetMs,3900*hour)
  assert.equal(plan.paths.length,4)
  assert.equal(plan.paths[0].ms,plan.bands.slice(0,3).reduce((n,b)=>n+b.ms,0))
  assert.equal(plan.paths[0].complete,false)
  assert.equal(plan.releasedMs,0)
  assert.equal([...plan.episodes.values()].filter(e=>e.ms).length,16)
  assert.equal(plan.sessions.size,24)
  assert.equal(plan.episodes.get('B01-E01').sessions.length,arrivals.length)
  assert.equal(plan.episodes.get('B01-E03').sessions[0].id,'B01')
  assert.equal(plan.episodes.get('B01-E02').ms,0)
  assert.ok(plan.bands.every(b=>b.decision==='Finish planned work'))
  for (const s of scenes) assert.equal(plan.sessions.get(s.ref).episode,s.ref+'-E0'+s.ep)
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

test('every module can preview its own six complete issue drafts without GitHub access',()=>{
  const seen = new Set()
  for (const m of plan.modules.values()) {
    const rows = wave(plan,m.key)
    assert.equal(preview(rows,[]).length,6)
    for (const row of rows) {
      assert.ok(!seen.has(row.key))
      seen.add(row.key)
      assert.ok(row.body.includes(row.parent ? plan.episodes.get(row.key).task : m.brief.checkpoint))
      assert.doesNotMatch(row.body,/undefined|\bNaN\b/)
      assert.equal(row.body.match(/^- \[ \] /gm).length,row.parent ? 32 : 30)
      assert.ok(row.title.length<256 && row.body.length<65536)
    }
  }
  assert.equal(seen.size,1272)
  assert.throws(()=>brief(plan,'B01-01'),/Unknown/)
  assert.throws(()=>wave(plan,'B01-E01'),/module/)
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
  assert.equal(plan.sessions.get('B01-02').components.mcq,6*model.seconds.mcq*1000)
  for (const id of ['FB01','SB01','LB01']) {
    assert.ok(plan.sessions.get(id).components.audio>0)
    assert.equal(plan.sessions.get(id).components.clear,undefined)
  }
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
  assert.throws(()=>build({...input,episodes:{'B01-E02':evidence}}),/No material/)
  assert.throws(()=>build({...input,episodes:{'B01-E03':evidence}}),/Clear replay/)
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
