import assert from 'node:assert/strict'
import test from 'node:test'
import {baseline,capture,validateEvent} from '../platform/guest-events.ts'
import {replayLearning} from '../platform/learning-events.ts'
import {readCourse} from '../tools/course-reader.cjs'

const course = {id:'ja-aobane',language:'ja',revision:'first'}
const sessionId = 'B01-E01-S009'
const stamp = () => ({id:'device-01',revision:3,sequence:0})
const snapshot = () => ({
  sessions:[{done:true,visits:1}], arrivals:{'B01-09':{inProgress:true,step:0,attempt:{stepId:'A008',rounds:[{turn:1}]}}},
  cards:{'intro-8-1':{stage:3,at:500},'fd:hiragana:あ':{stage:1,at:220}}, history:24,
  audioLessons:{'badge-mix-up':{chapterId:'C02',cueId:'Q003',cueOffset:.125,position:4.125,delivery:'practice'}},
  progressIds:{scenes:{0:'B01-E03-S001'},arrivals:{'B01-09':sessionId},audio:{'badge-mix-up':sessionId},
    cards:{'intro-8-1':[sessionId,'R002']}}
})

test('legacy summaries preserve scheduled cards, completions and review counts without inventing decisions',()=>{
  const before=snapshot(), device=stamp()
  const legacy=baseline(before,device,course)
  assert.deepEqual(legacy.completed,['B01-E03-S001'])
  assert.equal(legacy.reviewCount,24)
  assert.deepEqual(capture(undefined,before,device,course),[])
  assert.deepEqual(capture({...before,progressIds:undefined},before,device,course),[])
  assert.equal(device.sequence,0)

  const after=structuredClone(before)
  after.history++
  after.cards['intro-8-1']={stage:4,at:4500}
  const [review]=capture(before,after,device,course,[{type:'review',slot:'intro-8-1',grade:2}])
  after.cards['intro-8-1'].stage=0
  assert.equal(review.eventId,'device-01:1')
  assert.equal(review.sessionId,sessionId)
  assert.equal(review.cardId,'R002')
  assert.equal(review.grade,2)
  assert.equal(review.stage,4)
  assert.equal(review.dueAt,4500)
  assert.ok(!('slot' in review))
  const replay=replayLearning([review,review],legacy,1000,legacy)
  assert.equal(replay.reviewCount,25)
  assert.equal(replay.history.length,1)
  assert.equal(replay.cards.size,2)
  assert.equal(replay.due.length,1)
  assert.equal(replay.due[0].sessionId,'reference')
  assert.equal(replay.activeMs,null)
  const reset=baseline(after,{...device,resetAt:4},course)
  assert.deepEqual(replayLearning([review],reset,9000,reset).history,[])
})

test('reindexing a renamed lesson, practice and card keeps the same canonical evidence',()=>{
  const before=snapshot(), device=stamp()
  const after=structuredClone(before)
  after.arrivals={[sessionId]:after.arrivals['B01-09']}
  after.progressIds.arrivals={[sessionId]:sessionId}
  after.progressIds.audio={'new-slug':sessionId}
  after.audioLessons={'new-slug':{...after.audioLessons['badge-mix-up'],position:7.125,index:2}}
  after.progressIds.cards={'intro-9-0':[sessionId,'R002']}
  after.cards={'intro-9-0':after.cards['intro-8-1'],'fd:hiragana:あ':after.cards['fd:hiragana:あ']}
  const moved={...course,revision:'second'}
  assert.deepEqual(baseline(before,device,course),baseline(after,device,moved))
  assert.deepEqual(capture(before,after,device,moved),[])
  const previous=structuredClone(after)
  after.audioLessons['new-slug'].cueOffset=.517
  const [checkpoint]=capture(previous,after,device,moved)
  assert.equal(checkpoint.offsetMs,517)
  assert.equal(checkpoint.sessionId,sessionId)
  assert.equal(checkpoint.revision,'second')
  previous.progressIds.audio={'meet-ren':sessionId}
  previous.meetRen=after.audioLessons['new-slug']
  delete previous.audioLessons
  assert.deepEqual(capture(previous,after,device,moved),[])
})

