const test = require('node:test')
const assert = require('node:assert/strict')
const ProgressIds = require('../web/shared/progress-ids.js')

const legacySlots = { tracks:['core','snow'], scenes:['B01','SB01'],
  arrivals:['B01-01','B01-09'], chapters:['LB01','LA07'] }
const aliases = {
  'session:B01':'B01-E03-S001', 'session:SB01':'SB01-E01-S001',
  'session:B01-01':'B01-E01-S001', 'session:B01-09':'B01-E01-S009',
  'lesson:meet-ren':'B01-E01-S001', 'lesson:badge-mix-up':'B01-E01-S009'
}
const catalog = {
  aliases, legacySlots,
  tracks:[{id:'snow'},{id:'core'}],
  scenes:[
    {ref:'SB01',trackId:'snow',cards:[['Hello']]},
    {ref:'I05',trackId:'core',cards:[['New']]},
    {ref:'B01',trackId:'core',cards:[['Station']]}
  ],
  arrivals:[
    {id:'B01-09', cards:[{id:'R002'},{id:'R001'}]},
    {id:'B01-01', cards:[{id:'R001'}]}
  ],
  chapters:[{id:'LA07',lines:[['Aki']]},{id:'LB01',lines:[['Ren']]}]
}
const reload = value=>JSON.parse(JSON.stringify(value))
const grade = stage=>({stage,at:2000000000000+stage})
function oldSave() {
  return {
    current:1, tracks:[0,1], sessions:[{done:true},{step:2,attempt:{heard:true}}],
    arrivals:{'B01-09':{inProgress:true,step:3},'future-session':{done:true}},
    lastChapter:1, readChapters:{LB01:true},
    meetRen:{index:4,position:3}, audioLessons:{'badge-mix-up':{index:1,position:11}},
    cards:{'intro-1-0':grade(1),'line-1-0':grade(2),'0-0':grade(3),'1-0':grade(4),
      'ex-A07-3':grade(5),'way:B01-1:0':grade(2),'fd:time:1':grade(2)},
    history:23, custom:{preserve:true}
  }
}

test('frozen v1 slots resolve independently of display order, with one grade per item',()=>{
  const {restore,snapshot}=ProgressIds.create(catalog)
  const old=oldSave()
  const db=restore(old)
  assert.deepEqual(old,oldSave())
  assert.equal(db.current,0)
  assert.deepEqual(db.tracks,[0,2])
  assert.deepEqual(db.sessions,[old.sessions[1],{},old.sessions[0]])
  assert.deepEqual(db.arrivals,old.arrivals)
  assert.equal(db.lastChapter,0)
  assert.deepEqual(db.readChapters,old.readChapters)
  assert.deepEqual(db.cards,{
    'intro-0-1':grade(1),'line-0-0':grade(2),'2-0':grade(3),'0-0':grade(4),
    'ex-A07-3':grade(5),'way:B01-1:0':grade(2),'fd:time:1':grade(2)
  })
  assert.equal(db.progressIds.version,2)
  assert.deepEqual(db.progressIds.cards['intro-0-1'],['B01-E01-S009','R001'])
  assert.deepEqual(db.progressIds.cards['line-0-0'],['LA07','L001'])
  assert.equal(db.progressIds.audio['badge-mix-up'],'B01-E01-S009')
  assert.equal(db.history,23)
  assert.deepEqual(db.custom,old.custom)
  assert.deepEqual(restore(reload(snapshot(db))),db)
})

test('saving new grades, moving units, and temporarily retiring pilots never duplicates history',()=>{
  const first=ProgressIds.create(catalog)
  const db=first.restore(oldSave())
  db.cards['intro-0-1']=grade(5)
  db.history++
  const moved=ProgressIds.create({...catalog,
    aliases:{...aliases,'session:new-id':'B01-E01-S009','lesson:new-title':'B01-E01-S009'},
    scenes:catalog.scenes.slice(1),
    arrivals:[catalog.arrivals[1], {id:'new-id',cards:[{id:'R001'}]}]
  })
  const updated=moved.restore(reload(first.snapshot(db)))
  assert.equal(updated.cards['intro-1-0'].stage,5)
  assert.equal(updated.arrivals['new-id'].step,3)
  assert.deepEqual(updated.audioLessons['new-title'],{index:1,position:11})
  assert.deepEqual(updated.retiredPilots['SB01-E01-S001'],db.sessions[0])
  assert.deepEqual(updated.retiredCards,[['0-0',grade(4),['SB01-E01-S001','R001']]])
  assert.equal(updated.cards['0-0'],undefined)
  const back=first.restore(reload(moved.snapshot(updated)))
  assert.deepEqual(back.sessions,db.sessions)
  assert.deepEqual(back.arrivals,db.arrivals)
  assert.deepEqual(back.cards,db.cards)
  assert.deepEqual(back.audioLessons,db.audioLessons)
  assert.equal(back.retiredCards,undefined)
  assert.equal(back.retiredPilots,undefined)
  assert.equal(back.history,24)
})

