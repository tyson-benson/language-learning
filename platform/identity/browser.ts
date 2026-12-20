import {BrowserCacheLocation, PublicClientApplication} from '@azure/msal-browser'
import {signIn, type SignIn} from './session.ts'

// Injected by the opt-in build. Neither URL parameters nor guest data choose
// the issuer or the destination for a learner's access token.
declare const PROFILE_AUTH: {
  webOrigin: string
  apiOrigin: string
  tenant: string
  clientId: string
  apiId: string
}

export async function prepare(): Promise<SignIn> {
  const {webOrigin, apiOrigin, tenant, clientId, apiId} = PROFILE_AUTH
  if (location.origin !== webOrigin || window.top !== window.self) throw Error('Sign-in unavailable')
  const redirectUri = webOrigin + '/profile-redirect.html'
  const client = new PublicClientApplication({
    auth: {clientId, authority:'https://' + tenant + '.ciamlogin.com/', redirectUri, postLogoutRedirectUri:redirectUri},
    cache: {cacheLocation: BrowserCacheLocation.MemoryStorage}
  })
  await client.initialize()
  return signIn(client, apiOrigin, 'api://' + apiId + '/profile.readwrite')
}
