const test = require('node:test')
const assert = require('node:assert/strict')
const {readFileSync} = require('node:fs')
const {join} = require('node:path')
const {readCourse} = require('../tools/course-reader.cjs')

const read = file => readFileSync(join(__dirname,'../web',file),'utf8')

test('the production reader needs only trusted course data and local packages',()=>{
  const files = []
  const course = readCourse('ja-aobane',file=>{
    files.push(file)
    return read(file)
  })
  assert.equal(files[0],'catalog.js')
  const views = ['app','audio','podcast','packages','word-guide','badge-desk','arrivals',
    'love','shelf','ways','foundations','study-times']
  for (const name of views) assert.equal(files.some(f=>f.endsWith('/'+name+'.js')),false,name)
  assert.ok(course.audioLessons.get('meet-ren').chapters.length)
  assert.equal(course.sequence(course.arrivals.find(a=>a.id==='B01-09')).steps.length,15)
  assert.equal(course.sheets.get('hiragana').title,'Hiragana')
  assert.equal(course.entries.get('B01-1').ref,'B01')
})

test('the planner and interactive player select identical recordings for each counted activity',()=>{
  const browser = require('./audio-data')
  const {build} = require('../production/ja-aobane/plan.cjs')
  const plan = build()
  for (const lesson of browser.audioLessons.values()) {
    const session = plan.sessions.get(lesson.practice)
    for (const scene of ['natural','clear']) {
      const tracks = browser.lessonMixes({scene,examples:'guided'},lesson)
      const expected = scene==='natural' ? tracks :
        lesson.chapters[lesson.replay]?.versions?.clear ? [tracks[lesson.replay]] : []
      const kind = scene==='natural' ? 'audio' : 'clear'
      const activities = session.activities.filter(a=>a.kind===kind)
      assert.deepEqual(Array.from(activities,a=>[a.source,a.ms]),
        Array.from(expected,t=>[lesson.path+t.file,Math.round(t.duration*1000)]),lesson.id+' '+scene)
    }
  }
})

test('an unknown course or missing package registration fails before reporting time',()=>{
  assert.throws(()=>readCourse('../other',file=>{
    assert.equal(file,'catalog.js')
    return read(file)
  }),/No headless course reader/)
  assert.throws(()=>readCourse('ja-aobane',file=>file.includes('/packages/') ? '' : read(file)),
    /Lesson package unavailable/)
})

test('the manifest has exactly one playable entry per session and retains public player keys',()=>{
  const course = readCourse('ja-aobane',read,{lazy:true})
  const {sessions,courseMap,arrivals,scenes} = course
  assert.equal(sessions.size,courseMap.sessions.size)
  assert.equal(sessions.size,arrivals.length+scenes.length)
  for (const [id,episodeId] of courseMap.sessions) {
    const entry = sessions.get(id)
    assert.equal(entry.id,id)
    assert.equal(entry.episodeId,episodeId)
    assert.equal(entry.moduleId,episodeId.split('-')[0])
    const row = (entry.kind==='pilot' ? scenes : arrivals)[entry.index]
    assert.equal(entry.key,row.ref ?? row.id)
    assert.equal(row.sessionId,id)
    assert.equal(row.episodeId,episodeId)
    assert.equal(row.moduleId,entry.moduleId)
    assert.equal(row.title,entry.title)
  }
  for (const [id,[key]] of Object.entries(require('./public-sessions.cjs'))) {
    assert.equal(sessions.get(id).key,key)
    if (key!==id) assert.equal(courseMap.aliases['session:'+key],id)
  }
  for (const [slug,id] of Object.entries({
    'meet-ren':'B01-E01-S001','five-vowels':'B01-E01-S002','badge-mix-up':'B01-E01-S009','club-chat':'FB01-E01-S001',
    'lodge-introductions':'SB01-E01-S001','window-seat':'LB01-E01-S001'
  })) {
    assert.equal(courseMap.aliases['lesson:'+slug],id)
    assert.ok([...course.audioLessons.values()].some(a=>a.practice===sessions.get(id).key),slug)
  }
})

