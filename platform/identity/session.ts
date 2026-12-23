import {CacheLookupPolicy, type AccountInfo, type IPublicClientApplication} from '@azure/msal-browser'
import type {DemoSession} from '../sync/demo.ts'
import {accountProfiles, NetworkError, type ProfileStore} from '../profile/store.ts'

export type History = {
  verified(learnerId:string, profile:import('../profile/model.ts').Profile):void
  enrolled():boolean
  open(host:HTMLElement, context:import('../learner/panel.ts').Context, dashboard?:boolean):Promise<void>
}
export type Identity = {
  history?: History
  profiles?(): ProfileStore
  remembered?: string
  // A navigation preference only. Never used to select or authorise an account.
  useAccountDashboard?(enabled:boolean):void
  demo?: never
  apiOrigin: string
  session: AbortSignal
  token(): Promise<string | null>
  expire(): Promise<void>
}
export type SignIn = {
  demoNames?: never
  canRemember?: boolean
  resume?():Identity | undefined
  login(prompt?: 'login' | 'create', remember?: boolean): Promise<Identity>
  logout(): Promise<void>
  dispose(): void
}

// Demo sessions have neither an API address nor a token provider.
export type DemoIdentity = Pick<Identity,'session' | 'expire'> & {
  history?: never
  profiles?: never
  remembered?: never
  useAccountDashboard?: never
  demo:string
  store:ProfileStore
  openSync(update:()=>void):DemoSession
  openSavedSync(update:()=>void):Promise<DemoSession>
}
export type DemoSignIn = Pick<SignIn,'logout' | 'dispose'> & {
  canRemember?: never
  demoNames: readonly string[]
  login(name?: string): Promise<DemoIdentity>
}
export type ProfileIdentity = Identity | DemoIdentity
export type ProfileProvider = SignIn | DemoSignIn

type Client = Pick<IPublicClientApplication, 'loginPopup' | 'acquireTokenSilent' | 'logoutPopup' | 'clearCache' |
  'getActiveAccount' | 'setActiveAccount' | 'ssoSilent'>

type StorageArea = Pick<Storage,'getItem'|'setItem'|'removeItem'>
type Remembered = {id:string; until:number; owner:string}
type Device = Awaited<ReturnType<typeof privateDevice>>
const lifetime = 30 * 24 * 60 * 60 * 1000
const dashboard = 'aobane.study.active'
const offline = 'aobane.study.offline.v1'
function valid(account?:AccountInfo | null):account is AccountInfo {
  return !!account && [account.homeAccountId,account.localAccountId,account.tenantId].every(id=>typeof id==='string' && id.length>0)
}
function same(a:AccountInfo,b:AccountInfo) {
  return a.homeAccountId===b.homeAccountId && a.localAccountId===b.localAccountId && a.tenantId===b.tenantId
}

// A device remembers the explicit choice and a comparison value only. MSAL
// manages all credentials, including whether they survive a browser restart.
async function owner(account:AccountInfo, id:string) {
  const bytes = new TextEncoder().encode(JSON.stringify([id,account.homeAccountId,account.localAccountId,account.tenantId]))
  return Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes)),b=>b.toString(16).padStart(2,'0')).join('')
}

export async function privateDevice(client:Client, storage:StorageArea, events:EventTarget, appId:string) {
  const key = 'aobane.remember.v1.'+appId
  function current(choice:Remembered) {
    try { return storage.getItem(key)===JSON.stringify(choice) }
    catch { return false }
  }
  function clear(choice:Remembered) {
    if (!current(choice)) return
    storage.removeItem(key)
    storage.removeItem(dashboard)
    try {
      if (JSON.parse(storage.getItem(offline) ?? 'null')?.remembered===choice.id)
        storage.removeItem(offline)
    } catch { /* The selection was already revoked. */ }
  }
  async function choose(account:AccountInfo) {
    const id = crypto.randomUUID()
    const choice = {id,until:Date.now()+lifetime,owner:await owner(account,id)}
    if (storage.getItem(key)!==null) throw Error('Another sign-in is active')
    storage.setItem(key,JSON.stringify(choice))
    if (!current(choice)) throw Error('Storage unavailable')
    return choice
  }
  let ready:{choice:Remembered, account:AccountInfo|null} | undefined
  const raw = storage.getItem(key)
  if (raw!==null) {
    let choice:Remembered | undefined
    try { choice = JSON.parse(raw) } catch { /* Treat invalid selections as signed out. */ }
    const now = Date.now()
    const account = client.getActiveAccount()
    if (choice && typeof choice.id==='string' && /^[0-9a-f-]{36}$/.test(choice.id) &&
        Number.isSafeInteger(choice.until) && choice.until>now && choice.until<=now+lifetime &&
        typeof choice.owner==='string' && /^[0-9a-f]{64}$/.test(choice.owner) &&
        (!account || (valid(account) && choice.owner===await owner(account,choice.id))) && current(choice)) {
      ready = {choice,account}
    } else if (storage.getItem(key)===raw) {
      if (choice && current(choice)) clear(choice)
      else { storage.removeItem(key); storage.removeItem(dashboard) }
      client.setActiveAccount(null)
      await client.clearCache().catch(()=>{})
    }
  }
  return {client,storage,events,current,clear,choose,ready,empty:()=>storage.getItem(key)===null}
}

