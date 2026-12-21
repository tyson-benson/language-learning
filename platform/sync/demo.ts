// Imported only by the staging demo bundle. The replica and both devices
// live in this document. No network or browser account store is involved.
import type {GuestSyncSource} from '../guest-store.ts'
import type {LearningScope} from '../learning-events.ts'
import {Device, journal, progress, studyClock, type LocalJournal, type Schedule} from './device.ts'
import {SyncError} from './protocol.ts'
import {Replica} from './replica.ts'
import {project} from './projection.ts'

type Slot = {state:LocalJournal; sequence:number; online:boolean}
type Location = 'phone' | 'laptop'
export type DemoView = ReturnType<ReturnType<typeof openDemo>['read']>
export type DemoSession = ReturnType<typeof openDemo>
const server = new Replica()
const clients = new Map<string,Slot>()
const sessionId = 'B01-E01-S009'
const cardId = 'demo-name'
const states = {
  queued:'Queued', device:'Device only', synced:'Synced', syncing:'Syncing…',
  expired:'Sign in again', deleted:'Reset required', conflict:'Check conflicting data',
  offline:'Reply lost. Retrying…', stale:'Catching up…', invalid:'Sync failed. Try again.'
}

function slot(scope: LearningScope, id: string) {
  const key = JSON.stringify([scope.learnerId, scope.courseId, scope.language, id])
  let value = clients.get(key)
  if (!value) {
    value = {state:journal(scope,id,server.generation(scope)),sequence:0,online:true}
    clients.set(key,value)
  }
  return value
}

export function openDemo(name: string, session: AbortSignal, schedule: Schedule, update: () => void) {
  session.throwIfAborted()
  const scope = {learnerId:'demo:'+name,language:'ja',courseId:'ja-aobane'}
  const now = studyClock(Date.now(), () => performance.now())
  const connect = (id: Location) => {
    const local = slot(scope,id)
    const remote = server.connect(scope,id,session)
    let skip = false
    const device = new Device(local.state, {...remote, async push(message) {
      const result = await remote.push(message)
      if (skip) {
        skip = false
        throw new SyncError('offline')
      }
      return result
    }}, session, update, now)
    device.online = local.online

    function read() {
      const result = progress(local.state,now(),schedule)
      const card = result.cards.get(JSON.stringify([sessionId,cardId]))
      return {id, name:id === 'phone' ? 'Phone' : 'Laptop', online:device.online,
        status:states[device.status], busy:device.status === 'syncing', pending:device.pending,
        last:local.state.lastSync, reviews:result.reviewCount, seconds:(result.activeMs ?? 0) / 1000,
        due:card?.dueAt, stage:card?.stage ?? 0, skip}
    }

    function review() {
      session.throwIfAborted()
      const occurredAt = now()
      const {stage,at} = schedule(read().stage,2,occurredAt)
      function stamp() {
        const sequence = ++local.sequence
        return {...scope, version:1 as const, deviceId:id, eventId:id+':'+sequence,
          revision:'demo-v1', occurredAt, sequence, sessionId}
      }
      device.queue([{...stamp(),type:'review',grade:2,stage,dueAt:at,cardId},
        {...stamp(),type:'active',durationMs:30000}])
      return device.sync()
    }

    return {read,review, sync:()=>device.sync(),
      toggle() {
        session.throwIfAborted()
        local.online = !local.online
        return device.setOnline(local.online)
      },
      interrupt() { skip = !skip; update() }
    }
  }
  const phone = connect('phone'), laptop = connect('laptop')
  const refresh = () => Promise.all([phone.sync(),laptop.sync()])
  // A manual reconnect works even where the browser has no background sync.
  window.addEventListener('online', refresh, {signal:session})
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden) void refresh()
  }, {signal:session})

  return {
    phone,laptop,
    read() { return [phone.read(),laptop.read()] },
    async copy(source: GuestSyncSource) {
      session.throwIfAborted()
      const {key,baseline,events} = source
      const deviceId = key.split(':')[1]
      if (!deviceId || baseline.learnerId !== key || baseline.language !== scope.language ||
          baseline.courseId !== scope.courseId || events.some(e => e.learnerId !== key))
        throw new SyncError('invalid')
      // Prove this guest history can be scheduled before accepting any of it.
      project(events,{...scope,learnerId:key},now(),schedule,baseline)
      const {state} = slot(scope,deviceId)
      const client = new Device(state,server.connect(scope,deviceId,session),session)
      const {completed,cards,reviewCount} = baseline
      client.queue(events.map(e => ({...e, learnerId:scope.learnerId})),{key, completed,cards,reviewCount})
      await client.sync()
      session.throwIfAborted()
      if (client.status !== 'synced') throw new SyncError(client.issue ?? 'invalid')
      await refresh()
      session.throwIfAborted()
    }
  }
}
