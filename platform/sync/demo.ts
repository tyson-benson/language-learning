// Imported only by the staging demo. Saved and transient sessions never share a replica.
import type {GuestSyncSource} from '../guest-store.ts'
import type {LearningScope} from '../learning-events.ts'
import {Device, journal, progress, studyClock, type Schedule} from './device.ts'
import {SyncError} from './protocol.ts'
import {Replica} from './replica.ts'
import {project} from './projection.ts'
import {recoverReviews, cardId, sessionId, type Location, type Slot, type SavedReviews} from './saved-reviews.ts'

export type DemoView = ReturnType<ReturnType<typeof openDemo>['read']>
export type DemoSession = ReturnType<typeof openDemo>
const server = new Replica()
const clients = new Map<string,Slot>()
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

const account = (name:string) => ({learnerId:'demo:'+name,language:'ja',courseId:'ja-aobane'})

export function openDemo(name: string, session: AbortSignal, schedule: Schedule, update: () => void) {
  return run(name,session,schedule,update)
}

export async function openSavedDemo(name:string, session:AbortSignal, schedule:Schedule, update:()=>void,
  store?:Parameters<typeof recoverReviews>[2]): Promise<DemoSession> {
  session.throwIfAborted()
  let saved = await recoverReviews(account(name),session,store)
  session.throwIfAborted()
  let lifetime = new AbortController()
  const stop = () => lifetime.abort()
  session.addEventListener('abort',stop,{once:true})
  let current = run(name,lifetime.signal,schedule,update,saved)
  return {
    saved:true,
    get phone() { return current.phone },
    get laptop() { return current.laptop },
    read:()=>current.read(), error:()=>current.error(), copy:source=>current.copy(source),
    async clear() {
      session.throwIfAborted()
      if (lifetime.signal.aborted || saved.error()) return
      stop()
      await saved.save(true)
      if (!saved.error() && !session.aborted) {
        saved = await recoverReviews(account(name),session,store)
        session.throwIfAborted()
        lifetime = new AbortController()
        current = run(name,lifetime.signal,schedule,update,saved)
      }
      update()
    }
  }
}

function run(name:string, session:AbortSignal, schedule:Schedule, update:()=>void, saved?:SavedReviews) {
  session.throwIfAborted()
  const scope = account(name)
  const now = studyClock(Date.now(), () => performance.now())
  const connect = (id: Location) => {
    const local = saved?.[id] ?? slot(scope,id)
    const remote = (saved?.server ?? server).connect(scope,id,session)
    let saving:Promise<void> | undefined
    function changed() {
      if (session.aborted) return
      if (saved && !saved.error()) {
        const write = saving = saved.save()
        void write.then(() => {
          if (saving === write) saving = undefined
          if (!session.aborted) update()
        })
      }
      update()
    }
    let skip = false
    const device = new Device(local.state, {...remote, async push(message) {
      // The outbox must be durable before delivery. Persist the receipt before
      // simulating a dropped reply so a restart can retry the same batch.
      if (saved) {
        await saved.flush()
        if (saved.error()) throw new SyncError('invalid')
      }
      const result = await remote.push(message)
      // Clearing samples or ending a session retires this writer, even if
      // the simulated server already accepted its request.
      session.throwIfAborted()
      if (saved) await saved.commit(message,result)
      if (skip) {
        skip = false
        throw new SyncError('offline')
      }
      return result
    }}, session, changed, now)
    device.online = local.online

    function read() {
      const result = progress(local.state,now(),schedule)
      const card = result.cards.get(JSON.stringify([sessionId,cardId]))
      return {id, name:id === 'phone' ? 'Phone' : 'Laptop', online:device.online,
        status:saved?.error() ? 'Not saved' : saving ? 'Saving…' : states[device.status],
        busy:!!saving || device.status === 'syncing', pending:device.pending,
        last:local.state.lastSync, reviews:result.reviewCount, seconds:(result.activeMs ?? 0) / 1000,
        due:card?.dueAt, stage:card?.stage ?? 0, skip}
    }

    async function flush(task:Promise<void>) {
      await task
      if (saved) await saved.flush()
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
      return flush(device.sync())
    }

    return {read,review, sync:()=>flush(device.sync()),
      toggle() {
        session.throwIfAborted()
        local.online = !local.online
        return flush(device.setOnline(local.online))
      },
      interrupt() { skip = !skip; update() }
    }
  }
  const phone = connect('phone'), laptop = connect('laptop')
  const refresh = () => saved?.error() ? undefined : Promise.all([phone.sync(),laptop.sync()])
  if (saved) {
    for (const device of [phone,laptop]) if (device.read().pending) void device.sync()
  }
  // A manual reconnect works even where the browser has no background sync.
  window.addEventListener('online', refresh, {signal:session})
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden) void refresh()
  }, {signal:session})

  return {
    phone,laptop, saved:!!saved, error:()=>saved?.error() ?? '',
    async clear():Promise<void> { throw new SyncError('invalid') },
    read() { return [phone.read(),laptop.read()] },
    async copy(source: GuestSyncSource) {
      session.throwIfAborted()
      if (saved) throw new SyncError('invalid')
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
