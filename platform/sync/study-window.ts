import {observations, type Action, type Snapshot} from '../guest-events.ts'
import type {Language, Profile} from '../profile/model.ts'
import {enrolledEvidence, type openActivity} from './activity.ts'
import {SyncError} from './protocol.ts'
import {studySnapshot, type StudyContext} from './study-snapshot.ts'

type Client = Awaited<ReturnType<typeof openActivity>>
export type Study = {
  context:StudyContext
  settings():Language | undefined
  profile():Profile | undefined
  travel?:{verify():Promise<void>; local():boolean}
}

// A blank or retired device can never start a new account journal offline.
export function canStudy(client:Client) {
  return client.status==='synced' || (client.lastSync!==undefined &&
    (client.offline || client.issue==='offline') && (!client.issue || client.issue==='offline'))
}

// The dialog retains the authenticated transport. The course gets only a
// disposable projection and an evidence sink, never the token or guest store.
export async function studyWindow(study:Study, client:Client, session:AbortSignal,
  review:boolean, onChange:(render:()=>void)=>void, expire:()=>void, dashboard = false) {
  const settings = study.settings()
  const revision = document.getElementById('learning-shell')?.dataset['revision']
  if (!settings || !revision || !canStudy(client)) throw new SyncError(client.issue ?? 'invalid')
  const {context} = study
  const {snapshot,resume} = await studySnapshot(client.progress(),{
    ...context, fresh:()=>({...context.fresh(),slow:settings.speechSpeed==='slow',hideRoman:settings.readingAid!=='romaji'})
  })
  session.throwIfAborted()
  if (study.settings()!==settings) throw new SyncError('stale')

  const dialog = document.createElement('dialog')
  dialog.setAttribute('aria-label','Account study')
  dialog.style.cssText = 'inset:0;margin:0;border:0;border-radius:0;padding:0;width:100%;max-width:none;height:100dvh;max-height:none;display:grid;grid-template-rows:auto minmax(0,1fr);background:white'
  const bar = document.createElement('div')
  bar.style.cssText = 'display:flex;align-items:center;justify-content:space-between;gap:8px;padding:4px 12px;background:#142f43;color:white;font-size:14px'
  const status = document.createElement('span')
  status.setAttribute('role','status')
  const back = document.createElement('button')
  back.type = 'button'
  back.textContent = dashboard ? 'Learner profile' : 'Back to profile'
  back.className = 'link'
  back.style.cssText = 'min-height:44px;color:inherit;white-space:nowrap'
  const frame = document.createElement('iframe')
  frame.title = 'Account lesson'
  frame.style.cssText = 'width:100%;height:100%;border:0'
  bar.append(status,back)
  dialog.append(bar,frame)

  let previous:Snapshot = snapshot
  let cleanup:(()=>void) | undefined
  let closing = false, failed = false, saving = 0
  const active = () => !session.aborted && !closing && dialog.open
  function render() {
    if (!active()) return
    if (client.issue==='expired' || client.issue==='deleted') return expire()
    const offline = client.offline || !!study.travel?.local()
    frame.toggleAttribute('data-offline',offline)
    const label = failed ? 'Save failed. Some changes may be lost.' :
      saving ? 'Saving on this device…' :
      offline ? 'Offline' : client.issue ? 'Sync paused' : client.status==='synced' ? (client.wordStatus || 'Synced') : 'Syncing…'
    status.textContent = 'Account study · '+label+(client.pending ? ' · '+client.pending+' queued' : '')
  }
  function fail() { failed = true; render() }
  let measure:import('../practice-clock.ts').Measure | undefined
  const store = {
    accountKey:client.accountKey,words:client.words,
    async evidence(scope?:'enrolled') {
      if (!active()) throw new SyncError('expired')
      const profile = study.profile()
      const course = await client.evidence()
      if (!active()) throw new SyncError('expired')
      if (scope!=='enrolled') return course
      const others = await enrolledEvidence(course.baseline,client.generation,profile?.enrolments ?? [],session)
      if (!active() || study.profile()!==profile) throw new SyncError('stale')
      return {...course,...others,localOnly:!!study.travel?.local()}
    },
    preferences() {
      const profile = study.profile()
      return {dailyMinutes:profile?.dailyMinutes ?? settings!.dailyMinutes,
        timeZone:profile?.timeZone ?? 'UTC',languageMinutes:study.settings()?.dailyMinutes ?? settings!.dailyMinutes,
        languageGoals:profile?.languages.map(({language,dailyMinutes})=>({language,dailyMinutes}))}
    },
    study:true,revision,review,resume:dashboard ? undefined : resume,settings:{...settings},active,
    ready(stop:()=>void, clock?:import('../practice-clock.ts').Measure) {
      if (!active() || cleanup) throw new SyncError('invalid')
      cleanup = stop
      measure = clock
      render()
    },
    load() {
      if (!active() || cleanup) throw new SyncError('invalid')
      return structuredClone(snapshot)
    },
    get health() { return failed ? 'unavailable' : 'account' },
    save(value:Snapshot,actions:Action[]) {
      if (!active() || !cleanup || failed) return false
      try {
        const next = structuredClone(value)
        const items = observations(previous,next,structuredClone(actions))
        const interval = items.length ? measure?.(items) : undefined
        if (interval) items.push(interval)
        previous = next
        if (items.length) {
          ++saving
          render()
          void client.record(revision,items).then(render,fail)
          void client.flush().catch(fail).then(()=>{ --saving; render() })
        }
        return true
      } catch { fail(); return false }
    }
  }
  Object.assign(frame,{aobaneStudy:store})
  frame.src = 'account-study.html'+(new URLSearchParams(location.search).get('travel')==='1' ? '?travel=1' : '')
  status.textContent = 'Account study · Opening lesson…'
  onChange(render)
  return new Promise<void>((resolve,reject)=>{
    function remove() {
      session.removeEventListener('abort',remove)
      dialog.close()
      dialog.remove()
      if (failed) reject(new SyncError('invalid'))
      else resolve()
    }
    async function close() {
      if (!active()) return
      back.disabled = true
      // Pausing audio can emit a final checkpoint. Commit locally even if
      // the network is slow, then leave any unconfirmed batch in the queue.
      try { cleanup?.() } catch { fail() }
      closing = true
      frame.inert = true
      await client.flush().catch(fail)
      remove()
    }
    session.addEventListener('abort',remove,{once:true})
    dialog.addEventListener('cancel',event=>{ event.preventDefault(); void close() })
    back.onclick = close
    document.body.append(dialog)
    dialog.showModal()
  })
}
