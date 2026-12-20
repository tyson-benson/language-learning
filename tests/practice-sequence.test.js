const test = require('node:test')
const assert = require('node:assert/strict')
const ts = require('typescript')
const {readCourse} = require('../tools/course-reader.cjs')
const ProgressIds = require('../web/shared/progress-ids.js')
const {nextReview} = require('../web/shared/platform.js')
const {createPracticeSequence,createSessionProgress} = require('../web/courses/ja/aobane/session-service.js')

test('the portable session services type check without browser or Node APIs',()=>{
  const file = require.resolve('../web/courses/ja/aobane/session-service.js')
  const program = ts.createProgram([file],{
    allowJs:true,checkJs:true,noEmit:true,allowImportingTsExtensions:true,
    strict:true,noUncheckedIndexedAccess:true,noImplicitReturns:true,
    module:ts.ModuleKind.ESNext,target:ts.ScriptTarget.ES2022,types:[],lib:['lib.es2022.d.ts']
  })
  assert.equal(ts.formatDiagnostics(ts.getPreEmitDiagnostics(program),{
    getCanonicalFileName:name=>name,getCurrentDirectory:process.cwd,getNewLine:()=>'\n'
  }),'')
})

const course = readCourse('ja-aobane')
const session = course.arrivals.find(item=>item.sessionId==='B01-E01-S009')
const {steps} = course.sequence(session)

// Use the production session and stable ID adapter, but no renderer or browser.
function start(saved, route=steps) {
  const writes = [], plays = [], unlocks = [], reviews = [], focus = []
  const service = createPracticeSequence(route,saved,{
    resume:ProgressIds.resumeSteps,
    checkpoint(progress,steps) {
      ProgressIds.markSteps(progress,steps)
      writes.push(structuredClone(progress))
    },
    addReviews(){ reviews.push(session.sessionId) },
    play(clip,ended){ plays.push({clip,ended}) },
    heard(exchange){ unlocks.push(exchange) },
    changed(target){ focus.push(target) }
  })
  const act = (kind,choice)=>service.act({kind,choice})
  function answer(count) {
    for (let i=0;i<count;i++) {
      const {task} = service.current()
      if (task.clips) act('text')
      act('choose',task.answer)
      act('next')
    }
  }
  return {service,writes,plays,unlocks,reviews,focus,act,answer}
}

test('only the last voice of the active exchange unlocks a decision and checkpoints it once',()=>{
  const {service,writes,plays,unlocks,act,answer,focus} = start()
  act('choose',2)
  act('choose',2)
  assert.deepEqual(focus,['retry'])
  answer(3)
  assert.equal(service.progress.read,'Retried')
  const before = writes.length
  act('play')
  const first = plays.at(-1)
  first.ended()
  const second = plays.at(-1)
  first.ended()
  assert.equal(plays.length,2)
  act('choose',steps[3].answer)
  act('next')
  assert.equal(writes.length,before)
  service.cancelPlayback()
  second.ended()
  assert.equal(service.current().ready,false)
  act('play')
  plays.at(-1).ended()
  const last = plays.at(-1)
  last.ended()
  last.ended()
  assert.deepEqual(unlocks,[true])
  assert.equal(writes.length,before+1)
  assert.equal(writes.at(-1).attempt.stepId,'A004')
  assert.equal(writes.at(-1).attempt.rounds[3].heard,true)
  act('choose',steps[3].answer)
  assert.equal(service.progress.listen,'First try')
})

test('a second turn resumes by activity ID after insertion and retains help across cue swaps',()=>{
  const first = start()
  first.answer(7)
  first.act('text')
  first.act('reply')
  const saved = first.writes.at(-1)
  assert.equal(saved.attempt.stepId,'A008')
  assert.equal(saved.attempt.rounds[7].turn,1)
  const {service,act,writes,plays} = start(saved,[{...steps[0],id:'A016'},...steps])
  assert.equal(service.progress.step,8)
  assert.equal(service.current().round.turn,1)
  act('check')
  assert.equal(service.current().round.checked,undefined)
  act('play')
  assert.equal(plays.at(-1).clip,'intro-11')
  plays.at(-1).ended()
  act('check')
  act('independent')
  assert.equal(writes.at(-1).attempt.rounds[8].rating,'supported')
  act('text')
  act('reply')
  act('text')
  act('check')
  act('swap')
  assert.equal(service.current().round.turn,0)
  assert.equal(service.current().supported,true)
  assert.equal(service.current().ready,false)
  act('play')
  assert.equal(plays.at(-1).clip,steps[8].alternate.clips[0])
})

