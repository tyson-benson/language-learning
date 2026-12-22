const test = require('node:test')
const assert = require('node:assert/strict')
const {readSources,pack,assemble,sync,modulePace} = require('../tools/course-map.cjs')
const {courseMap,tracks,levels,audioLessons} = require('./audio-data')
const {readCourse} = require('../tools/course-reader.cjs')
const {build,buildFrom,brief} = require('../production/ja-aobane/plan.cjs')
const {minute,hour} = require('../production/ja-aobane/timing.cjs')

test('the generated map preserves the approved 1,272 issue keys, parents and time allocations',()=>{
  sync()
  const plan = build()
  // These keys are a minimum baseline. Additional content must not dilute the guide.
  const baseline = [
    ['B',10,1200],['I',20,1500],['A',40,1500],
    ['FB',10,600],['FI',16,750],['FA',24,750],
    ['SB',10,1200],['SI',12,1500],['SA',20,1500],
    ['LB',10,600],['LI',16,750],['LA',24,750]
  ]
  const markers = new Set()
  let target = 0
  for (const [prefix,count,minutes] of baseline) for (let i=1;i<=count;i++) {
    const id = prefix+String(i).padStart(2,'0')
    const m = plan.modules.get(id)
    assert.equal(m.targetMs,minutes*minute)
    target += m.targetMs
    markers.add(brief(plan,id).key)
    for (let slot=1;slot<=5;slot++) {
      const key = id+'-E0'+slot
      const row = plan.episodes.get(key)
      assert.equal(row.parent,id)
      assert.equal(row.sourceSlot,slot)
      assert.equal(row.targetMs,minutes*minute/5)
      assert.equal(row.ways.key,id+'-'+slot)
      const issue = brief(plan,key)
      assert.equal(issue.body.split('\n')[0],'<!-- aobane:'+key+' -->')
      markers.add(issue.key)
    }
  }
  assert.equal(markers.size,1272)
  assert.equal(target,3900*hour)
  assert.deepEqual(Array.from(courseMap.paths[0][1].arcs[0].entries,x=>x.module.id),['I01','I02','I11','I12','I03'])
})

test('legacy lessons and sessions map to the same measured records without changing issue ownership',()=>{
  const plan = build()
  const {aliases,sessions} = courseMap
  assert.equal(aliases['session:B01'],'B01-E03-S001')
  assert.equal(aliases['lesson:badge-mix-up'],'B01-E01-S009')
  assert.equal(aliases['lesson:meet-ren'],'B01-E01-S001')
  assert.equal(aliases['lesson:five-vowels'],'B01-E01-S002')
  for (const [name,id] of Object.entries(aliases)) {
    const [type,alias] = name.split(':')
    const key = type==='lesson' ? [...audioLessons.values()].find(a=>aliases['lesson:'+a.id]===id).practice : alias
    const original = plan.sessions.get(key)
    assert.equal(sessions.get(id),original.episode)
    assert.equal(plan.sessionsById.get(id),original)
  }
  assert.throws(()=>build({episodes:{},modules:{},sessions:[
    {id:'B01-E01-S009',episode:'B01-E01',title:'Repeat'}
  ]}),/duplicate session/)
  assert.throws(()=>build({episodes:{},modules:{},sessions:[
    {id:'B01-E01-S009',episode:'B01-E03',title:'Wrong location'}
  ]}),/Wrong session parent/)
})

test('inserting arcs, modules, episodes and sessions changes display order without shifting saved IDs',()=>{
  const source = readSources()
  const path = source.paths.find(p=>p.track==='core' && p.level==='beginner')
  path.arcs.unshift('ARC999')
  source.arcs.push({id:'ARC999',title:'Arrival',focus:'Find the platform.',modules:['M999']})
  source.modules.push({id:'M999',theme:'Arrival',targetMinutes:90,checkpoint:'M999-E01',
    episodes:[{id:'M999-E01',sourceSlot:1,targetMinutes:90,sessions:[]}]})
  const first = source.modules.find(m=>m.id==='B01')
  first.episodes[0].sessions.splice(1,0,'B01-E01-S010')
  first.episodes.splice(1,0,{id:'B01-E06',sourceSlot:6,targetMinutes:60,sessions:[]})
  const content = Array.from(courseMap.byId.values(),item=>({
    id:item.module.id,episodes:[...item.module.episodes].sort((a,b)=>a.sourceSlot-b.sourceSlot)
  }))
  content.find(m=>m.id==='B01').episodes.push({title:'Changing platforms'})
  content.push({id:'M999',episodes:[{title:'Arrival'}]})
  const next = assemble(pack(source),content,tracks,levels,[],modulePace)
  const entry = next.byId.get('B01')
  assert.equal(entry.arcId,'ARC001')
  assert.equal(entry.number,2)
  assert.equal(entry.module.targetMinutes,1200)
  const eps = entry.module.episodes
  assert.equal(eps[1].title,'Changing platforms')
  assert.equal(eps[2].id,'B01-E02')
  assert.equal(eps[2].title,courseMap.episodes.get('B01-E02').title)
  assert.equal(eps[2].targetMinutes,240)
  assert.equal(eps[0].sessions[9],courseMap.aliases['lesson:badge-mix-up'])
  assert.equal(next.paths[0][0].hours,200)
  assert.equal(next.paths[0][0].moduleHours,20)
})

test('the map rejects unreachable, misparented and ambiguous content before building',()=>{
  const source = readSources()
  const invalid = (change,error)=>{
    const copy = structuredClone(source)
    change(copy,copy.modules.find(m=>m.id==='B01'))
    assert.throws(()=>pack(copy),error)
  }
  invalid(s=>s.paths[0].arcs.push('ARC999'),/Missing arcs/)
  invalid(s=>s.arcs[0].modules.push('B01'),/Duplicate module placement/)
  invalid(s=>s.arcs[0].modules.shift(),/Unlisted or repeated module/)
  invalid((s,m)=>m.episodes[1].id='FB01-E01',/Invalid episode parent/)
  invalid((s,m)=>m.episodes[1].sourceSlot=1,/Duplicate source slot/)
  invalid((s,m)=>m.episodes[1].targetMinutes=0,/Incomplete episode/)
  invalid((s,m)=>m.episodes[1].sessions.push('B01-E01-S009'),/Invalid session parent/)
  invalid((s,m)=>m.episodes[0].sessions.push('B01-E01-S009'),/Duplicate session/)
  invalid(s=>s.aliases['lesson:meet-ren']='B01-E01-S999',/Unknown session alias/)
})

test('production briefs retain Ways, sessions and checkpoint ownership when episodes move',()=>{
  const reader = readCourse('ja-aobane')
  const m = reader.courseMap.byId.get('B01').module
  const [station,second,bus,fourth,checkpoint] = m.episodes
  m.episodes = [checkpoint,bus,station,second,fourth]
  const plan = buildFrom(reader)
  const row = plan.episodes.get('B01-E03')
  assert.equal(row.position,2)
  assert.equal(row.ways.key,'B01-3')
  assert.equal(row.sessions[0].canonicalId,'B01-E03-S001')
  assert.equal(row.targetMs,240*minute)
  assert.match(brief(plan,'B01-E05').body,/\*\*Independent checkpoint\*\*/)
  assert.match(brief(plan,'B01-E04').body,/\*\*Build towards\*\*/)
  assert.equal(build().episodes.get('B01-E03').position,3)
})
