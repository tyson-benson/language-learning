const test = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const {join} = require('node:path')
const {tmpdir} = require('node:os')
const vm = require('node:vm')
const {compile,sync} = require('../tools/sessions.cjs')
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

test('the checked-in packages and their route match B01 and keep the original study times',()=>{
  sync()
  const course=build()
  const baseline=Array.from({length:9},(_,i)=>course.sessionsById.get('B01-E01-S00'+(i+1)))
  baseline.push(course.sessionsById.get('B01-E03-S001'))
  assert.equal(Math.round(baseline.reduce((n,s)=>n+s.ms,0)/1000),3364)
  assert.equal(baseline[8].id,'B01-09')
})

test('a new sequence can be inserted from JSON without changing the catalogue or existing packages',t=>{
  const {dir,edit}=fixture(t)
  const episode=join(dir,root,'sessions')
  fs.cpSync(join(episode,'S009'),join(episode,'S010'),{recursive:true})
  assert.throws(()=>compile(dir),/Unlisted/)
  edit(root+'/episode.json',e=>e.sessions.splice(1,0,'B01-E01-S010'))
  edit(root+'/sessions/S010/session.json',s=>{
    s.id='B01-E01-S010'
    delete s.legacyKey
    s.audio.id='example-sequence'
    s.title=s.audio.title='An extra rehearsal'
  })
  edit('compat/v1-aliases.json',s=>s['lesson:example-sequence']='B01-E01-S010')
  const files=compile(dir)
  const index=vm.runInNewContext(files.get('session-index.js')+';({arrivals,stationAudio,sessionRevisions})')
  assert.equal(index.arrivals[1].id,'B01-E01-S010')
  assert.equal(index.stationAudio[1].badge,'Beginner · B01 · Session 2')
  assert.equal(index.arrivals[2].id,'B01-02')
  assert.ok(index.sessionRevisions['B01-E01-S010'])
  for (const [path,data] of compile()) if (path.startsWith('packages/')) assert.equal(files.get(path),data)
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
