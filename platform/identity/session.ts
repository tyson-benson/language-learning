import {CacheLookupPolicy, type AccountInfo, type IPublicClientApplication} from '@azure/msal-browser'
import type {DemoSession} from '../sync/demo.ts'
import type {ProfileStore} from '../profile/store.ts'

export type History = {
  verified(learnerId:string, profile:import('../profile/model.ts').Profile):void
  enrolled():boolean
  open(host:HTMLElement, context:import('../learner/panel.ts').Context, dashboard?:boolean):Promise<void>
}
export type Identity = {
  history?: History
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
  resume?():Identity | undefined
  login(prompt?: 'login' | 'create'): Promise<Identity>
  logout(): Promise<void>
  dispose(): void
}

// Demo sessions have neither an API address nor a token provider.
export type DemoIdentity = Pick<Identity,'session' | 'expire'> & {
  history?: never
  useAccountDashboard?: never
  demo:string
  store:ProfileStore
  openSync(update:()=>void):DemoSession
  openSavedSync(update:()=>void):Promise<DemoSession>
}
export type DemoSignIn = Pick<SignIn,'logout' | 'dispose'> & {
  demoNames: readonly string[]
  login(name?: string): Promise<DemoIdentity>
}
export type ProfileIdentity = Identity | DemoIdentity
export type ProfileProvider = SignIn | DemoSignIn

type Client = Pick<IPublicClientApplication, 'loginPopup' | 'acquireTokenSilent' | 'logoutPopup' | 'clearCache' |
  'getActiveAccount' | 'setActiveAccount'>

// MSAL owns the credentials and the explicitly selected account. A dialog
// only owns its requests. Never infer an account from the cache order.
export function signIn(client: Client, apiOrigin: string, scope: string, journalScope?: string,
  tab?: Pick<Storage, 'setItem' | 'removeItem'>): SignIn {
  const scopes = journalScope ? [scope,journalScope] : [scope]
  let active: {account: AccountInfo; controller: AbortController} | undefined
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
      if (journalScope && enabled) tab?.setItem('aobane.study.active','1')
      else tab?.removeItem('aobane.study.active')
    } catch { /* A missing navigation hint must not block sign-out. */ }
  }

  function deselect() {
    preferStudy(false)
    try { if (tab) client.setActiveAccount(null) }
    catch { /* Still abort this session and clear the MSAL cache. */ }
  }

  function connect(account:AccountInfo):Identity {
    const controller = new AbortController()
    active = {account, controller}
    const session = controller.signal
    async function expire() {
      if (active?.controller !== controller) return
      deselect()
      clearing = forget()
      end()
      await clearing
      clearing = undefined
    }
    return {
      apiOrigin, session, expire,
      useAccountDashboard(enabled) { if (!session.aborted) preferStudy(enabled) },
      async token() {
        if (session.aborted) return null
        try {
          const result = await client.acquireTokenSilent({
            account, scopes, cacheLookupPolicy:CacheLookupPolicy.AccessTokenAndRefreshToken
          })
          if (session.aborted) return null
          if (result.account.homeAccountId === account.homeAccountId &&
            result.account.localAccountId === account.localAccountId && result.account.tenantId === account.tenantId &&
            result.accessToken) return result.accessToken
        } catch { /* Require another explicit sign-in. */ }
        await expire()
        return null
      }
    }
  }

  return {
    resume() {
      if (!tab || disposed || active || busy || clearing) return
      const account = client.getActiveAccount()
      if (account?.homeAccountId && account.localAccountId && account.tenantId) return connect(account)
      preferStudy(false)
      return undefined
    },

    async login(prompt = 'login') {
      if (busy || disposed || active) throw Error('Sign-in unavailable')
      busy = true
      try {
        // A retry from the abort handler must not race the old cache clear.
        if (clearing) await clearing
        if (disposed) throw Error('Sign-in ended')
        const {account} = await client.loginPopup({scopes, prompt})
        if (disposed || !account?.homeAccountId || !account.localAccountId || !account.tenantId)
          throw Error('Sign-in ended')
        const identity = connect(account)
        if (tab) client.setActiveAccount(account)
        identity.useAccountDashboard?.(true)
        return identity
      } catch {
        // A cancelled popup may finish after a different profile signed in.
        if (!disposed) {
          deselect()
          end()
          await forget()
        }
        throw Error('Sign-in did not complete')
      } finally { busy = false }
    },

    async logout() {
      if (!active) return
      busy = true
      deselect()
      const current = end()!
      try {
        await client.logoutPopup({account:current.account})
      } finally {
        if (!disposed) await forget()
        busy = false
      }
    },

    dispose() {
      if (disposed) return
      disposed = true
      // Closing a verified profile cancels its work, not the tab's sign-in.
      const current = end()
      if (!tab || (!current && busy)) void forget()
    }
  }
}
