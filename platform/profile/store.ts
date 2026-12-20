import {checkedProfile, guestProfileKey, newProfile, type Profile} from './model.ts'
import type {Identity} from '../identity/session.ts'

export type ProfileStore = {
  load(): Promise<Profile>
  save(profile: Profile): Promise<void>
}

export class ProfileError extends Error {}

export function guestProfiles(storage: Pick<Storage, 'getItem' | 'setItem'> = localStorage): ProfileStore {
  let previous: string | null | undefined
  return {
    async load() {
      previous = undefined
      const raw = storage.getItem(guestProfileKey)
      const profile = raw === null ? newProfile() : checkedProfile(JSON.parse(raw))
      previous = raw
      return profile
    },
    async save(profile) {
      const next = JSON.stringify(checkedProfile(profile))
      function commit() {
        if (previous === undefined || storage.getItem(guestProfileKey) !== previous)
          throw new ProfileError('The profile changed. Reopen it to see the latest settings.')
        storage.setItem(guestProfileKey, next)
        if (storage.getItem(guestProfileKey) !== next) throw Error('Save unverified')
        previous = next
      }
      // Serialise the comparison and write across same-origin tabs where possible.
      const locks = globalThis.navigator?.locks
      if (locks) await locks.request(guestProfileKey, async () => commit())
      else commit()
    }
  }
}

export class SessionError extends ProfileError {
  constructor() { super('Your account is unavailable. Sign in again to edit your profile.') }
}

// Bound to one authenticated session. There is deliberately no local storage
// fallback, account selector, credential cache or background guest upload.
export function accountProfiles(identity: Identity, send = fetch): ProfileStore {
  const endpoint = new URL('/api/v1/profile', identity.apiOrigin)
  if (endpoint.username || endpoint.password ||
      endpoint.protocol !== 'https:' && !(endpoint.protocol === 'http:' &&
        ['localhost','127.0.0.1','[::1]'].includes(endpoint.hostname))) throw Error('Invalid API origin')
  const session = identity.session
  let learner: string | undefined
  let revision: string | undefined

  async function expired(): Promise<never> {
    if (!session.aborted) await identity.expire()
    throw new SessionError()
  }

  async function request(profile?: Profile) {
    if (session.aborted) throw new SessionError()
    const token = await identity.token().catch(() => null)
    if (session.aborted || !token) return expired()
    const headers = new Headers({Authorization:'Bearer ' + token})
    if (profile) {
      if (!revision || !learner) return expired()
      headers.set('Content-Type','application/json')
      headers.set('If-Match',revision)
    }
    const response = await send(endpoint, {
      method:profile ? 'PUT' : 'GET', headers, body:profile ? JSON.stringify(checkedProfile(profile)) : undefined,
      credentials:'omit', cache:'no-store', redirect:'error', referrerPolicy:'no-referrer',
      signal:AbortSignal.any([session,AbortSignal.timeout(10000)])
    })
    if (session.aborted || response.status === 401 || response.status === 403) return expired()
    if (response.status === 412) throw new ProfileError('The profile changed. Reopen it to see the latest settings.')
    if (!response.ok) throw Error('Profile request failed')
    const data = await response.json()
    const tag = response.headers.get('ETag')
    if (session.aborted || typeof data?.learnerId !== 'string' || !data.learnerId ||
      learner && learner !== data.learnerId) return expired()
    if (!tag || !/^"[^"]+"$/.test(tag)) throw Error('Missing profile revision')
    const settings = !profile && data.profile === null ? newProfile() : checkedProfile(data.profile)
    learner = data.learnerId
    revision = tag
    return settings
  }
  return {load:() => request(), async save(profile) { await request(profile) }}
}
