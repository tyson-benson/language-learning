const test = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const {join} = require('node:path')
const {tmpdir} = require('node:os')
const vm = require('node:vm')
const {compile,sync} = require('../tools/sessions.cjs')
const {reserveSession} = require('./session-fixture.cjs')
const {build} = require('../production/ja-aobane/plan.cjs')
const source=join(__dirname,'../courses/ja/aobane')
const root='modules/B01/episodes/E01'
function fixture(t) {
  const dir=fs.mkdtempSync(join(tmpdir(),'session-test-'))
  t.after(()=>fs.rmSync(dir,{force:true,recursive:true}))
  fs.cpSync(source,dir,{recursive:true})
  function edit(name,change) {
    const path=join(dir,name)
    const obj=JSON.parse(fs.readFileSync(path,'utf8'))
    change(obj)
    fs.writeFileSync(path,JSON.stringify(obj))
  }
  return {dir,edit}
}

test('the checked-in packages and their route match the measured B01 sessions',()=>{
  sync()
  const course=build()
  const baseline=Array.from({length:9},(_,i)=>course.sessionsById.get('B01-E01-S00'+(i+1)))
  baseline.push(course.sessionsById.get('B01-E03-S001'))
  const published = require('./public-sessions.cjs')
  for (const session of baseline) assert.deepEqual([session.id, session.ms],published[session.canonicalId])
  assert.equal(baseline[8].id,'B01-09')
})

test('a new sequence can be inserted from JSON without changing the catalogue or existing packages',t=>{
  const {dir,edit}=fixture(t)
  const episode=join(dir,root,'sessions')
  const id=reserveSession('B01-E01'), local=id.split('-').at(-1)
  fs.cpSync(join(episode,'S009'),join(episode,local),{recursive:true})
  assert.throws(()=>compile(dir),/Unlisted/)
  edit(root+'/episode.json',e=>e.sessions.splice(1,0,id))
  edit(root+'/sessions/'+local+'/session.json',s=>{
    s.id=id
    delete s.legacyKey
    s.audio.id='example-sequence'
    s.title=s.audio.title='An extra rehearsal'
  })
  edit('compat/v1-aliases.json',s=>s['lesson:example-sequence']=id)
  const files=compile(dir)
  const index=vm.runInNewContext(files.get('session-index.js')+';({arrivals,stationAudio,sessionRevisions})')
  assert.equal(index.arrivals[1].id,id)
  assert.equal(index.stationAudio[1].badge,'Beginner · B01 · Session 2')
  assert.equal(index.arrivals[2].id,'B01-02')
  assert.ok(index.sessionRevisions[id])
  for (const [path,data] of compile()) if (path.startsWith('packages/')) assert.equal(files.get(path),data)
})

test('a short station in another episode gets its permanent route without a lesson package',t=>{
  const {dir,edit}=fixture(t)
  const folder='modules/B01/episodes/E02'
  const id=reserveSession('B01-E02')
  const station=folder+'/sessions/'+id.split('-').at(-1)
  edit(folder+'/episode.json',e=>e.sessions.push(id))
  assert.throws(()=>compile(dir),/Unlisted or missing/)
  fs.cpSync(join(dir,root,'sessions/S004'),join(dir,station),{recursive:true})
  edit(station+'/session.json',s=>{
    s.id=id
    delete s.legacyKey
    delete s.audio
  })
  fs.rmSync(join(dir,station,'chapters'),{recursive:true,force:true})
  const files=compile(dir)
  const rows=vm.runInNewContext(files.get('session-index.js')+';arrivals')
  const entry=rows.find(s=>s.sessionId===id)
  assert.deepEqual([entry.id,entry.moduleId,entry.episodeId,entry.kind],[id,'B01','B01-E02','station'])
  assert.ok(!files.has('packages/'+id+'.js'))
  fs.writeFileSync(join(dir,station,'unlisted.json'),'{}')
  assert.throws(()=>compile(dir),/Unlisted or missing/)
})

test('promoted sessions reject misplaced metadata, ambiguous links and incomplete practice',t=>{
  const {dir,edit}=fixture(t)
  const station=root+'/sessions/S004/'
  const sequence=root+'/sessions/S009/'
  const scene='modules/B01/episodes/E03/sessions/S001/'
  const aliases='compat/v1-aliases.json'
  for (const [file,change,error] of [
    [aliases,a=>delete a['session:FB01'],/Missing legacy alias/],
    [aliases,a=>a['lesson:B01-09']='B01-E03-S001',/Ambiguous session alias/],
    [aliases,a=>a['lesson:B01-E01-S009']='B01-E03-S001',/Ambiguous session alias/],
    [station+'session.json',s=>s.episodeId='B01-E02',/Invalid session parent/],
    [station+'session.json',s=>delete s.legacyKey,/Invalid session or alias/],
    [station+'session.json',s=>s.kind='mission',/Unsupported session type/],
    [station+'session.json',s=>delete s.goal,/Missing station metadata/],
    [station+'practice.json',p=>p.sessionId='B01-E01-S009',/Reserved practice field/],
    [station+'practice.json',p=>p.listen.line=99,/Incomplete practice/],
    [station+'practice.json',p=>p.patternLine=99,/Incomplete practice/],
    [station+'practice.json',p=>p.speak.models=[p.speak.model,99],/Incomplete practice/],
    [station+'practice.json',p=>p.speak.models=[p.speak.model,p.speak.model],/Incomplete practice/],
    [station+'review.json',r=>r[0].line=99,/Missing review line/],
    [sequence+'session.json',s=>s.audio.track='fandom',/Invalid lesson/],
    [sequence+'practice.json',p=>delete p.steps[0].prompt,/Incomplete step/],
    [scene+'practice.json',p=>p.ep=2,/Invalid scene/],
    [scene+'practice.json',p=>delete p.reply,/Incomplete scene/]
  ]) {
    edit(file,change)
    assert.throws(()=>compile(dir),error)
    fs.copyFileSync(join(source,file),join(dir,file))
  }
  fs.rmSync(join(dir,scene),{recursive:true})
  assert.throws(()=>compile(dir),/Unlisted or missing/)
})

test('stale performances, invalid chapter clocks, duplicate IDs and missing illustrations fail the build',t=>{
  const {dir,edit}=fixture(t)
  const file=root+'/sessions/S009/chapters/C02.json'
  for (const [change,error] of [
    [c=>c.audioRevision='000000000000',/Stale audio/],
    [c=>c.versions.clear.at[0]=c.duration+100,/Invalid performance/],
    [c=>c.cues[0].id=c.cues[1].id,/duplicate/],
    [c=>c.slides[0].art='station.missing',/Invalid illustration/]
  ]) {
    edit(file,change)
    assert.throws(()=>compile(dir),error)
    fs.copyFileSync(join(source,file),join(dir,file))
  }
})
