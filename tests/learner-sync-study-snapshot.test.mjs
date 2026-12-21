import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import test from 'node:test'
import vm from 'node:vm'
import {baseline,capture} from '../platform/guest-events.ts'
import {project} from '../platform/sync/projection.ts'
import {additionalDue,studySnapshot} from '../platform/sync/study-snapshot.ts'
import {readCourse} from '../tools/course-reader.cjs'
import {createPracticeSequence,createSessionProgress} from '../web/courses/ja/aobane/session-service.js'
import ProgressIds from '../web/shared/progress-ids.js'
import Learning from '../web/shared/platform.js'

const scope = {learnerId:'account',language:'ja',courseId:'ja-aobane'}
const course = {id:scope.courseId,language:scope.language,revision:'test'}
const badge = 'B01-E01-S009'
const ren = 'B01-E01-S001'
const stamp = () => ({id:'device',sequence:0,revision:1})
const legacySlots = vm.runInNewContext(readFileSync(
  new URL('../web/courses/ja/aobane/legacy-slots.js',import.meta.url),'utf8')+'\nlegacySlots')
const journal = (events,seed) => project(events.map((event,i)=>({
  ...scope,sessionId:badge,deviceId:'other',sequence:i+1,eventId:'other:'+(i+1),
  version:1,revision:'test',occurredAt:100+i,...event
})),scope,1000,Learning.nextReview,seed && {...seed,...scope})
const checkpoint = {type:'checkpoint',chapterId:'C02',cueId:'Q002',offsetMs:250,delivery:'practice'}

function context() {
  const content = readCourse(course.id,undefined,{lazy:true})
  const progressIds = ProgressIds.create({...content,aliases:content.courseMap.aliases,legacySlots})
  const loads = []
  const fresh = () => ({current:0,tracks:[0,3,6,9],readChapters:{},arrivals:{},
    sessions:Array.from(content.scenes,()=>({})),cards:{},history:0,slow:true,hideRoman:false})
  function cardText(slot) {
    const [i,j] = slot.replace(/^intro-/,'').split('-').map(Number)
    if (!slot.startsWith('intro-')) return content.scenes[i].cards[j][1]
    const arrival = content.arrivals[i]
    return arrival.lines[arrival.cards[j].line].ja
  }
  return {content,fresh,progressIds,loads,cardText,
    async loadSession(id) { loads.push(id); return content.loadPackage(id) }}
}

test('a second device resumes the authored turn and selected take without generating a new save', async()=>{
  const ctx = context()
  const progress = journal([
    {type:'complete'},checkpoint,
    {type:'practice',activityId:'A008',turnId:'T002'}
  ])
  const original = structuredClone(progress)
  const {snapshot,resume} = await studySnapshot(progress,ctx)
  assert.deepEqual(ctx.loads,[badge])
  assert.deepEqual(resume,{kind:'practice',sessionId:badge})
  assert.equal(snapshot.lastSession.core,badge)
  const db = ctx.progressIds.restore(structuredClone(snapshot))
  const state = db.arrivals['B01-09']
  assert.equal(state.done,true)
  assert.equal(state.visits,1)
  const steps = ctx.content.sequence(ctx.content.arrivals[8]).steps
  const player = createPracticeSequence(steps,state,{resume:ProgressIds.resumeSteps,checkpoint:ProgressIds.markSteps})
  const {task,round,turn} = player.current()
  assert.equal(task.id,'A008')
  assert.equal(round.turn,1)
  assert.equal(turn,round.second)
  assert.equal(state.attempt.rounds.filter(Boolean).length,1)
  const mark = db.audioLessons['badge-mix-up']
  const chapters = ctx.content.audioLessons.get('badge-mix-up').chapters
  const mix = chapters[1].versions.practice
  assert.equal(mark.index,1)
  assert.equal(mark.scene,'practice')
  assert.equal(mark.position,mix.at[1]+0.25)
  const timeline = {id:'C02',duration:mix.duration,cues:chapters[1].cues.map((q,i)=>({...q,at:mix.at[i]}))}
  ProgressIds.resumeAudio(mark,[chapters[0],timeline])
  assert.equal(mark.position,mix.at[1]+0.25)
  assert.deepEqual(capture(snapshot,ctx.progressIds.snapshot(db),stamp(),course),[])
  assert.deepEqual(progress,original)
})

