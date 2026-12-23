import type {GuestSyncSource, WrappedStore} from '../guest-store.ts'
import type {Identity} from '../identity/session.ts'
import {openActivity} from './activity.ts'
import {activityStore, pendingDevices} from './activity-store.ts'
import type {Schedule} from './device.ts'
import {deviceKey} from './device-key.ts'
import {accountSync} from './http.ts'
import {studyFiles} from './study-files.ts'
import {additionalDue} from './study-snapshot.ts'
import {readerTransport} from './travel.ts'
import {canStudy, studyWindow, type Study} from './study-window.ts'
import {project} from './projection.ts'
import {SyncError, type Issue} from './protocol.ts'

declare const Learning: {nextReview:Schedule}
const course = {version:1,language:'ja',courseId:'ja-aobane'} as const
const views = new WeakMap<HTMLElement,AbortController>()
const errors:Record<Issue,string> = {
  offline:'Couldn’t reach your account. Check your connection and refresh.',
  expired:'Sign in again to check your account activity.',
  deleted:'This browser’s connection has been retired.',
  stale:'Activity changed on another device. Refresh to see the latest totals.',
  conflict:'Couldn’t combine these records. Close other tabs and reopen your account history.',
  invalid:'Couldn’t verify this activity. Check your enrolment and browser storage, then try again.'
}

function sourceDevice(source:GuestSyncSource) {
  const match = /^guest:([0-9-]+):(0|[1-9][0-9]*)$/.exec(source.key)
  const {learnerId,language,courseId} = source.baseline
  if (!match || source.key!==learnerId || language!==course.language || courseId!==course.courseId)
    throw new SyncError('invalid')
  return match[1]!
}

// A new browser can read its account without creating or editing a guest
// save. The stored key gives concurrent tabs the same opaque installation ID.
async function readerId(learnerId:string) {
  const pair = await deviceKey([learnerId,course.language,course.courseId,'reader'])
  const raw = await crypto.subtle.exportKey('raw',pair.publicKey)
  return 'reader-'+new Uint8Array(raw,1,16).join('-')
}

function totals(progress:ReturnType<typeof project>, study?:Study) {
  const due = progress.due.length + (study ? additionalDue(progress,study.context) : 0)
  let next = Infinity
  for (const card of progress.cards.values()) next = Math.min(next,card.dueAt)
  const date = Number.isFinite(next) && !due ? ' · Next review '+new Date(next).toLocaleString() : ''
  return 'Sessions complete '+progress.completed.size+' · Reviews '+progress.reviewCount+
    ' · Attempts '+progress.history.filter(e=>e.type==='attempt').length+
    ' · Audio bookmarks '+progress.audio.size+' · Cards due '+due+date
}

