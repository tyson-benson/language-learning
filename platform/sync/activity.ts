import type {GuestSyncSource} from '../guest-store.ts'
import {validateEvent, type LearningScope} from '../learning-events.ts'
import {activityStore} from './activity-store.ts'
import {Device, journal, progress, type LocalJournal, type Schedule} from './device.ts'
import {queueGuest} from './guest-copy.ts'
import {checkSeed, fingerprint, same, SyncError, type Issue, type Transport} from './protocol.ts'

type Options = {
  scope:LearningScope
  device:string
  generation:number
  session:AbortSignal
  transport:Transport
  schedule:Schedule
  store?:ReturnType<typeof activityStore>
  onResume?:()=>void
  onSyncing?:()=>void
}

function check(valid:boolean): asserts valid {
  if (!valid) throw new SyncError('invalid')
}
const count = (n:number) => Number.isSafeInteger(n) && n>=0

function verify(state:LocalJournal, scope:LearningScope, device:string) {
  const {confirmed,receiptIds,queue,seed,pendingSeed,lastSync,retired} = state
  check(state.scope.learnerId===scope.learnerId && state.scope.language===scope.language &&
    state.scope.courseId===scope.courseId && state.device===device && count(state.generation) &&
    confirmed instanceof Map && queue instanceof Map && Array.isArray(receiptIds) &&
    receiptIds.length===confirmed.size && (lastSync===undefined || count(lastSync)) &&
    (retired===undefined || retired===true))
  if (retired) check(!confirmed.size && !queue.size && !seed && !pendingSeed && lastSync===undefined)
  if (seed) checkSeed(seed,scope)
  if (pendingSeed) {
    checkSeed(pendingSeed,scope,device)
    if (seed) check(fingerprint(seed)===fingerprint(pendingSeed))
  }
  let index = 0
  for (const collection of [confirmed,queue]) {
    for (const [id,e] of collection) {
      validateEvent(e)
      check(e.eventId===id && e.learnerId===scope.learnerId &&
        e.courseId===scope.courseId && e.language===scope.language)
      if (collection===confirmed) check(receiptIds[index++]===id)
      else {
        const prior = confirmed.get(id)
        check(e.deviceId===device && (!prior || same(prior,e)))
      }
    }
  }
}

// The caller supplies a session-bound transport for one verified enrolment.
export async function openActivity(options:Options) {
  const {session,device,generation,transport,schedule} = options
  const scope = {...options.scope}
  session.throwIfAborted()
  check(scope.learnerId===transport.learnerId && count(generation) && generation>0 &&
    [device,scope.learnerId,scope.language,scope.courseId].every(s=>/^[a-zA-Z0-9._:-]{1,160}$/.test(s)))
  const store = options.store ?? activityStore(scope,device)
  const record = await store.read()
  session.throwIfAborted()
  let revision = record===undefined ? 0 : record.revision
  check(count(revision) && (record===undefined || revision>0))
  const state = record===undefined ? journal(scope,device,generation) : record.value
  verify(state,scope,device)
  if (state.generation!==generation || state.retired) {
    // Even a new login must not rebase a deleted device onto another generation.
    if (!state.retired && state.generation<generation)
      await store.write(revision,{...journal(scope,device,state.generation),retired:true})
    throw new SyncError(state.generation>generation ? 'stale' : 'deleted')
  }
  progress(state,Date.now(),schedule)

  let failure:Issue | undefined
  let tail = Promise.resolve()
  let saving = false
  const resume = () => {
    void sync().catch(()=>{}).then(()=>{ if (!session.aborted) options.onResume?.() })
  }
  const client = new Device(state,transport,session,undefined,Date.now,resume)
  function guard() {
    session.throwIfAborted()
    if (failure) throw new SyncError(failure)
    if (state.retired) throw new SyncError('deleted')
  }

  // Foreground, manual and backoff attempts all use this lane. If a save
  // fails, stop this writer until the last committed journal is reopened.
  function run(work:()=>Promise<void>) {
    const task = tail.then(() => { guard(); return work() })
    tail = task.catch(()=>{})
    return task
  }
  async function save() {
    saving = true
    try {
      await store.write(revision,state)
      ++revision
    } catch (e) {
      failure = e instanceof SyncError ? e.issue : 'invalid'
      throw new SyncError(failure)
    } finally { saving = false }
  }
  async function exchange() {
    guard()
    if (!client.online) return
    options.onSyncing?.()
    await client.sync()
    // If sign-out interrupted the exchange, leave the committed queue for
    // the next session. Idempotent retry also covers a crash before save.
    if (!session.aborted || state.retired) await save()
  }
  const sync = () => run(exchange)
  if (typeof window!=='undefined') {
    window.addEventListener('online',resume,{signal:session})
    document.addEventListener('visibilitychange',()=>{ if (!document.hidden) resume() },{signal:session})
  }

  return {
    get pending() { return client.pending },
    get lastSync() { return state.lastSync },
    get issue() { return failure ?? client.issue },
    get status() { return session.aborted ? 'expired' : failure ?? (saving ? 'saving' : client.status) },
    progress() { guard(); return structuredClone(progress(state,Date.now(),schedule)) },
    sync,
    setOnline(value:boolean) {
      guard()
      if (!value) return client.setOnline(false)
      client.online = true
      return sync()
    },
    copy(source:GuestSyncSource) {
      const snapshot = structuredClone(source)
      return run(async () => {
        queueGuest(client,scope,device,snapshot,schedule)
        await save()
        await exchange()
      })
    }
  }
}
