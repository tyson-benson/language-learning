import {validateEvent, type LearningEvent, type LearningScope} from '../learning-events.ts'
import {journal, type LocalJournal} from './device.ts'
import {same, SyncError, type Ack, type Push} from './protocol.ts'
import {Replica} from './replica.ts'
import {reviewStore, StaleReviewStore} from './review-store.ts'

export const sessionId = 'B01-E01-S009'
export const cardId = 'demo-name'
export type Slot = {state:LocalJournal; sequence:number; online:boolean}
export type Location = 'phone' | 'laptop'
type Entry = {event:LearningEvent; receivedAt:number}
type DeviceSave = {after:number; queue:LearningEvent[]; online:boolean; lastSync?:number}
type Snapshot = LearningScope & {version:1; history:Entry[]; phone:DeviceSave; laptop:DeviceSave}

function check(condition:boolean): asserts condition {
  if (!condition) throw new SyncError('invalid')
}
const count = (n:number) => Number.isSafeInteger(n) && n >= 0
const empty = ():DeviceSave => ({after:0,queue:[],online:true})
function snapshot(slot:Slot): DeviceSave {
  const {confirmed,queue,lastSync} = slot.state
  return {after:confirmed.size, queue:Array.from(queue.values()), online:slot.online, lastSync}
}

// A sample grade and its study time are always committed together. Keep only
// synthetic events here. Profile edits, guest imports and login state are transient.
function checkPair(review:LearningEvent, time:LearningEvent, scope:LearningScope, id:Location, sequence:number) {
  for (const event of [review,time]) {
    validateEvent(event)
    check(event.learnerId === scope.learnerId && event.language === scope.language &&
      event.courseId === scope.courseId && event.revision === 'demo-v1' && event.sessionId === sessionId &&
      event.deviceId === id && event.sequence === ++sequence && event.eventId === id+':'+sequence)
  }
  check(review.type === 'review' && review.grade === 2 && review.cardId === cardId &&
    time.type === 'active' && time.durationMs === 30000 && time.occurredAt === review.occurredAt)
}

// A quick sign-out and sign-in can overlap the previous transaction even
// within one tab. Keep only pending writes here, never learner data.
const pending = new Map<string,Promise<void>>()

export async function recoverReviews(scope:LearningScope, signal:AbortSignal, store = reviewStore<Snapshot>(scope)) {
  const key = JSON.stringify([scope.learnerId,scope.language,scope.courseId])
  await pending.get(key)
  signal.throwIfAborted()
  const stored = await store.read()
  signal.throwIfAborted()
  let revision = stored === undefined ? 0 : stored.revision
  const saved:Snapshot = stored === undefined
    ? {...scope,version:1,history:[],phone:empty(),laptop:empty()} : stored.value
  check(count(revision) && (stored === undefined || revision > 0) && saved.version === 1 &&
    saved.learnerId === scope.learnerId && saved.courseId === scope.courseId && saved.language === scope.language &&
    Array.isArray(saved.history) && saved.history.length % 2 === 0)
  const history = saved.history
  // Rebuild the simulated server with the original receipt order and clock.
  // A committed batch can still be pending on a device that missed the reply.
  let receiptTime:number | undefined
  const server = new Replica(() => receiptTime ?? Date.now())
  const sequences = {phone:0,laptop:0}
  const remotes = {phone:server.connect(scope,'phone',signal),laptop:server.connect(scope,'laptop',signal)}
  const accepted = new Map<string,LearningEvent>()
  for (let i=0; i<history.length; i+=2) {
    const a = history[i]!, b = history[i+1]!, id = a.event.deviceId
    check((id === 'phone' || id === 'laptop') && count(a.receivedAt) && a.receivedAt === b.receivedAt)
    checkPair(a.event,b.event,scope,id,sequences[id])
    sequences[id] += 2
    receiptTime = a.receivedAt
    const events = [a,b].map(({event:{learnerId,...wire}}) => wire)
    await remotes[id].push({version:1,language:scope.language,courseId:scope.courseId,generation:1,after:i,events})
    for (const {event} of [a,b]) accepted.set(event.eventId,event)
  }
  receiptTime = undefined

  function restore(id:Location):Slot {
    const {after,queue,online,lastSync} = saved[id]
    check(count(after) && after <= history.length && after%2 === 0 && typeof online === 'boolean' &&
      Array.isArray(queue) && queue.length%2 === 0 && (lastSync === undefined || count(lastSync)))
    const state = journal(scope,id,server.generation(scope))
    let sequence = 0
    for (const {event} of history.slice(0,after)) {
      state.confirmed.set(event.eventId,event)
      state.receiptIds.push(event.eventId)
      if (event.deviceId === id) sequence = event.sequence
    }
    // A late pull can include local work before the matching acknowledgement.
    if (queue.length) {
      const first = queue[0]!.sequence
      check(first <= sequence+1 && first+queue.length > sequences[id])
      sequence = first-1
    } else check(sequence === sequences[id])
    for (let i=0; i<queue.length; i+=2) {
      checkPair(queue[i]!,queue[i+1]!,scope,id,sequence)
      for (const event of [queue[i]!,queue[i+1]!]) {
        const prior = accepted.get(event.eventId)
        check(!prior || same(prior,event))
        state.queue.set(event.eventId,event)
        sequence++
      }
    }
    state.lastSync = lastSync
    return {state,sequence,online}
  }

  const phone = restore('phone'), laptop = restore('laptop')
  let tail = Promise.resolve()
  let error = ''
  function save(reset = false) {
    const value:Snapshot = {...scope, version:1, history:reset ? [] : history.slice(),
      phone:reset ? empty() : snapshot(phone), laptop:reset ? empty() : snapshot(laptop)}
    tail = tail.then(async () => {
      if (error) return
      try {
        await store.write(revision,value)
        revision++
      } catch (cause) {
        error = cause instanceof StaleReviewStore
          ? 'Another tab changed these reviews. Close this panel and reopen saved device sync to get the latest copy.'
          : 'Sample reviews couldn’t be saved. Check browser storage and reopen saved device sync. Recent changes may be missing.'
      }
    })
    const write = tail
    pending.set(key,write)
    void write.then(() => {
      if (pending.get(key) === write) pending.delete(key)
    })
    return write
  }
  return {
    server,phone,laptop,save,flush:()=>tail,error:()=>error,
    async commit(message:Push, ack:Ack) {
      for (const [index,receipt] of ack.receipts.entries()) {
        const position = Number(receipt.cursor)-1
        const event = {...message.events[index]!,learnerId:scope.learnerId}
        if (position === history.length) history.push({event,receivedAt:receipt.receivedAt})
        else check(!!history[position] && same(history[position]!.event,event))
      }
      await save()
      if (error) throw new SyncError('invalid')
    }
  }
}
export type SavedReviews = Awaited<ReturnType<typeof recoverReviews>>
