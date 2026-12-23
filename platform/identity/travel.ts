import {checkedProfile, newProfile, type Profile} from '../profile/model.ts'
import {accountProfiles, NetworkError, ProfileError, SessionError, type ProfileStore} from '../profile/store.ts'
import {SyncError} from '../sync/protocol.ts'
import type {Identity} from './session.ts'

const key = 'aobane.study.offline.v1'
const course = 'ja-aobane'
const enrolled = (profile:Profile) => profile.enrolments.some(e=>e.course===course && e.language==='ja')

// A private-device choice grants local study only. Keep the minimum settings
// needed for local planning, never the name, other courses, tokens or API response.
export function travelProfile(identity:Identity, storage:Pick<Storage,'getItem'|'setItem'|'removeItem'>,
  select:(owner:string, profile:Profile)=>void, send = fetch) {
  const {remembered,session} = identity
  let localOwner:string | undefined
  function save(owner:string,profile:Profile) {
    if (!remembered || session.aborted) return
    if (localOwner && localOwner!==owner) {
      void identity.expire()
      throw new SessionError()
    }
    localOwner = undefined
    const settings = profile.languages.find(s=>s.language==='ja')
    try {
      if (settings && enrolled(profile))
        storage.setItem(key,JSON.stringify({remembered,owner,settings,
          dailyMinutes:profile.dailyMinutes,timeZone:profile.timeZone,
          languageGoals:profile.languages.filter(s=>s.language!=='ja').map(({language,dailyMinutes})=>({language,dailyMinutes}))}))
      else storage.removeItem(key)
    } catch { /* Loss of local storage must not block online study. */ }
  }
  function restore() {
    if (!remembered || session.aborted) throw new SessionError()
    try {
      const row = JSON.parse(storage.getItem(key) ?? 'null')
      if (row?.remembered===remembered && typeof row.owner==='string' &&
          /^[a-zA-Z0-9._:-]{1,160}$/.test(row.owner) && row.settings?.language==='ja') {
        const defaults = newProfile()
        const profile = checkedProfile({...defaults,dailyMinutes:row.dailyMinutes ?? defaults.dailyMinutes,
          timeZone:row.timeZone ?? defaults.timeZone,languages:[row.settings,
            ...(row.languageGoals ?? []).map((goal:{language:string;dailyMinutes:number})=>({
              language:goal.language,dailyMinutes:goal.dailyMinutes,readingAid:'none',speechSpeed:'natural',level:'beginner'
            }))],
          enrolments:[{course,language:'ja',resume:null}]})
        localOwner = row.owner
        select(row.owner,profile)
        return profile
      }
    } catch { /* Never switch to the guest or another account's save. */ }
    throw new ProfileError('Connect and open your account dashboard once before studying offline.')
  }
  function profiles():ProfileStore {
    const remote = accountProfiles(identity,send)
    let offline = false
    return {
      get offline() { return offline },
      async load(retry) {
        if (globalThis.navigator?.onLine!==false) {
          try { return await remote.load(retry) }
          catch (e) { if (!(e instanceof NetworkError)) throw e }
        }
        offline = true
        return restore()
      },
      save(profile) {
        if (offline) throw new ProfileError('Reopen your profile online to edit settings.')
        return remote.save(profile)
      }
    }
  }
  // The live store calls history.verified -> save before this resolves.
  // No ticket, push or pull can use a locally selected learner as authority.
  async function verify() {
    if (!localOwner) return
    try {
      const profile = await accountProfiles(identity,send).load()
      if (session.aborted || localOwner || !enrolled(profile)) throw new SessionError()
    } catch (e) {
      if (session.aborted || e instanceof SessionError) {
        if (!session.aborted) await identity.expire()
        throw new SyncError('expired')
      }
      throw new SyncError(e instanceof NetworkError || e instanceof ProfileError ? 'offline' : 'invalid')
    }
  }
  return {save, profiles, verify, local:()=>!!localOwner}
}
