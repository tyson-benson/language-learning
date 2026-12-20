import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import vm from 'node:vm'
import {readCourse} from '../tools/course-reader.cjs'
import {resolveCourseLink} from '../platform/aobane/routes.ts'
import ProgressIds from '../web/shared/progress-ids.js'
import {parseGuestBackup} from '../platform/guest-store.ts'
import {inspectProgress, InvalidProgress} from '../platform/aobane/recovery.ts'

const course = {id:'ja-aobane',language:'ja'}
const content = readCourse(course.id)
const legacySlots = vm.runInNewContext(readFileSync(
  new URL('../web/courses/ja/aobane/legacy-slots.js',import.meta.url),'utf8') + '\nlegacySlots')
const progressIds = ProgressIds.create({...content, aliases:content.courseMap.aliases, legacySlots})
const fresh = () => ({
  current:0, tracks:[0,3,6,9], sessions:Array.from(content.scenes,()=>({})),
  cards:{}, readChapters:{}, arrivals:{}, slow:false, history:0
})
const inspect = async (state,loadSession=async()=>{}) => {
  const backup = JSON.stringify({version:1,courseId:course.id,language:course.language,exportedAt:99,state})
  return inspectProgress(parseGuestBackup(backup,course), {content,progressIds,fresh,loadSession})
}
const grade = {stage:3,at:2000000000001}

test('the original pre-index browser save and current export preview the same work without mutation', async()=>{
  const old = fresh()
  old.current = old.tracks[2] = 13
  old.sessions[0]={done:true,read:'First try',listen:'No audio evidence',spoke:'independent'}
  old.sessions[13]={step:2,attempt:{heard:true},visits:3}
  old.arrivals['B01-01']={done:true}
  old.arrivals['B01-02']={step:2,inProgress:true,attempt:{
    order:[4,2,3,0,1],round:1,read:[{done:true}],listen:[{heard:true,done:true},{misses:[1]}]
  }}
  old.arrivals['B01-09']={step:7,inProgress:true,attempt:{rounds:[
    {misses:[1],turn:0},null,null,null,null,null,null,{misses:[],turn:1,second:{heard:true,hint:true}}
  ]}}
  old.audioLessons={'badge-mix-up':{index:1,position:0.5},'window-seat':{index:0,position:0}}
  old.meetRen={index:1,position:1.2,scene:'clear',examples:'guided',chapterId:'C02',cueId:'Q001',cueOffset:1.2}
  old.lastChapter=26
  old.readChapters={LB01:true}
  old.history=9
  old.cards=Object.fromEntries(['intro-8-1','line-26-0','13-0','ex-A07-3','way:FB02-2:1','fd:hiragana:あ'].map(k=>[k,grade]))
  old.speechPractice={'B01-1':{notice:{0:true,1:false},say:{1:false}}}
  old.foundationPractice={desu:{0:{'レンです。':true}}}
  const indexed = progressIds.restore(old)
  const saved = JSON.stringify(indexed)
  const expected = {completed:2,cards:6,reviews:9,bookmarks:3,unknown:[]}
  const loads = []
  assert.deepEqual(await inspect(old),expected)
  assert.deepEqual(await inspectProgress(indexed,{content,progressIds,fresh,loadSession:async id=>loads.push(id)}),expected)
  assert.equal(JSON.stringify(indexed),saved)
  assert.deepEqual(loads.sort(),['B01-E01-S001','B01-E01-S009'])
  assert.deepEqual(await inspect({current:0,sessions:[{}],cards:{}}),
    {completed:0,cards:0,reviews:0,bookmarks:0,unknown:[]})
})

test('an unknown course item is reported before importing and cannot request its own package',async()=>{
  const state = fresh()
  state.arrivals['other-session']={done:true}
  state.readChapters.unknown=true
  state.cards={'way:other:1':grade,'ex-XX01-0':grade,'fd:hiragana:unknown':grade,'999-0':grade}
  state.audioLessons={'other-audio':{index:0,position:1},'window-seat':{chapterId:'C01',cueId:'Q999'}}
  const result = await inspect(state,async()=>assert.fail('unexpected package request'))
  assert.deepEqual(result.unknown.sort(),['other-session','unknown','way:other:1','ex-XX01-0',
    'fd:hiragana:unknown','999-0','other-audio','window-seat:Q999'].sort())
})