// Never infer an account from cache order. Shared devices use the existing
// tab client. Only an explicit journal sign-in can select the persistent one.
export function signIn(shared: Client, apiOrigin: string, scope: string, journalScope?: string,
  tab?: Pick<Storage,'setItem'|'removeItem'>, device?:Device): SignIn {
  const scopes = journalScope ? [scope,journalScope] : [scope]
  if (!journalScope || !tab) device = undefined
  let client = shared
  let active: {account: AccountInfo|null; controller: AbortController; choice?:Remembered} | undefined
  let clearing: Promise<void> | undefined
  let disposed = false
  let busy = false

  function end() {
    const current = active
    active = undefined
    current?.controller.abort()
    return current
  }
  const forget = () => client.clearCache().catch(() => {})

  function preferStudy(enabled:boolean) {
    try {
      if (journalScope && enabled) tab?.setItem(dashboard,'1')
      else tab?.removeItem(dashboard)
      if (active?.choice && device?.current(active.choice)) {
        if (enabled) device.storage.setItem(dashboard,'1')
        else device.storage.removeItem(dashboard)
      }
    } catch { /* A missing navigation hint must not block sign-out. */ }
  }

  // Losing ownership in another tab must never clear the new selection.
  function deselect() {
    preferStudy(false)
    try {
      if (active?.choice) {
        if (!device?.current(active.choice)) return false
        device.clear(active.choice)
      }
      if (tab) client.setActiveAccount(null)
    } catch { /* Still abort this session and clear the MSAL cache. */ }
    return true
  }

  function connect(account:AccountInfo|null,choice?:Remembered):Identity {
    const controller = new AbortController()
    const state = {account,controller,choice}
    active = state
    const session = controller.signal
    async function expire() {
      if (active!==state) return
      clearing = deselect() ? forget() : Promise.resolve()
      end()
      await clearing
      clearing = undefined
    }
    function check() {
      if (choice && (choice.until<=Date.now() || !device?.current(choice))) void expire()
      return !session.aborted
    }
    if (choice && device) {
      const events = device.events
      events.addEventListener('storage',check,{signal:session})
      events.addEventListener('pageshow',check,{signal:session})
      events.addEventListener('focus',check,{signal:session})
      // JS timers are limited to about 24 days. Check again after suspension.
      let timer:number
      function schedule() {
        if (check()) timer = setTimeout(schedule,Math.min(86_400_000,choice!.until-Date.now()))
      }
      session.addEventListener('abort',()=>clearTimeout(timer),{once:true})
      schedule()
    }
    return {
      apiOrigin, session, expire, remembered:choice?.id,
      profiles() { return accountProfiles(this) },
      useAccountDashboard(enabled) { if (check()) preferStudy(enabled) },
      async token() {
        if (!check()) return null
        if (choice && globalThis.navigator?.onLine===false) throw new NetworkError('Offline')
        try {
          // If the provider's encrypted cache ended with the browser, only
          // silent SSO for the original account may renew this selection.
          const result = state.account ? await client.acquireTokenSilent({
            account:state.account, scopes, cacheLookupPolicy:choice ? CacheLookupPolicy.Default : CacheLookupPolicy.AccessTokenAndRefreshToken
          }) : await client.ssoSilent({scopes})
          if (!check()) return null
          const selected = choice && client.getActiveAccount()
          if (valid(result.account) && result.accessToken && (!state.account || same(result.account,state.account)) &&
              (!selected || same(result.account,selected)) && (!choice || choice.owner===await owner(result.account,choice.id))) {
            if (!check()) return null
            if (!state.account) {
              state.account = result.account
              client.setActiveAccount(result.account)
            }
            return result.accessToken
          }
        } catch (error) {
          const code = (error as {errorCode?:string})?.errorCode
          if (choice && check() && (globalThis.navigator?.onLine===false ||
              code==='no_network_connectivity' || code==='get_request_failed' || code==='post_request_failed'))
            throw new NetworkError('Offline')
        }
        await expire()
        return null
      }
    }
  }

  return {
    canRemember:!!device,
    resume() {
      if (!tab || disposed || active || busy || clearing) return
      const account = shared.getActiveAccount()
      if (valid(account)) {
        client = shared
        return connect(account)
      }
      const ready = device?.ready
      if (ready && device?.current(ready.choice) && ready.choice.until>Date.now()) {
        client = device.client
        return connect(ready.account,ready.choice)
      }
      preferStudy(false)
      return undefined
    },

    async login(prompt = 'login',remember = false) {
      if (busy || disposed || active || remember && !device) throw Error('Sign-in unavailable')
      busy = true
      let choice:Remembered | undefined
      try {
        if (clearing) await clearing
        if (disposed || (remember && !device?.empty())) throw Error('Sign-in ended')
        client = remember ? device!.client : shared
        const {account} = await client.loginPopup({scopes, prompt})
        if (disposed || !valid(account)) throw Error('Sign-in ended')
        if (remember) {
          choice = await device!.choose(account)
          if (disposed) throw Error('Sign-in ended')
        }
        const identity = connect(account,choice)
        if (tab) client.setActiveAccount(account)
        identity.useAccountDashboard?.(true)
        return identity
      } catch {
        if (choice && disposed) device?.clear(choice)
        // A cancelled popup may finish after a different profile signed in.
        if (!disposed && (!remember || choice || device?.empty())) {
          const clear = deselect()
          end()
          if (clear) await forget()
        }
        throw Error('Sign-in did not complete')
      } finally { busy = false }
    },

    async logout() {
      if (!active) return
      busy = true
      const clear = deselect()
      const current = end()!
      try {
        if (clear && current.account && globalThis.navigator?.onLine!==false)
          await client.logoutPopup({account:current.account})
      } finally {
        if (!disposed && clear && (!current.choice || device?.empty())) await forget()
        busy = false
      }
    },

    dispose() {
      if (disposed) return
      disposed = true
      // Closing a verified profile cancels its work, not the selected sign-in.
      const current = end()
      if (!tab || (!current && busy && (client===shared || device?.empty()))) void forget()
    }
  }
}
