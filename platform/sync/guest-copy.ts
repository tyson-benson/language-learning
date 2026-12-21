import type {GuestSyncSource} from '../guest-store.ts'
import type {Device, Schedule} from './device.ts'
import type {LearningScope} from '../learning-events.ts'
import {checkSeed, SyncError} from './protocol.ts'
import {project} from './projection.ts'

// Copy a verified journal without changing the source save or its guest outbox.
// Rebind only the learner. The original device, sequence and event ID survive.
export function queueGuest(client:Device, scope:LearningScope, device:string,
  {key,baseline,events}:GuestSyncSource, schedule:Schedule) {
  const {completed,cards,reviewCount} = baseline
  const seed = {key,completed,cards,reviewCount}
  checkSeed(seed,scope,device)
  let last = 0
  for (const e of events) {
    if (e.learnerId !== key || e.deviceId !== device || e.eventId !== device+':'+e.sequence ||
        e.language !== scope.language || e.courseId !== scope.courseId || e.sequence <= last)
      throw new SyncError('invalid')
    last = e.sequence
  }
  project(events,{...scope,learnerId:key},Date.now(),schedule,baseline)
  // A brand-new guest need not claim the single legacy import slot. An
  // unstudied card at zero can be reconstructed only if its grade is here.
  const reviewed = new Set(events.filter(e=>e.type==='review').map(e=>JSON.stringify([e.sessionId,e.cardId])))
  const legacy = completed.length || reviewCount || cards.some(c =>
    c.stage || c.dueAt || !reviewed.has(JSON.stringify([c.sessionId,c.cardId])))
  client.queue(events.map(e=>({...e,learnerId:scope.learnerId})),legacy ? seed : undefined)
}