async function resumeSequence(events) {
  const ctx = context()
  const {snapshot} = await studySnapshot(journal(events),ctx)
  const steps = ctx.content.sequence(ctx.content.arrivals[8]).steps
  const evidence = []
  const player = createPracticeSequence(steps,snapshot.arrivals['B01-09'],{
    resume:ProgressIds.resumeSteps,play:(_,finished)=>finished(),changed(){},heard(){},
    checkpoint(state,steps,action) {
      ProgressIds.markSteps(state,steps)
      if (action) evidence.push(action)
    }
  })
  return {player,evidence}
}

test('support on the first turn follows a resumed reply and clears at completion',async()=>{
  const help = {type:'help',activityId:'A008',turnId:'T001',source:'transcript'}
  const reply = {type:'practice',activityId:'A008',turnId:'T002'}
  const {player,evidence} = await resumeSequence([help,reply])
  const {round,turn,supported} = player.current()
  assert.equal(supported,true)
  assert.equal(round.text,true)
  assert.equal(turn.text,undefined)
  player.act({kind:'play'})
  player.act({kind:'check'})
  player.act({kind:'independent'})
  assert.equal(evidence[0].outcome,'supported')
  assert.equal(evidence[0].turnId,'T002')
  const hint = await resumeSequence([reply,{...help,source:'hint',turnId:'T002'}])
  assert.equal(hint.player.current().turn.hint,true)
  assert.equal(hint.player.current().supported,true)
  const retry = await resumeSequence([help,{type:'complete'},{...help,activityId:'A009'},reply])
  assert.equal(retry.player.current().supported,false)
})

test('a miss keeps the next answer supported without inventing a wrong option',async()=>{
  const {player,evidence} = await resumeSequence([
    {type:'practice',activityId:'A001',turnId:'T001'},
    {type:'attempt',activityId:'A001',skillId:'read',outcome:'miss'}
  ])
  const {task,round} = player.current()
  assert.deepEqual(round.misses,[])
  player.act({kind:'choose',choice:task.answer})
  assert.equal(evidence[0].outcome,'supported')
})

test('special and short bookmarks use their active slugs and switch the dashboard track',async()=>{
  const ctx = context()
  const window = ctx.content.courseMap.aliases['lesson:window-seat']
  const {snapshot,resume} = await studySnapshot(journal([
    {...checkpoint,sessionId:ren,chapterId:'C04',delivery:'guided',cueId:'Q001'},
    {type:'checkpoint',sessionId:window,chapterId:'C03',delivery:'natural',offsetMs:1120}
  ]),ctx)
  assert.deepEqual(ctx.loads,[ren])
  assert.deepEqual(resume,{kind:'audio',sessionId:window,slug:'window-seat'})
  assert.equal(snapshot.meetRen.examples,'guided')
  assert.equal(snapshot.meetRen.chapterId,'C04')
  assert.equal(snapshot.progressIds.audio['meet-ren'],ren)
  assert.equal(snapshot.audioLessons['window-seat'].position,1.12)
  assert.equal(snapshot.audioLessons['window-seat'].index,2)
  assert.equal(snapshot.lastSession.love,window)
  assert.equal(snapshot.current,snapshot.tracks[3])
})

