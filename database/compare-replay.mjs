// Compute the reference states from the browser implementation at test time.
// The database takes ownership from the verified principal, outside the event.
import {writeFile} from 'node:fs/promises'
import {replayLearning} from '../platform/learning-events.ts'

const output = process.argv[2]
if (!output || process.argv.length !== 3) throw Error('Expected one output file path')
const now = Date.UTC(2026,11,21)
const scope = {learnerId:'fixture',language:'ja',courseId:'ja-aobane'}
const badge = 'B01-E01-S009', station = 'B01-E01-S001', kana = 'B01-E01-S002'
const event = (eventId,type,sequence,fields={}) => ({
  version:1,eventId,type,sequence,occurredAt:now-10000+sequence,deviceId:'phone',
  language:scope.language,courseId:scope.courseId,revision:'7d090dda73cf',sessionId:badge,...fields
})
const step = {activityId:'A008',turnId:'T002'}
const cue = {delivery:'practice',chapterId:'C02',cueId:'Q001'}
const grade = {cardId:'R001',grade:2,stage:2,dueAt:now}
const initial = [
  event('first','practice',10,step),
  event('finished','complete',11,{sessionId:station}),
  event('done','complete',12,{sessionId:kana}),
  event('bookmark','checkpoint',13,{...cue,offsetMs:250}),
  event('new-grade','review',14,grade),
  event('other-grade','review',15,{...grade,sessionId:station}),
  event('future','review',16,{...grade,cardId:'R002',dueAt:now+1}),
  event('play','listen',17,{...cue,replay:true}),
  event('hint','help',18,{...step,source:'hint'}),
  event('reply','attempt',19,{...step,skillId:'speaking',outcome:'supported'}),
  event('word','save-word',20,{senseId:'ren.name'})
]
const late = [
  event('old-practice','practice',3,{...step,sessionId:station}),
  event('late-finish','complete',21),
  event('restart','practice',22,{...step,sessionId:kana,revision:'edition-2'}),
  // Equal clocks make ordinal device, sequence and event ID each decide a winner.
  event('other-device','checkpoint',13,{...cue,deviceId:'Tablet',offsetMs:500}),
  event('late-grade','review',4,{...grade,occurredAt:now-10000+14,stage:1,dueAt:now+100}),
  event('Earlier','review',16,{...grade,cardId:'R002'}),
  event('updated','review',23,{...grade,sessionId:station,dueAt:now-1,stage:3}),
  event('active','active',5,{durationMs:5000}),
  event('offline','active',6,{deviceId:'Tablet',durationMs:9000})
]

function expected(events) {
  const view = replayLearning(events.map(e=>({...e,learnerId:scope.learnerId})),scope,now)
  return {
    activeMs:view.activeMs,reviewCount:view.reviewCount,
    sessions:[badge,station,kana].map(id=>({
      id,completed:view.completed.has(id),audio:view.audio.get(id)?.eventId ?? null,
      practice:view.practice.get(id)?.eventId ?? null
    })),
    cards:[...view.cards.values()],due:view.due,senses:[...view.senses]
  }
}

await writeFile(output,JSON.stringify({now,initial,late,before:expected(initial),after:expected([...initial,...late])}))
