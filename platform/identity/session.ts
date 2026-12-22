import {CacheLookupPolicy, type AccountInfo, type IPublicClientApplication} from '@azure/msal-browser'
import type {DemoSession} from '../sync/demo.ts'
import type {ProfileStore} from '../profile/store.ts'

export type History = {
  verified(learnerId:string, profile:import('../profile/model.ts').Profile):void
  open(host:HTMLElement, context:import('../learner/panel.ts').Context):Promise<void>
}
export type Identity = {
  history?: History
  demo?: never
  apiOrigin: string
  session: AbortSignal
  token(): Promise<string | null>
  expire(): Promise<void>
}
export type SignIn = {
  demoNames?: never
  login(prompt?: 'login' | 'create'): Promise<Identity>
  logout(): Promise<void>
  dispose(): void
}

// Demo sessions have neither an API address nor a token provider.
export type DemoIdentity = Pick<Identity,'session' | 'expire'> & {
  history?: never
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

type Client = Pick<IPublicClientApplication, 'loginPopup' | 'acquireTokenSilent' | 'logoutPopup' | 'clearCache'>

// One dialog owns one memory-only client. Pin every silent request to the
// account selected in its popup. Never choose the first account in a cache.
export function signIn(client: Client, apiOrigin: string, scope: string, journalScope?: string): SignIn {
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

  return {
    async login(prompt = 'login') {
      if (busy || disposed || active) throw Error('Sign-in unavailable')
      busy = true
      try {
        // A retry from the abort handler must not race the old cache clear.
        if (clearing) await clearing
        if (disposed) throw Error('Sign-in ended')
        const {account} = await client.loginPopup({scopes, prompt})
        if (disposed || !account?.homeAccountId) throw Error('Sign-in ended')
        const controller = new AbortController()
        active = {account, controller}
        const session = controller.signal
        async function expire() {
          if (active?.controller !== controller) return
          clearing = forget()
          end()
          await clearing
          clearing = undefined
        }
        return {
          apiOrigin, session, expire,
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
      } catch {
        await forget()
        throw Error('Sign-in did not complete')
      } finally { busy = false }
    },

    async logout() {
      const current = end()
      if (!current) return
      busy = true
      try {
        await client.logoutPopup({account:current.account})
      } finally {
        await forget()
        busy = false
      }
    },

    dispose() {
      disposed = true
      end()
      void forget()
    }
  }
}