test('observed assistance and attempts precede the resulting movement and completion',()=>{
  const before=snapshot(), after=snapshot(), device=stamp()
  const turn={sessionId,activityId:'A008',turnId:'T002'}
  after.arrivals['B01-09'].attempt={stepId:'A009',rounds:[{turn:0}]}
  const events=capture(before,after,device,course,[
    {...turn,type:'help',source:'transcript'},
    {...turn,type:'attempt',skillId:'speak',outcome:'supported'}
  ])
  assert.deepEqual(events.map(e=>[e.sequence,e.type,e.turnId]),[
    [1,'help','T002'],[2,'attempt','T002'],[3,'practice','T001']
  ])
  assert.equal(events[2].activityId,'A009')
  const done=structuredClone(after)
  done.arrivals['B01-09']={done:true,visits:1}
  events.push(...capture(after,done,device,course))
  assert.deepEqual(capture(done,done,device,course),[])
  assert.equal(replayLearning(events,events[0],0).practice.size,0)
  const again=structuredClone(done)
  again.arrivals['B01-09'].visits++
  assert.equal(capture(done,again,device,course)[0].type,'complete')
})

test('reject invalid actions before advancing the device sequence or retaining private data',()=>{
  const before=snapshot(), device=stamp()
  const help={type:'help',sessionId,activityId:'A008',source:'hint'}
  const review={type:'review',slot:'intro-8-1',grade:1}
  const drill={type:'drill',slot:'fd:hiragana:あ',skillId:'read',outcome:'independent'}
  for (const bad of [
    {...review,slot:'missing'}, {...review,grade:7}, {...review,transcript:'private'},
    {...drill,slot:'missing'}, {...drill,recording:'private'}, {...drill,skillId:'unknown'},
    {...help,recording:'private'}, {...help,learnerId:'account:other'}, {...help,eventId:'forged'},
    {...help,source:'unknown'}, {type:'complete',sessionId}
  ]) {
    assert.throws(()=>capture(before,before,device,course,[help,bad]),e=>!e.message.includes('private'))
    assert.equal(device.sequence,0)
  }
  const [event]=capture(before,before,device,course,[help])
  assert.throws(()=>validateEvent({...event,sequence:0}))
  assert.equal(event.sequence,1)
})

test('all authored reference cards have unique portable IDs for both baseline and grading',()=>{
  const {sheets,entries}=readCourse(course.id)
  const before=snapshot(), device=stamp()
  before.cards={}
  const add=slot=>{before.cards[slot]={stage:0,at:0}}
  for (const [key,sheet] of sheets)
    for (const row of [...sheet.rows,sheet.example]) if (row) add('fd:'+key+':'+row[0])
  for (const [key,entry] of entries) {
    entry.options.forEach((_,i)=>add('way:'+key+':'+i))
    if (/^[A-Z]+\d+-\d+$/.test(key)) add('ex-'+entry.ref+'-'+(Number(key.split('-')[1])-1))
  }
  const summary=baseline(before,device,course)
  const ids=summary.cards.map(c=>c.cardId)
  assert.equal(ids.length,Object.keys(before.cards).length)
  assert.equal(new Set(ids).size,ids.length)
  assert.ok(ids.every(id=>/^[\w.:-]{1,160}$/.test(id)))
  const slot='fd:hiragana:あ'
  const after=structuredClone(before)
  after.cards[slot]={stage:1,at:86500}
  after.history++
  const [review]=capture(before,after,device,course,[{type:'review',slot,grade:2}])
  assert.ok(!JSON.stringify(review).includes('あ'))
  const replay=replayLearning([review],review,0,summary)
  assert.equal(replay.cards.size,ids.length)
  assert.equal(replay.due.length,ids.length-1)
})

test('only identified lesson lines may enter the journal and the event excludes raw media or text',()=>{
  const saved=snapshot(), device=stamp()
  const action={type:'listen',sessionId,chapterId:'C02',cueId:'Q001',delivery:'natural',replay:false}
  for (const invalid of [{sessionId:'B01-E01-S001'},{cueId:undefined},{text:'test'},{delivery:'unexpected'},{replay:1}])
    assert.throws(()=>capture(saved,saved,device,course,[{...action,...invalid}]))
  assert.equal(device.sequence,0)
  const [line]=capture(saved,saved,device,course,[action])
  assert.equal(line.eventId,'device-01:1')
  for (const key of Object.keys(action)) assert.equal(line[key],action[key])
})
