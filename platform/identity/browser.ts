import {BrowserCacheLocation, PublicClientApplication} from '@azure/msal-browser'
import {signIn, privateDevice, type SignIn} from './session.ts'

// Injected by the opt-in build. Neither URL parameters nor guest data choose
// the issuer or the destination for a learner's access token.
declare const PROFILE_AUTH: {
  webOrigin: string
  apiOrigin: string
  authority: string
  clientId: string
  apiId: string
  journalScope?: string
}

// One cache per storage mode. Initialise before the click so mobile browsers
// can open the Microsoft popup within the original user gesture.
let shared:Promise<PublicClientApplication> | undefined
let personal:Promise<PublicClientApplication> | undefined

export async function prepare(): Promise<SignIn> {
  const {webOrigin, apiOrigin, authority, clientId, apiId} = PROFILE_AUTH
  if (location.origin !== webOrigin || window.top !== window.self) throw Error('Sign-in unavailable')
  const redirectUri = webOrigin + '/profile-redirect.html'
  let tab: Storage | undefined
  try { tab = window.sessionStorage } catch { /* Memory-only mode in restricted browsers. */ }
  const create = async (cacheLocation:BrowserCacheLocation) => {
    const client = new PublicClientApplication({
      auth: {clientId, authority, redirectUri, postLogoutRedirectUri:redirectUri},
      // First-time learners must receive a code and choose a password.
      system: {popupBridgeTimeout: 5 * 60_000},
      cache: {cacheLocation}
    })
    await client.initialize()
    return client
  }
  const client = await (shared ??= create(tab ? BrowserCacheLocation.SessionStorage : BrowserCacheLocation.MemoryStorage))
  let device
  if (PROFILE_AUTH.journalScope && tab) {
    try {
      const storage = window.localStorage
      const local = await (personal ??= create(BrowserCacheLocation.LocalStorage))
      device = await privateDevice(local, storage, window, clientId)
    } catch { /* A restricted browser can still use a tab session. */ }
  }
  return signIn(client, apiOrigin, 'api://' + apiId + '/profile.readwrite', PROFILE_AUTH.journalScope, tab, device)
}