test('malformed renderer fields, partial attempts, unrecognised metadata and invalid grades fail closed',async()=>{
  const changes = [
    {sessions:[{read:'<b>Retried</b>'}]},
    {sessions:[{listen:{}}]},
    {sessions:[{step:2}]},
    {sessions:[{step:9,attempt:{}}]},
    {arrivals:{'B01-01':{inProgress:true,step:2,attempt:{read:[],listen:[{misses:1}],round:0}}}},
    {arrivals:{'B01-02':{inProgress:true,step:2,attempt:{read:[],listen:[],round:0,order:[0,1,2,3,5]}}}},
    {arrivals:{'B01-09':{inProgress:true,step:7,attempt:{rounds:[{activityId:'A008',turn:1,misses:[]}]}}}},
    {arrivals:{'B01-09':{inProgress:true,step:0,attempt:{rounds:[{turn:1,misses:[],second:{}}]}}}},
    {meetRen:{position:8,cueOffset:-1}},
    {speechPractice:{'B01-1':{notice:{0:'true'}}}},
    {foundationPractice:{desu:{0:null}}},
    {cards:{'fd:hiragana:<b>':grade}},
    {cards:{'way:greet:01':grade}},
    {cards:{'0-0':{stage:6,at:0}}},
    {retiredCards:[['1-0',grade]]},
    {extra:{private:'not a progress field'}}
  ]
  for (const data of changes) await assert.rejects(inspect({...fresh(),tracks:[0],...data}),Error,JSON.stringify(data))
})

test('moved aliases resolve to the correct lesson and duplicate targets cannot overwrite work',async()=>{
  const state = progressIds.snapshot({...fresh(),audioLessons:{'old-slug':{index:1,position:.5}}})
  state.progressIds.audio['old-slug']='B01-E01-S009'
  assert.deepEqual((await inspect(state)).unknown,[])
  state.audioLessons['badge-mix-up']={index:2,position:1}
  await assert.rejects(inspect(state))
})

test('every authored Foundations row and Ways audience remains importable',async()=>{
  const state = fresh()
  for (const [key,sheet] of content.sheets) {
    for (const row of [...sheet.rows,sheet.example]) if (row) state.cards['fd:'+key+':'+row[0]]=grade
  }
  for (const [key,entry] of content.entries) {
    entry.options.forEach((_,i)=>state.cards['way:'+key+':'+i]=grade)
  }
  assert.deepEqual((await inspect(state)).unknown,[])
})

test('a partial v2 index cannot silently reset a resume point or misassign a grade',async()=>{
  const old = {...fresh(),current:13,tracks:[0,3,13,9],lastChapter:12,
    cards:{'0-0':grade,'fd:hiragana:あ':grade},arrivals:{'B01-01':{done:true}},
    meetRen:{index:1,position:1.2},audioLessons:{'window-seat':{index:1,position:0.5}}}
  old.sessions[7]={done:true}
  const state = progressIds.snapshot(old)
  assert.deepEqual(await inspect(state),await inspect(old))
  for (const [field,key] of [['scenes',13],['scenes',3],['scenes',7],['cards','0-0'],
    ['arrivals','B01-01'],['audio','meet-ren'],['audio','window-seat']]) {
    const damaged = structuredClone(state)
    delete damaged.progressIds[field][key]
    await assert.rejects(inspect(damaged),/Invalid Aobane progress/,field+' '+key)
  }
  const missingReader = structuredClone(state)
  delete missingReader.progressIds.reader
  await assert.rejects(inspect(missingReader),/Invalid Aobane progress/)
  const missingTrack = structuredClone(state)
  missingTrack.progressIds.tracks.pop()
  await assert.rejects(inspect(missingTrack),/Invalid Aobane progress/)
})

