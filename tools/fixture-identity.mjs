import {build} from 'esbuild'

export async function fixtureIdentity(webOrigin,apiOrigin) {
  // Bundle the real origin check, session lifecycle and token handling.
  // Only the popup provider is a fixture. The second account expires on save.
  const {outputFiles:[identity]} = await build({
    entryPoints:['platform/identity/history-browser.ts'],bundle:true,write:false,format:'iife',globalName:'LearningIdentity',
    define:{PROFILE_AUTH:JSON.stringify({webOrigin,apiOrigin,authority:'https://example.ciamlogin.com/33333333-3333-4333-8333-333333333333/',clientId:'studio',apiId:'profile',journalScope:'api://profile/journal.sync'})},
    plugins:[{name:'offline-identity',setup(builder) {
      builder.onResolve({filter:/^@azure\/msal-browser$/},()=>({path:'provider',namespace:'mock'}))
      builder.onLoad({filter:/.*/,namespace:'mock'},()=>({contents:`
        export const BrowserCacheLocation = {MemoryStorage:'memory',SessionStorage:'session',LocalStorage:'local'}
        export const CacheLookupPolicy = {AccessTokenAndRefreshToken:'silent',Default:'default'}
        let logins = window.studyFixture ? Number(sessionStorage.getItem('fixtureLogins'))
          : sessionStorage.getItem('fixtureAccount') ? 1 : 0
        window.testPrompts = []
        export class PublicClientApplication {
          constructor(config) {
            this.calls = 0
            if (!['session','local'].includes(config.cache.cacheLocation)) throw Error('Unknown identity cache')
            this.cache = config.cache.cacheLocation === 'local' ? localStorage : sessionStorage
            if (config.system.popupBridgeTimeout !== 300000) throw Error('Registration timeout')
          }
          async initialize() {}
          getActiveAccount() { return JSON.parse(this.cache.getItem('fixtureAccount')) }
          setActiveAccount(account) {
            if (account) this.cache.setItem('fixtureAccount',JSON.stringify(account))
            else this.cache.removeItem('fixtureAccount')
          }
          async loginPopup({prompt,scopes}) {
            if (scopes.join(' ')!=='api://profile/profile.readwrite api://profile/journal.sync') throw Error('Unexpected scopes')
            window.testPrompts.push(prompt)
            if (prompt === 'create' && window.testPrompts.length === 1) return new Promise(resolve => {
              window.addEventListener('finish-cancelled-registration', () => resolve({
                account:{homeAccountId:'stale',localAccountId:'stale',tenantId:'example'}
              }), {once:true})
            })
            const id = ++logins===2 ? 'second' : 'first'
            if (window.studyFixture) sessionStorage.setItem('fixtureLogins',String(logins))
            this.calls = 0
            return {account:{homeAccountId:id,localAccountId:id,tenantId:'example'}}
          }
          async acquireTokenSilent({account,scopes}) {
            if (scopes.join(' ')!=='api://profile/profile.readwrite api://profile/journal.sync') throw Error('Unexpected renewal scopes')
            if (!navigator.onLine) throw Error('Offline')
            if (window.expireStudySession || (account.homeAccountId==='second' && !window.studyFixture && ++this.calls>1)) throw Error('Expired')
            return {account,accessToken:account.homeAccountId}
          }
          async ssoSilent({scopes}) {
            if (window.providerOffline || !navigator.onLine) throw {errorCode:'no_network_connectivity'}
            if (!window.simulateSSO) throw Error('Interactive sign-in required')
            if (scopes.join(' ')!=='api://profile/profile.readwrite api://profile/journal.sync') throw Error('Unexpected SSO scopes')
            window.silentRenewed = true
            return {account:{homeAccountId:'first',localAccountId:'first',tenantId:'example'},accessToken:'first'}
          }
          async logoutPopup() {}
          async clearCache() { this.setActiveAccount(null) }
        }`}))
    }}]
  })
  return identity.text
}