// The profile verified this learner for the current session and enrolment.
// Never overlay these results on a shared browser's guest dashboard.
export async function showHistory(host:HTMLElement, identity:Identity, learnerId:string,
  store:Pick<WrappedStore,'syncSource'>, study?:Study, dashboard = false) {
  if (!host.isConnected || identity.session.aborted) return
  views.get(host)?.abort()
  const lifetime = new AbortController()
  views.set(host,lifetime)
  const session = AbortSignal.any([identity.session,lifetime.signal])
  const disconnect = () => lifetime.abort()
  const observer = new MutationObserver(()=>{ if (!host.isConnected) disconnect() })
  observer.observe(document,{childList:true,subtree:true})
  session.addEventListener('abort',()=>{
    observer.disconnect()
    views.delete(host)
    host.replaceChildren()
  },{once:true})

  const summary = document.createElement('p')
  summary.dataset.accountProgress = ''
  const state = document.createElement('p')
  state.dataset.historyState = ''
  const status = document.createElement('p')
  const preview = document.createElement('p')
  preview.dataset.historyPreview = ''
  const actions = document.createElement('div')
  actions.className = 'tools'
  const files = document.createElement('div')
  host.replaceChildren(state,summary,status,preview,actions,files)

  const scope = {learnerId,language:course.language,courseId:course.courseId}
  let connection:AbortController | undefined
  let updateStudy:(()=>void) | undefined
  let device:string
  let client:Awaited<ReturnType<typeof openActivity>> | undefined
  let proposed:string | undefined
  let savedPending = 0
  let savedSync:number | undefined
  let busy = false
  function indicate(label:string) {
    if (session.aborted) return
    const queued = client ? client.pending : savedPending
    const last = client ? client.lastSync : savedSync
    state.textContent = [label,queued ? queued+' queued' : '',last===undefined ? '' :
      'Last successful sync '+new Date(last).toLocaleString()].filter(Boolean).join(' · ')
  }
  function button(label:string, action:()=>void, primary = false) {
    const element = document.createElement('button')
    element.type = 'button'
    element.className = primary ? 'btn outline' : 'link'
    element.style.minHeight = '44px'
    element.textContent = label
    element.addEventListener('click',()=>{ if (element.isConnected && !session.aborted) action() },{signal:session})
    actions.append(element,' ')
  }
  function render(message = '', error?:Issue) {
    if (session.aborted) return
    let issue = error ?? client?.issue
    if (issue==='expired') {
      void identity.expire()
      return
    }
    let account = ''
    // A rejected or unreachable sync endpoint alone does not put the
    // account into offline study. Preserve the paused queue and retry UI.
    const offline = client?.offline || study?.travel?.local()
    if (!busy && client && canStudy(client) && (!issue || (offline && issue==='offline'))) {
      try { account = 'Account · '+totals(client.progress(),study) }
      catch { issue = 'invalid' }
    }
    if (issue==='deleted') { savedPending = 0; savedSync = undefined }
    indicate(offline ? 'Offline' : issue ? 'Sync paused' : account ? (client?.wordStatus || 'Synced') : busy ? 'Checking account' : 'Device only')
    summary.hidden = !account
    summary.textContent = account
    status.setAttribute('role',issue && !(offline && account) ? 'alert' : 'status')
    status.textContent = offline && account ? 'Saved here. Sync resumes when connected.' : issue ? errors[issue]+(client?.pending ? ' Some activity is still unconfirmed.' : '') : message
    preview.hidden = !proposed || !account
    if (!proposed) preview.textContent = ''
    actions.replaceChildren()
    files.replaceChildren()
    if (offline && account && study && client) {
      button('Study offline',()=>void run('Opening lesson…',()=>start(study,false,true)),true)
      button('Retry sync',()=>void run('Checking connection…',sync))
    } else if (account && proposed) {
      button('Copy guest activity',()=>void run('Copying guest activity…',copy),true)
      button('Cancel',()=>{ proposed = undefined; render() })
    } else if (account) {
      if (study && client) {
        files.append(studyFiles(study,client,Learning.nextReview))
        button('Study with account',()=>void run('Opening lesson…',()=>start(study,false)),true)
        button('Review account cards',()=>void run('Opening reviews…',()=>start(study,true)),true)
      }
      button(study ? 'Preview import from this device' : 'Preview guest activity',()=>void run('Checking guest activity…',inspect),!study)
      button('Refresh',()=>void run('Refreshing account activity…',sync))
    } else if (!busy && issue!=='deleted') {
      button('Refresh',()=>void showHistory(host,identity,learnerId,store,study,dashboard))
    }
    button('Disconnect',disconnect)
  }
  async function run(message:string, work:()=>Promise<string>) {
    if (session.aborted || busy) return
    busy = true
    render(message)
    let error:Issue | undefined
    try { message = await work() }
    catch (e) { error = e instanceof SyncError ? e.issue : 'invalid' }
    busy = false
    render(message,error)
  }

  async function inspect() {
    const source = await store.syncSource().catch(()=>undefined)
    if (!source)
      return 'A verified guest save is needed. Save a lesson, then reopen account history.'
    const {baseline,events} = source
    if (!events.length && !baseline.completed.length && !baseline.reviewCount && !baseline.cards.length)
      return 'No guest activity to copy yet.'
    const progress = project(events,baseline,Date.now(),Learning.nextReview,baseline)
    session.throwIfAborted()
    proposed = JSON.stringify(source)
    preview.textContent = 'Guest · Device only · '+totals(progress)
    const records = events.length===1 ? '1 activity record' : events.length+' activity records'
    return 'Copy this browser’s guest summary and '+records+' into this account? '+
      'They may include other people’s study. The guest save stays here. No recordings or notes are copied.'
  }
  async function copy() {
    const snapshot = proposed
    proposed = undefined
    const latest = await store.syncSource().catch(()=>undefined)
    if (!latest || JSON.stringify(latest)!==snapshot)
      return 'The guest save changed or became unavailable. Preview it again before copying.'
    session.throwIfAborted()
    await connect(sourceDevice(latest))
    await client!.copy(latest)
    return 'Guest activity copied. Your guest save is unchanged.'
  }
  async function sync() {
    await client!.sync()
    return ''
  }

  async function start(target:Study, review:boolean, home = false) {
    // A guest mirror keeps allocating its numeric IDs outside the session.
    // Account study always uses a separate, stable per-learner device.
    await connect(await readerId(learnerId))
    identity.useAccountDashboard?.(true)
    try { await studyWindow(target,client!,session,review,render=>updateStudy=render,()=>void identity.expire(),home) }
    finally { updateStudy = undefined }
    return sync()
  }

  async function connect(id:string) {
    session.throwIfAborted()
    if (device===id && client) {
      if (!canStudy(client)) throw new SyncError(client.issue ?? 'stale')
      return
    }
    if (client && client.status!=='synced') throw new SyncError(client.issue ?? 'stale')
    connection?.abort()
    connection = new AbortController()
    const signal = AbortSignal.any([session,connection.signal])
    device = id
    client = undefined
    savedPending = 0
    savedSync = undefined
    const saved = await activityStore(scope,device).read()
    signal.throwIfAborted()
    if (saved?.value.retired) throw new SyncError('deleted')
    if (saved) {
      savedPending = (saved.value.words?.changes.size ?? 0) + saved.value.queue.size + (saved.value.pendingSeed ? 1 : 0)
      savedSync = saved.value.lastSync
      indicate('Connecting…')
    }
    const remote = accountSync({apiOrigin:identity.apiOrigin,token:identity.token.bind(identity),session:signal},learnerId,device)
    // Never advance a returning browser or its queue across a study reset.
    const reader = !!study && id.startsWith('reader-') && saved?.value.lastSync!==undefined
    if (!reader && (study?.travel?.local() || navigator.onLine===false)) throw new SyncError('offline')
    const generation = saved ? saved.value.generation : await remote.status(course)
    const original = {...course,generation}
    const transport = reader
      ? readerTransport(remote,original,async()=>{ await study?.travel?.verify() },signal)
      : remote
    if (!reader) await remote.register(original)
    client = await openActivity({scope,device,generation,transport,session:signal,schedule:Learning.nextReview,
      words:study && id.startsWith('reader-') ? remote.words : undefined,
      followNetwork:!!study,
      onSyncing() { updateStudy?.(); indicate('Syncing…') },
      onResume() {
        updateStudy?.()
        if (!busy) {
          proposed = undefined
          render('Account activity refreshed.')
        }
      }})
    await client.sync()
    if (!canStudy(client)) throw new SyncError(client.issue ?? 'offline')
  }

  await run('Checking account activity…',async ()=>{
    const pending = study?.travel?.local() || navigator.onLine===false ? [] : await pendingDevices(scope)
    // A guest copy and a signed-in lesson can both be interrupted in
    // different tabs. Drain each committed queue under its original device.
    for (const id of pending) await connect(id)
    // Do not register a guest device or read its journal until the learner
    // explicitly previews and approves a copy.
    if (study && dashboard) return start(study,false,true)
    if (!pending.length) await connect(await readerId(learnerId))
    return ''
  })
}
