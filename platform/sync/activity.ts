import {emptyWords, notebook} from './words.ts'
import type {GuestSyncSource} from '../guest-store.ts'
import {validateEvent, type Evidence, type LearningEvent, type LearningScope} from '../learning-events.ts'
import type {CourseEvidence} from '../evidence.ts'
import type {Profile} from '../profile/model.ts'
import {activityStore, savedReader} from './activity-store.ts'
import {Device, journal, progress, type LocalJournal, type Schedule} from './device.ts'
import type {StudySource} from './portable.ts'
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
  words?:import('./http.ts').Connection['words']
  followNetwork?:boolean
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

// Reports reuse each enrolled course's last successful sync and local
// outbox. Keep the journals separate, even when lesson or event IDs match.
export async function enrolledEvidence(current:LearningScope, generation:number,
  enrolments:Profile['enrolments'], session:AbortSignal, factory:IDBFactory = indexedDB) {
  const otherCourses:CourseEvidence[] = []
  const unavailable:string[] = []
  for (const {language,course:courseId} of enrolments) {
    if (courseId===current.courseId && language===current.language) continue
    session.throwIfAborted()
    const scope = {learnerId:current.learnerId,language,courseId}
    try {
      const device = await savedReader(scope,factory)
      const state = device && (await activityStore(scope,device,factory).read())?.value
      check(!!state && !state.retired && state.generation===generation && state.lastSync!==undefined)
      verify(state,scope,device)
      // Legacy summaries contain no dated practice. Leave words, notes,
      // old cards and all device registration details outside this view.
      const events = [...state.confirmed.values(), ...state.queue.values()].filter(e =>
        ['active','listen','attempt','help','review','complete'].includes(e.type))
      otherCourses.push({baseline:{...scope,completed:[],cards:[],reviewCount:0},events})
    } catch { unavailable.push(language) }
  }
  session.throwIfAborted()
  return {otherCourses,unavailable}
}

