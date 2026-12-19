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