test('course damage is distinct from unavailable packages and unknown content',async () => {
  await assert.rejects(inspect({...fresh(),sessions:[{read:'invalid'}]}),InvalidProgress)
  const offline = new Error('Package offline')
  await assert.rejects(inspect({...fresh(),meetRen:{index:0,position:1}},async()=>{throw offline}),
    error => error === offline)
  assert.deepEqual((await inspect({...fresh(),arrivals:{unknown:{done:true}}})).unknown,['unknown'])
})

test('renamed playlists preserve old links and portable progress through an upgrade and rollback',async()=>{
  const renamed = readCourse(course.id,file=>{
    const source = readFileSync(new URL('../web/'+file,import.meta.url),'utf8')
    if (!file.endsWith('/reader.js')) return source
    return `
      for (const [old,slug] of [['meet-ren','ren-at-the-station'],['badge-mix-up','badge-desk']]) {
        const lesson = stationAudio.find(a=>a.id===old)
        lesson.id = slug
        courseMap.aliases = {['lesson:'+slug]:lesson.sessionId,...courseMap.aliases}
      }
    `+source
  },{lazy:true})
  const moved = ProgressIds.create({...renamed, aliases:renamed.courseMap.aliases, legacySlots})
  assert.equal(renamed.renLesson.id,'ren-at-the-station')
  assert.equal(typeof renamed.audioLessons.get(renamed.renLesson.id).migrate,'function')
  for (const [old,slug] of [['meet-ren','ren-at-the-station'],['badge-mix-up','badge-desk']]) {
    const owner = content.courseMap.aliases['lesson:'+old]
    for (const key of [old,slug,owner]) {
      assert.deepEqual(resolveCourseLink('?lesson='+key,renamed),
        {kind:'audio',id:slug,packageId:owner,reference:undefined})
    }
    assert.throws(()=>renamed.audioLessons.get(slug).chapters,/Lesson package unavailable/)
  }

  const old = fresh()
  old.sessions[0]={done:true,visits:2}
  old.arrivals['B01-09']={step:7,inProgress:true,attempt:{stepId:'A008',rounds:[
    null,null,null,null,null,null,null,{activityId:'A008',misses:[],turn:1,second:{heard:true,hint:true}}
  ]}}
  old.meetRen={index:1,position:2.54,chapterId:'C02',cueId:'Q001',cueOffset:.25,delivery:'natural'}
  old.audioLessons={'badge-mix-up':{index:1,position:6.01,chapterId:'C02',cueId:'Q003',cueOffset:.25,delivery:'natural'}}
  old.history=26
  old.cards={'intro-8-1':grade,'0-0':grade}
  const original = progressIds.restore(old)
  const expected = {completed:1,cards:2,reviews:26,bookmarks:2,unknown:[]}
  for (const state of [old,original]) {
    const portable = parseGuestBackup(JSON.stringify({version:1,courseId:course.id,language:course.language,exportedAt:99,state}),course)
    assert.deepEqual(await inspectProgress(portable,{content:renamed,progressIds:moved,fresh,loadSession:renamed.loadPackage}),expected)
    const updated = moved.restore(portable)
    assert.deepEqual(updated.audioLessons['ren-at-the-station'],old.meetRen)
    assert.deepEqual(updated.audioLessons['badge-desk'],old.audioLessons['badge-mix-up'])
    const reloaded = moved.restore(JSON.parse(JSON.stringify(moved.snapshot(updated))))
    assert.deepEqual(await inspect(reloaded),expected)
    assert.deepEqual(progressIds.restore(reloaded),original)
  }
  const collision = {...old,audioLessons:{...old.audioLessons,'ren-at-the-station':old.meetRen}}
  await assert.rejects(inspectProgress(collision,{content:renamed,progressIds:moved,fresh,loadSession:renamed.loadPackage}),InvalidProgress)
})