test('one complete sequence creates one review handoff and preserves assisted and deferred results',()=>{
  const {service,writes,reviews,act,answer,plays} = start()
  answer(7)
  for (let i=7;i<11;i++) {
    act('play')
    plays.at(-1).ended()
    act('reply')
    plays.at(-1).ended()
    if (i===8) act('hint')
    act('check')
    act('independent')
  }
  assert.deepEqual(reviews,[])
  for (let i=11;i<15;i++) {
    act('check')
    act(i===13?'later':'independent')
  }
  const count = writes.length
  act('independent')
  assert.equal(service.current(),undefined)
  assert.deepEqual(reviews,['B01-E01-S009'])
  assert.equal(writes.length,count)
  const result = writes.at(-1)
  assert.equal(result.read,'First try')
  assert.equal(result.listen,'Transcript used')
  assert.equal(result.spoke,'supported')
  assert.equal(result.recall,'later')
  assert.equal(result.visits,1)
  assert.equal(result.inProgress,false)
  assert.equal(result.done,true)
  const replay = start(result)
  assert.equal(replay.service.progress.visits,1)
  assert.equal(replay.service.progress.done,true)
  assert.equal(replay.service.current().task.id,'A001')
  assert.deepEqual(replay.service.current().round.misses,[])
})

test('the badge practice, cue bookmark and graded cards round-trip through the real ID adapter',()=>{
  const slots = ProgressIds.create({
    ...course,aliases:course.courseMap.aliases,
    legacySlots:{tracks:['core'],scenes:['B01'],arrivals:['B01-09'],chapters:[]}
  })
  const index = course.arrivals.indexOf(session)
  const source = course.audioLessons.get('badge-mix-up').chapters[1]
  const track = {...source,mode:'practice',cues:source.cues.map((cue,i)=>({...cue,at:source.versions.practice.at[i]}))}
  let db = {current:0,tracks:[0],sessions:[{}],arrivals:{},cards:{},history:0}
  const journal = []
  const save = ()=>journal.push(structuredClone(slots.snapshot(db)))
  const now = Date.UTC(2026,11,20)
  const progress = createSessionProgress({
    read:()=>db,save,now:()=>now,nextReview,markAudio:ProgressIds.markAudio,
    cardText:slot=>session.lines[session.cards[Number(slot.split('-').at(-1))].line].ja
  })
  const tick = progress.playback('badge-mix-up',{scene:'practice',examples:'guided'})
  const frame = {index:1,playing:true,finished:false,track}
  tick({...frame,position:3.4})
  tick({...frame,position:4})
  assert.equal(journal.length,1)
  tick({...frame,position:6.5})
  tick({...frame,position:6.75,playing:false})
  assert.equal(journal.length,3)
  const bookmark = journal.at(-1).audioLessons['badge-mix-up']
  assert.deepEqual([bookmark.chapterId,bookmark.cueId,bookmark.delivery],['C02','Q003','practice'])
  assert.equal(bookmark.cueOffset,6.75-6.499)

  const ports = {
    resume:ProgressIds.resumeSteps,
    checkpoint(state,route) {
      ProgressIds.markSteps(state,route)
      db.arrivals[session.id] = state
      save()
    },
    addReviews:()=>progress.addReviews(index,session),
    play(){}, heard(){}, changed(){}
  }
  const practice = createPracticeSequence(steps,undefined,ports)
  for (const step of steps.slice(0,7)) {
    if (step.clips) practice.act({kind:'text'})
    practice.act({kind:'choose',choice:step.answer})
    practice.act({kind:'next'})
  }
  practice.act({kind:'text'})
  practice.act({kind:'reply'})
  db = slots.restore(structuredClone(journal.at(-1)))
  const resumed = createPracticeSequence(steps,db.arrivals[session.id],ports)
  assert.equal(resumed.current().task.id,'A008')
  assert.equal(resumed.current().round.turn,1)
  for (const step of steps.slice(7)) {
    if (step.clips) {
      if (!resumed.current().round.turn) {
        resumed.act({kind:'text'})
        resumed.act({kind:'reply'})
      }
      resumed.act({kind:'text'})
    }
    resumed.act({kind:'check'})
    resumed.act({kind:step.clips?'supported':'independent'})
  }
  const first = 'intro-'+index+'-0'
  const second = 'intro-'+index+'-1'
  assert.equal(journal.at(-1).arrivals[session.id].visits,1)
  assert.deepEqual(journal.at(-1).progressIds.cards[first],[session.sessionId,'R001'])
  assert.deepEqual(journal.at(-1).progressIds.cards[second],[session.sessionId,'R002'])
  progress.grade(first,2)
  db = slots.restore(structuredClone(journal.at(-1)))
  progress.addReviews(index,session)
  assert.deepEqual(db.cards,{[first]:{stage:1,at:now+86400000},[second]:{stage:0,at:0}})
  assert.equal(db.history,1)
  assert.deepEqual(db.audioLessons['badge-mix-up'],bookmark)
})