test('the reader rejects missing, duplicate, orphaned and incorrectly routed sessions before playback',()=>{
  function reject(change,error) {
    const source = file=>file.endsWith('/reader.js') ? change+'\n'+read(file) : read(file)
    assert.throws(()=>readCourse('ja-aobane',source,{lazy:true}),error,change)
  }
  reject("scenes.splice(scenes.findIndex(s=>s.ref==='FB01'),1)",/Missing playable session FB01-E01-S001/)
  reject('arrivals.push({...arrivals[0]})',/Duplicate playable session/)
  reject("courseMap.sessions.delete('B01-E03-S001')",/Orphaned playable session B01-E03-S001/)
  reject("scenes.find(s=>s.ref==='B01').ep=2",/Wrong episode or module for B01-E03-S001/)
  reject("arrivals[0].moduleId='FB01'",/Wrong episode or module/)
  reject("courseMap.aliases['session:B01-01']='B01-E01-S002'",/Wrong session alias/)
  reject("courseMap.aliases['lesson:club-chat']='B01-E01-S001'",/Wrong session for audio lesson/)
  reject("courseMap.aliases['lesson:missing']='unpublished'",/Unresolved lesson alias/)
  reject("sessionRevisions['FB01-E01-S001']='test'",/Orphaned lesson package/)
  reject("delete sessionRevisions['B01-E01-S009']",/Missing lesson package/)
  reject("arrivals[0].lines[0].clip='absent'",/Invalid word guide/)
  reject("scenes.find(s=>s.ref==='B01').answer='いいえ'",/Wrong recording/)
  reject("arrivals[0].way='missing'",/Unknown Way/)
})

test('the inventory, practice and short dialogue metadata need no eagerly loaded packages',()=>{
  const files = []
  const course = readCourse('ja-aobane',file=>{
    if (file.includes('/packages/')) files.push(file)
    return read(file)
  },{lazy:true})
  const badge = course.sessions.get('B01-E01-S009')
  assert.equal(badge.packageId,badge.id)
  const practice = course.arrivals[badge.index]
  assert.ok(course.audioLessons.get('club-chat').chapters.length)
  assert.equal(course.sessions.get('FB01-E01-S001').packageId,undefined)
  assert.throws(()=>course.sequence(practice),/Lesson package unavailable/)
  assert.throws(()=>course.loadPackage('../other'),/Unknown lesson package/)
  assert.deepEqual(files,[])
  const data = course.loadPackage(badge.id)
  assert.equal(course.sequence(practice),data.sequence)
  assert.equal(course.audioLessons.get('badge-mix-up').chapters,data.chapters)
  assert.equal(course.loadPackage(badge.id),data)
  assert.deepEqual(files,['courses/ja/aobane/packages/B01-E01-S009.js'])
  assert.throws(()=>course.audioLessons.get('meet-ren').chapters,/Lesson package unavailable/)
})

test('word guide links are verified on demand before a package can be played',()=>{
  const course = readCourse('ja-aobane',file=>{
    const source = read(file)
    return file.includes('/packages/') ? source
      .replace('"mentions":["san"','"mentions":["missing-mention"')
      .replace('"alternate":{"clips":["intro-12"','"alternate":{"clips":["missing-clip"') : source
  },{lazy:true})
  assert.throws(()=>course.loadPackage('B01-E01-S001'),/Invalid word guide missing-mention/)
  assert.throws(()=>course.loadPackage('B01-E01-S009'),/Invalid word guide missing-clip/)
  assert.throws(()=>course.audioLessons.get('meet-ren').chapters,/Lesson package unavailable/)
})

test('another language can expose its own inventory without Japanese globals or packages',()=>{
  const french = {id:'fr-riverside',root:'courses/fr/riverside/',content:['course.js']}
  const source = file=>{
    if (file==='catalog.js') return read(file)+'\ncatalog.push('+JSON.stringify(french)+')'
    assert.equal(file,french.root+'course.js')
    return `
      if (typeof Kana!=='undefined' || typeof GuideData!=='undefined') throw Error('Shared course globals')
      const sessions = new Map([['B01-E01-S001',{title:'Au marché',key:'market'}]])
      const CourseReader = {sessions}
    `
  }
  const japanese = readCourse('ja-aobane',read,{lazy:true})
  const other = readCourse(french.id,source)
  assert.equal(other.sessions.size,1)
  assert.equal(other.sessions.get('B01-E01-S001').title,'Au marché')
  assert.equal(japanese.sessions.get('B01-E01-S001').key,'B01-01')
})