function lane() {
  let tail = Promise.resolve()
  return (work:()=>void | Promise<void>)=>{
    const task = tail.then(work)
    tail = task.catch(()=>{})
    return task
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
  let saving = false
  const resume = () => {
    if (options.followNetwork && !client.online) return
    void sync().catch(()=>{}).then(()=>{ if (!session.aborted) options.onResume?.() })
  }
  const client = new Device(state,transport,session,undefined,Date.now,resume)
  function guard() {
    session.throwIfAborted()
    if (failure) throw new SyncError(failure)
    if (state.retired) throw new SyncError('deleted')
  }

  // One durable writer, one network exchange. Events recorded while an
  // older batch is in flight must reach IndexedDB without waiting for HTTP.
  // Only move them to the sender at the start of a subsequent exchange.
  const write = lane()
  const send = lane()
  const staged = new Map<string,LearningEvent>()
  const local = ():LocalJournal => staged.size
    ? {...state,queue:new Map([...state.queue,...staged])} : state

  // New receipts may include our own records after an interrupted upload
  // or a local restore. Process each receipt once, regardless of arrival order.
  let scanned = 0, sequence = 0
  for (const event of state.queue.values()) sequence = Math.max(sequence,event.sequence)
  type Item = Evidence & {sessionId:string}
  function stage(contentRevision:string,items:readonly Item[],occurredAt:number) {
    // Numeric guest devices keep allocating IDs in their original store.
    check(!/^[0-9-]+$/.test(device) && Array.isArray(items) && items.length>0)
    while (scanned<state.receiptIds.length) {
      const event = state.confirmed.get(state.receiptIds[scanned++]!)!
      if (event.deviceId===device) sequence = Math.max(sequence,event.sequence)
    }
    let next = sequence
    const batch:LearningEvent[] = []
    for (const item of items) {
      const envelope = {...scope,version:1 as const,deviceId:device,revision:contentRevision,
        occurredAt,sequence:++next,eventId:device+':'+next}
      // Until the server has a word sense registry, do not queue word saves.
      check(!!item && item.type!=='save-word' && !Object.keys(item).some(k=>Object.hasOwn(envelope,k)))
      const event = {...item,...envelope}
      try { validateEvent(event) } catch { throw new SyncError('invalid') }
      // JSON omits undefined fields. Match that shape when comparing receipts.
      if ('turnId' in event && event.turnId===undefined) delete event.turnId
      if ('cueId' in event && event.cueId===undefined) delete event.cueId
      check(!state.confirmed.has(event.eventId) && !state.queue.has(event.eventId))
      batch.push(event)
    }
    sequence = next
    for (const event of batch) staged.set(event.eventId,event)
  }

  async function save() {
    if (failure) throw new SyncError(failure)
    saving = true
    try {
      const snapshot = local()
      // A pending pull can append receipts or retire this device while
      // IndexedDB opens. Hold a stable view until the transaction commits.
      await store.write(revision,client.status==='syncing' ? {
        ...snapshot,confirmed:new Map(snapshot.confirmed),receiptIds:snapshot.receiptIds.slice(),
        queue:new Map(snapshot.queue)
      } : snapshot)
      ++revision
    } catch (e) {
      failure = e instanceof SyncError ? e.issue : 'invalid'
      throw new SyncError(failure)
    } finally { saving = false }
  }
  async function exchange() {
    let delivery:Promise<void> | undefined
    await write(()=>{
      guard()
      if (!client.online) return
      if (staged.size) {
        client.queue([...staged.values()])
        staged.clear()
      }
      options.onSyncing?.()
      delivery = client.sync()
    })
    if (!delivery) return
    await delivery
    // If sign-out interrupted the exchange, leave the committed queue for
    // the next session. Idempotent retry also covers a crash before save.
    await write(async()=>{
      if (state.retired) staged.clear()
      if (!session.aborted || state.retired) await save()
    })
  }
  // Only the authenticated account reader has a word transport. A successful
  // journal exchange verifies the live enrolment, device and generation first.
  const partition = {version:1 as const,language:scope.language,courseId:scope.courseId,generation}
  let retryWords:ReturnType<typeof setTimeout> | undefined
  let wordIssue:Issue | undefined
  let retryDelay = 1000
  session.addEventListener('abort',()=>clearTimeout(retryWords),{once:true})
  function report() { if (!session.aborted) options.onResume?.() }
  function edited() {
    options.onSyncing?.()
    void write(async()=>{ guard(); await save() }).then(()=>{
      report()
      return send(async()=>{
        if (book?.pending && client.online) {
          if (client.issue || !clientStateReady()) await exchange()
          await syncWords()
        }
      })
    }).catch(()=>{ wordIssue='invalid' }).finally(report)
  }
  function clientStateReady() { return !client.issue && !state.retired && state.lastSync!==undefined }
  const book = options.words ? notebook(state.words??=emptyWords(),partition,guard,edited) : undefined
  async function syncWords() {
    if (!book || !options.words || !client.online || !clientStateReady()) return
    clearTimeout(retryWords)
    try {
      let more = true
      while (more) {
        guard()
        if (!client.online) return
        const request = book.request()
        const page = await options.words(request)
        await write(async()=>{
          guard()
          more = book.accept(request,page)
          await save()
        })
      }
      wordIssue = undefined
      retryDelay = 1000
    } catch (e) {
      if (session.aborted) return
      wordIssue = e instanceof SyncError ? e.issue : 'invalid'
      // A separate notebook outage must not prevent lesson sync.
      if (wordIssue==='offline' && client.online) {
        retryWords = setTimeout(resume,retryDelay)
        retryDelay = Math.min(32000,retryDelay*2)
      }
    }
  }
  const sync = () => send(async()=>{ await exchange(); await syncWords() })
  if (typeof window!=='undefined') {
    if (options.followNetwork) {
      const offline = () => {
        void client.setOnline(false)
        options.onResume?.()
      }
      window.addEventListener('offline',offline,{signal:session})
      window.addEventListener('online',()=>{ client.online = true; resume() },{signal:session})
      if (navigator.onLine===false) void client.setOnline(false)
    } else window.addEventListener('online',resume,{signal:session})
    document.addEventListener('visibilitychange',()=>{ if (!document.hidden) resume() },{signal:session})
  }

  return {
    get offline() { return !client.online },
    get pending() { return client.pending+staged.size+(book?.pending ?? 0) },
    words:book?.storage,
    generation,
    accountKey:device+'.'+scope.courseId+'.'+generation,
    get wordStatus() {
      if (book?.conflicted) return 'Open My words to resolve edits'
      if (wordIssue) return 'My words sync paused'
      if (book?.pending) return 'Syncing…'
      return ''
    },
    async evidence() {
      await write(guard)
      const seed = state.seed ?? state.pendingSeed
      const baseline = {...scope,completed:seed?.completed ?? [],cards:seed?.cards ?? [],reviewCount:seed?.reviewCount ?? 0}
      return structuredClone({events:progress(local(),Date.now(),schedule).history,baseline})
    },
    get lastSync() { return state.lastSync },
    get issue() { return failure ?? client.issue ?? (wordIssue==='expired' || wordIssue==='deleted' ? wordIssue : undefined) },
    get status() {
      if (session.aborted) return 'expired'
      if (failure) return failure
      if (saving) return 'saving'
      const status = client.status
      return staged.size && (status==='synced'||status==='device') ? 'queued' : status
    },
    progress() { guard(); return structuredClone(progress(local(),Date.now(),schedule)) },
    // A portable file describes confirmed work at one successful sync. The
    // queue, transport and device registration never belong in a backup.
    studySource():StudySource {
      guard()
      check(!saving && !staged.size && client.status==='synced')
      const seed = state.seed
      const baseline = seed && {...scope,completed:seed.completed,cards:seed.cards,reviewCount:seed.reviewCount}
      return structuredClone({scope,baseline,events:[...state.confirmed.values()]})
    },
    // Wait only for local commits before closing an account session.
    flush() { return write(guard) },
    async record(contentRevision:string,items:readonly Item[]) {
      const occurredAt = Date.now()
      const snapshot = structuredClone(items)
      await write(async()=>{
        guard()
        stage(contentRevision,snapshot,occurredAt)
        await save()
      })
      await send(async()=>{
        guard()
        if (staged.size) await exchange()
      })
    },
    sync,
    setOnline(value:boolean) {
      guard()
      if (!value) return client.setOnline(false)
      client.online = true
      return sync()
    },
    copy(source:GuestSyncSource) {
      const snapshot = structuredClone(source)
      return send(async () => {
        await write(async()=>{
          guard()
          queueGuest(client,scope,device,snapshot,schedule)
          await save()
        })
        await exchange()
      })
    }
  }
}