test('station and pilot completions restore ungraded cards alongside replayed grades, without packages',async()=>{
  const ctx = context()
  const pilot = ctx.content.scenes[0].sessionId
  const review = {type:'review',cardId:'R001',grade:2,stage:1,dueAt:123}
  const result = journal([
    {type:'complete',sessionId:pilot},
    {type:'practice',activityId:'A008',turnId:'T002'},
    {type:'complete'},review,{type:'complete'},review
  ])
  const {snapshot,resume} = await studySnapshot(result,ctx)
  assert.deepEqual(ctx.loads,[])
  assert.equal(resume,undefined)
  assert.equal(snapshot.sessions[0].done,true)
  assert.equal(snapshot.arrivals['B01-09'].visits,2)
  assert.equal(snapshot.arrivals['B01-09'].inProgress,undefined)
  assert.equal(snapshot.history,2)
  assert.equal(Object.keys(snapshot.cards).length,5)
  assert.deepEqual(snapshot.cards['intro-8-0'],{stage:2,at:105+3*86400000})
  assert.deepEqual(snapshot.cards['intro-8-1'],{stage:0,at:0})
  assert.deepEqual(snapshot.progressIds.cards['0-2'],[pilot,'R003'])
  const db = ctx.progressIds.restore(structuredClone(snapshot))
  let saved
  const queue = createSessionProgress({read:()=>db,now:()=>200,nextReview:Learning.nextReview,
    save:action=>saved=capture(snapshot,ctx.progressIds.snapshot(db),stamp(),course,[action])})
  queue.grade('intro-8-1',2)
  assert.equal(saved.length,1)
  assert.equal(saved[0].type,'review')
  assert.equal(saved[0].sessionId,badge)
  assert.equal(saved[0].cardId,'R002')
})

test('history adds only new ungraded cards, matching the live queue without loading packages',async()=>{
  const ctx = context()
  const seed = {completed:[ren],reviewCount:1,cards:[{sessionId:ren,cardId:'R001',stage:1,dueAt:10}]}
  const events = [
    {type:'complete'},{type:'complete'},checkpoint,
    {type:'practice',activityId:'A008',turnId:'T002'}
  ]
  const first = journal(events,seed)
  assert.equal(additionalDue(journal([],seed),ctx),0)
  assert.equal(additionalDue(first,ctx),2)
  const progress = journal([...events,{type:'review',cardId:'R001',grade:2,stage:1,dueAt:10000}],seed)
  const extra = additionalDue(progress,ctx)
  assert.equal(extra,1)
  assert.deepEqual(ctx.loads,[])
  const {snapshot} = await studySnapshot(progress,ctx)
  const due = Object.values(snapshot.cards).filter(card=>card.at<=1000)
  assert.equal(progress.due.length+extra,due.length)
  assert.equal(due.length,2)
})

test('an imported deck round trips reference, reader and pilot IDs without loading the guest store',async()=>{
  const ctx = context()
  const source = ctx.fresh()
  source.arrivals['B01-01'] = {done:true}
  source.history = 12
  for (const slot of ['0-1','intro-8-0','line-26-0','ex-A07-3','way:FB02-2:1','fd:hiragana:あ'])
    source.cards[slot] = {stage:2,at:123}
  const seed = baseline(ctx.progressIds.snapshot(source),stamp(),course)
  const {snapshot} = await studySnapshot(journal([],seed),ctx)
  assert.deepEqual(snapshot.cards,source.cards)
  assert.equal(snapshot.history,12)
  assert.equal(snapshot.arrivals['B01-01'].done,true)
  assert.equal(snapshot.slow,true)
  assert.equal(snapshot.hideRoman,false)
  assert.deepEqual(ctx.loads,[])
  const empty = await studySnapshot(journal([]),ctx)
  assert.deepEqual(empty.snapshot.cards,{})
  assert.deepEqual(empty.snapshot.arrivals,{})
  assert.equal(empty.snapshot.history,0)
  assert.equal('guestMirror' in empty.snapshot,false)
})

test('unresolvable state cannot load an arbitrary package or redirect a grade',async()=>{
  const ctx = context()
  for (const event of [
    {...checkpoint,sessionId:'missing'},
    {type:'practice',sessionId:'missing',activityId:'A001'},
    {type:'complete',sessionId:'missing'},
    {type:'review',cardId:'R999',grade:1,stage:1,dueAt:123},
    {type:'review',sessionId:'reference',cardId:'intro-8-1',grade:1,stage:1,dueAt:123}
  ]) await assert.rejects(studySnapshot(journal([event]),ctx),{issue:'invalid'})
  assert.deepEqual(ctx.loads,[])
  for (const event of [
    {...checkpoint,cueId:'Q999'},
    {...checkpoint,delivery:'guided'},
    {type:'practice',activityId:'A001',turnId:'T002'}
  ]) await assert.rejects(studySnapshot(journal([event]),ctx),{issue:'invalid'})
  assert.deepEqual(ctx.loads,[badge,badge,badge])
})