test('chapter and cue IDs survive new recordings and preserve dialogue delivery settings',()=>{
  const original={id:'C02',duration:24,cues:[{id:'Q001',at:0},{id:'Q002',at:8}]}
  const record={index:1,position:11.5,scene:'clear',examples:'practice'}
  ProgressIds.markAudio(record,original)
  assert.equal(record.chapterId,'C02')
  assert.equal(record.cueId,'Q002')
  const edited={...original,cues:[{id:'Q003',at:0},{id:'Q001',at:5},{id:'Q002',at:16}]}
  ProgressIds.resumeAudio(record,[edited])
  assert.equal(record.index,0)
  assert.equal(record.position,19.5)
  assert.equal(record.scene,'clear')
  assert.equal(record.examples,'practice')
  ProgressIds.resumeAudio(record,[{...edited,duration:18}])
  assert.ok(record.position>=16 && record.position<18)
  const old={index:1,position:9}
  ProgressIds.resumeAudio(old,[{},original])
  assert.deepEqual(old,{index:1,position:9})
})

test('v1 sequence resumes a second turn with help flags through step insertion and removal',()=>{
  const steps=['A001','A002','A003'].map(id=>({id}))
  const entry={inProgress:true,step:1,attempt:{rounds:[
    {misses:[1],turn:0},{misses:[],turn:1,help:true,second:{heard:true,text:true}}
  ]}}
  const inserted=[steps[0],steps[2],steps[1]]
  ProgressIds.resumeSteps(entry,inserted)
  assert.equal(entry.step,2)
  assert.equal(entry.attempt.stepId,'A002')
  assert.equal(entry.attempt.rounds[2].turn,1)
  assert.equal(entry.attempt.rounds[2].help,true)
  assert.deepEqual(entry.attempt.rounds[2].second,{heard:true,text:true})
  const again=reload(entry)
  ProgressIds.resumeSteps(again,steps.slice(1))
  assert.equal(again.step,0)
  assert.deepEqual(again.attempt.retiredRounds.A001.misses,[1])
  ProgressIds.resumeSteps(again,steps)
  assert.equal(again.step,1)
  assert.deepEqual(again.attempt.rounds[0].misses,[1])
  assert.equal(again.attempt.retiredRounds,undefined)
})

test('the active playlist owns each bookmark across a rename, including the original Ren slot',()=>{
  const first = ProgressIds.create(catalog)
  const moved = ProgressIds.create({...catalog,
    // The historical aliases deliberately come last.
    aliases:{'lesson:hello-ren':'B01-E01-S001','lesson:badge-desk':'B01-E01-S009',...aliases},
    audioLessons:new Map([['hello-ren',{}],['badge-desk',{}]])
  })
  const old = oldSave()
  const original = first.restore(old)
  for (const input of [old,original]) {
    const upgraded = moved.restore(reload(input))
    assert.ok(moved.canSave(upgraded))
    assert.equal(upgraded.meetRen,undefined)
    assert.deepEqual(upgraded.audioLessons,{'hello-ren':old.meetRen,'badge-desk':old.audioLessons['badge-mix-up']})
    assert.deepEqual(upgraded.progressIds.audio,{'hello-ren':'B01-E01-S001','badge-desk':'B01-E01-S009'})
    const saved = reload(moved.snapshot(upgraded))
    assert.deepEqual(moved.restore(saved),upgraded)
    assert.deepEqual(first.restore(saved),original)
  }
  const canonical = {...old, audioLessons:{'B01-E01-S009':old.audioLessons['badge-mix-up']}}
  assert.deepEqual(moved.restore(canonical),moved.restore(old))
})

test('overlapping legacy and current audio saves cannot silently replace either bookmark',()=>{
  const progress = ProgressIds.create(catalog)
  for (const slug of ['meet-ren','B01-E01-S001','B01-E01-S009']) {
    const db = oldSave()
    db.audioLessons[slug]={index:2,position:21}
    const before = reload(db)
    assert.equal(progress.canSave(progress.restore(db)),false,slug)
    assert.deepEqual(db,before)
  }
  const swapped=progress.restore(oldSave())
  swapped.progressIds.audio={'meet-ren':'B01-E01-S009','badge-mix-up':'B01-E01-S001'}
  assert.equal(progress.canSave(progress.restore(swapped)),false)
})
