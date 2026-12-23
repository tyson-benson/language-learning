import {checkedProfile, guestProfileKey, newProfile, type Profile} from './model.ts'
import type {Identity} from '../identity/session.ts'

// HOSTED_IDENTITY is defined only for the shipped identity entry. Local
// development can still run a loopback server without an identity build.
declare const HOSTED_IDENTITY: boolean

export type ProfileStore = {
  readonly offline?:boolean
  load(onRetry?: () => void): Promise<Profile>
  save(profile: Profile): Promise<void>
}

// The optional identity bundle has its own copy of these error classes.
export class ProfileError extends Error { readonly profileError = true }
export function profileError(error:unknown):error is ProfileError {
  return error instanceof Error && 'profileError' in error && error.profileError===true
}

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

export class NetworkError extends Error {}

export class SessionError extends ProfileError {
  override name = 'SessionError'
  constructor() { super('Your account is unavailable. Sign in again to edit your profile.') }
}

function pause(delay: number, signal: AbortSignal) {
  return new Promise<void>(resolve => {
    if (signal.aborted) return resolve()
    const timer = setTimeout(finish, delay)
    function finish() {
      clearTimeout(timer)
      signal.removeEventListener('abort', finish)
      resolve()
    }
    signal.addEventListener('abort', finish, {once:true})
  })
}

// Bound to one authenticated session. There is deliberately no local storage
// fallback, account selector, credential cache or background guest upload.
export function accountProfiles(identity: Identity, send = fetch): ProfileStore {
  const endpoint = new URL('/api/v1/profile', identity.apiOrigin)
  if (endpoint.username || endpoint.password ||
      endpoint.protocol !== 'https:' && !(typeof HOSTED_IDENTITY === 'undefined' && endpoint.protocol === 'http:' &&
        ['localhost','127.0.0.1','[::1]'].includes(endpoint.hostname))) throw Error('Invalid API origin')
  const session = identity.session
  let learner: string | undefined
  let revision: string | undefined

  async function expired(): Promise<never> {
    if (!session.aborted) await identity.expire()
    throw new SessionError()
  }

  // The staging database has taken over 90s to resume. Only the initial
  // read can retry. A timed-out PUT might already have committed.
  async function firstRead(options: RequestInit, onRetry?: () => void) {
    const deadline = AbortSignal.any([session, AbortSignal.timeout(150_000)])
    let reference = ''
    for (let attempt = 0; attempt < 12; attempt++) {
      const delay = [0, 3000, 7000, 10000][attempt] ?? 15000
      if (delay) {
        onRetry?.()
        await pause(delay, deadline)
      }
      if (session.aborted) throw new SessionError()
      if (deadline.aborted) break
      try {
        const signal = AbortSignal.any([deadline, AbortSignal.timeout(10000)])
        const response = await send(endpoint, {...options, signal})
        if (response.status < 500) return response
        const id = response.headers.get('X-Request-Id')
        if (id && /^[0-9a-f]{32}$/i.test(id)) reference = ' Request ID ' + id
        void response.body?.cancel().catch(() => {})
        if (![502,503,504].includes(response.status)) break
      } catch (error) {
        if (session.aborted) throw new SessionError()
        if (deadline.aborted) break
        if (error instanceof TypeError) throw new NetworkError()
        if (!(error instanceof DOMException && error.name === 'TimeoutError')) throw error
      }
    }
    throw new ProfileError('Could not load your account.' + reference)
  }

  async function request(profile?: Profile, onRetry?: () => void) {
    if (session.aborted) throw new SessionError()
    const token = await identity.token().catch(error => {
      if (!session.aborted && error instanceof NetworkError) throw error
      return null
    })
    if (session.aborted || !token) return expired()
    const headers = new Headers({Authorization:'Bearer ' + token})
    if (profile) {
      if (!revision || !learner) return expired()
      headers.set('Content-Type','application/json')
      headers.set('If-Match',revision)
    }
    const options: RequestInit = {
      method:profile ? 'PUT' : 'GET', headers, body:profile ? JSON.stringify(checkedProfile(profile)) : undefined,
      credentials:'omit', cache:'no-store', redirect:'error', referrerPolicy:'no-referrer'
    }
    const response = !profile && !learner ? await firstRead(options, onRetry)
      : await send(endpoint, {...options, signal:AbortSignal.any([session,AbortSignal.timeout(10000)])})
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
    identity.history?.verified(data.learnerId,settings)
    revision = tag
    return settings
  }
  return {load:onRetry => request(undefined, onRetry), async save(profile) { await request(profile) }}
}
