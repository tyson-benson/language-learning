import {BrowserCacheLocation, PublicClientApplication} from '@azure/msal-browser'
import {signIn, type SignIn} from './session.ts'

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

export async function prepare(): Promise<SignIn> {
  const {webOrigin, apiOrigin, authority, clientId, apiId} = PROFILE_AUTH
  if (location.origin !== webOrigin || window.top !== window.self) throw Error('Sign-in unavailable')
  const redirectUri = webOrigin + '/profile-redirect.html'
  let tab: Storage | undefined
  try { tab = window.sessionStorage } catch { /* Memory-only mode in restricted browsers. */ }
  const client = new PublicClientApplication({
    auth: {clientId, authority, redirectUri, postLogoutRedirectUri:redirectUri},
    // First-time learners must receive a code and choose a password.
    system: {popupBridgeTimeout: 5 * 60_000},
    cache: {cacheLocation: tab ? BrowserCacheLocation.SessionStorage : BrowserCacheLocation.MemoryStorage}
  })
  await client.initialize()
  return signIn(client, apiOrigin, 'api://' + apiId + '/profile.readwrite', PROFILE_AUTH.journalScope, tab)
}
