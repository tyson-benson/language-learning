import test from 'node:test'
import assert from 'node:assert/strict'
import {mkdtemp, readdir, readFile, rm} from 'node:fs/promises'
import {join} from 'node:path'
import {tmpdir} from 'node:os'
import {runInNewContext} from 'node:vm'
import {AuthorityFactory, Logger, StubPerformanceClient} from '@azure/msal-common/browser'
import {CacheLookupPolicy} from '@azure/msal-browser'
import {buildIdentity} from '../tools/build-identity.mjs'
import {signIn,privateDevice} from '../platform/identity/session.ts'
import {accountProfiles, SessionError} from '../platform/profile/store.ts'

const environment = {
  LEARNER_WEB_ORIGIN:'https://staging.example.com',
  LEARNER_API_ORIGIN:'https://profile.example.com',
  LEARNER_TENANT:'example',
  LEARNER_TENANT_ID:'33333333-3333-4333-8333-333333333333',
  LEARNER_CLIENT_ID:'11111111-1111-1111-1111-111111111111',
  LEARNER_API_ID:'22222222-2222-2222-2222-222222222222'
}
const scope = 'api://' + environment.LEARNER_API_ID + '/profile.readwrite'
const account = {homeAccountId:'first', localAccountId:'one', tenantId:'tenant'}
const create = overrides => signIn({
  async loginPopup() { return {account} },
  async acquireTokenSilent() { return {account,accessToken:'first-session'} },
  async logoutPopup() {},
  async clearCache() {},
  ...overrides
}, environment.LEARNER_API_ORIGIN, scope)

test('ordinary builds omit sign-in and incomplete or unsafe public settings stop staging builds', async t => {
  const out = await mkdtemp(join(tmpdir(), 'learner-identity-'))
  t.after(() => rm(out, {recursive:true,force:true}))
  assert.deepEqual(await buildIdentity({}, out), {})
  for (const override of [
    {LEARNER_TENANT_ID:undefined}, {LEARNER_TENANT_ID:environment.LEARNER_API_ID},
    {LEARNER_TENANT_ID:'common'}, {LEARNER_TENANT_ID:environment.LEARNER_TENANT_ID + '/other'},
    {LEARNER_CLIENT_ID:undefined}, {LEARNER_CLIENT_ID:environment.LEARNER_API_ID},
    {LEARNER_API_ORIGIN:'http://example.com'}, {LEARNER_API_ORIGIN:'https://example.com/?secret=1'},
    {LEARNER_WEB_ORIGIN:'https://user@example.com'}, {LEARNER_TENANT:'example.com/'}
  ]) await assert.rejects(buildIdentity({...environment,...override}, out), /Invalid staging/)
  assert.deepEqual(await readdir(out), [])
  const {identity} = await buildIdentity({...environment,OTHER:'never-in-bundle'}, out)
  const script = await readFile(join(out,identity), 'utf8')
  assert.match(identity, /^identity-[a-f0-9]{16}\.js$/)
  assert.ok(!script.includes('never-in-bundle'))
  assert.doesNotMatch(script, /journal\.sync|X-Learner-Device-Ticket|\/api\/v1\/sync\//)
  await assert.rejects(buildIdentity({LEARNER_JOURNAL:'1'},out), /explicit staging/)
  await assert.rejects(buildIdentity({LEARNER_JOURNAL:'1',LEARNER_DEMO:'1'},out), /explicit staging/)
  await assert.rejects(buildIdentity({...environment,LEARNER_JOURNAL:'true'},out), /explicit staging/)
  const enabled = await buildIdentity({...environment,LEARNER_JOURNAL:'1'},out)
  const history = await readFile(join(out,enabled.identity),'utf8')
  assert.ok(history.includes('api://' + environment.LEARNER_API_ID + '/journal.sync'))
  assert.ok(history.includes('X-Learner-Device-Ticket') && history.includes('/api/v1/sync/'))
  assert.doesNotMatch(history,/127\.0\.0\.1|Try saved device sync/)
  const bridge = await readFile(join(out,'profile-redirect.html'), 'utf8')
  assert.match(bridge, /src="profile-redirect-[a-f0-9]{16}\.js"/)
  assert.equal(bridge.match(/<script/g).length, 1)
  const context = {location:{origin:'https://elsewhere.example.com'}}
  runInNewContext(script, context)
  await assert.rejects(context.LearningIdentity.prepare(), /Sign-in unavailable/)
})

test('the bundled External ID authority accepts only the expected GUID-based CIAM issuer', async t => {
  const out = await mkdtemp(join(tmpdir(), 'identity-discovery-'))
  t.after(() => rm(out, {recursive:true,force:true}))
  const {identity} = await buildIdentity(environment, out)
  const script = await readFile(join(out,identity), 'utf8')
  const id = environment.LEARNER_TENANT_ID
  const authority = 'https://example.ciamlogin.com/' + id + '/'
  assert.ok(script.includes(authority))
  const authorize = authority + 'oauth2/v2.0/authorize'

  // Use MSAL's actual discovery and validation with an offline metadata response.
  async function discover(issuerId) {
    const network = {async sendGetRequestAsync(url) {
      assert.equal(url, authority + 'v2.0/.well-known/openid-configuration')
      return {status:200, headers:{}, body:{
        issuer:'https://' + issuerId + '.ciamlogin.com/' + issuerId + '/v2.0',
        authorization_endpoint:authorize, token_endpoint:authority + 'oauth2/v2.0/token',
        end_session_endpoint:authority + 'oauth2/v2.0/logout', jwks_uri:authority + 'discovery/v2.0/keys'
      }}
    }}
    const cache = {getAuthorityMetadataByAlias:()=>null, generateAuthorityMetadataCacheKey:()=>'test', setAuthorityMetadata(){}}
    const options = {knownAuthorities:[],protocolMode:'AAD',cloudDiscoveryMetadata:'',authorityMetadata:''}
    return AuthorityFactory.createDiscoveredInstance(authority,network,cache,options,
      new Logger({},'test','1.0'),'test',new StubPerformanceClient())
  }
  assert.equal((await discover(id)).authorizationEndpoint, authorize)
  await assert.rejects(discover('44444444-4444-4444-8444-444444444444'), {errorCode:'endpoints_resolution_error'})
})

test('registration requests the create prompt and only the profile scope', async () => {
  const prompts = []
  const client = create({async loginPopup(request) {
    prompts.push(request)
    if (prompts.length === 1) throw Error('Closed')
    return {account}
  }})
  await assert.rejects(client.login('create'), /Sign-in did not complete/)
  const signedIn = await client.login()
  assert.deepEqual(prompts,[{scopes:[scope],prompt:'create'},{scopes:[scope],prompt:'login'}])
  assert.equal(await signedIn.token(),'first-session')
  client.dispose()
})

test('login requests the API scope and refresh is bound to the selected account', async () => {
  let prompt, refresh, signedOut
  const signin = create({
    async loginPopup(request) { prompt = request; return {account} },
    async acquireTokenSilent(request) { refresh = request; return {account,accessToken:'access'} },
    async logoutPopup({account}) { signedOut = account }
  })
  const identity = await signin.login()
  assert.deepEqual(prompt, {scopes:[scope],prompt:'login'})
  assert.equal(identity.apiOrigin,environment.LEARNER_API_ORIGIN)
  assert.equal(await identity.token(),'access')
  assert.deepEqual(refresh, {account,scopes:[scope],cacheLookupPolicy:CacheLookupPolicy.AccessTokenAndRefreshToken})
  await assert.rejects(signin.login())
  await signin.logout()
  assert.equal(signedOut,account)
  assert.equal(identity.session.aborted,true)
  assert.equal(await identity.token(),null)
})

test('expiry and mismatched accounts require a fresh interactive sign-in', async () => {
  for (const attempt of [
    async () => { throw Error('expired') },
    async () => ({account:{...account,localAccountId:'another'},accessToken:'other'})
  ]) {
    const signin = create({acquireTokenSilent:attempt})
    const first = await signin.login()
    assert.equal(await first.token(), null)
    assert.equal(first.session.aborted,true)
    const next = await signin.login()
    assert.equal(next.session.aborted,false)
    signin.dispose()
    assert.equal(next.session.aborted,true)
  }
})

test('profile API rejection ends only the rejected sign-in and permits a fresh login', async () => {
  for (const failure of [401,403,'changed learner']) {
    let cleared = 0
    const signin = create({async clearCache() { cleared++ }})
    const first = await signin.login()
    const store = accountProfiles(first, async (_, {method}) => {
      if (method === 'GET') return Response.json({learnerId:'first',profile:null},{headers:{ETag:'"1"'}})
      if (typeof failure === 'number') return new Response(null,{status:failure})
      return Response.json({learnerId:'another',profile:null},{headers:{ETag:'"2"'}})
    })
    const profile = await store.load()
    await assert.rejects(store.save(profile), SessionError)
    assert.equal(first.session.aborted,true)
    assert.equal(await first.token(),null)
    assert.equal(cleared,1)
    const next = await signin.login()
    await assert.rejects(store.load(), SessionError)
    assert.equal(next.session.aborted,false)
    assert.equal(cleared,1)
    signin.dispose()
  }
})

test('an immediate sign-in retry waits for the rejected session’s cache to clear', async () => {
  const clearing = Promise.withResolvers()
  let popups = 0, retry
  const signin = create({
    async loginPopup() { popups++; return {account} },
    clearCache:() => clearing.promise
  })
  const first = await signin.login()
  first.session.addEventListener('abort',() => { retry = signin.login() })
  const ending = first.expire()
  assert.equal(first.session.aborted,true)
  assert.equal(popups,1)
  clearing.resolve()
  await ending
  const next = await retry
  assert.equal(popups,2)
  await first.expire()
  assert.equal(next.session.aborted,false)
  signin.dispose()
})

test('a late profile denial cannot expire a subsequent sign-in', async () => {
  const pending = Promise.withResolvers(), started = Promise.withResolvers()
  const signin = create()
  const first = await signin.login()
  const loading = accountProfiles(first, async () => {
    started.resolve()
    return pending.promise
  }).load()
  await started.promise
  await signin.logout()
  const next = await signin.login()
  pending.resolve(new Response(null,{status:401}))
  await assert.rejects(loading, SessionError)
  assert.equal(next.session.aborted,false)
  assert.equal(await next.token(),'first-session')
  signin.dispose()
})

test('logout invalidates a pending token before the popup succeeds or fails', async () => {
  const delayed = Promise.withResolvers()
  const signin = create({
    acquireTokenSilent:() => delayed.promise,
    async logoutPopup() { throw Error('popup blocked') }
  })
  const identity = await signin.login()
  const token = identity.token()
  const logout = signin.logout()
  assert.equal(identity.session.aborted,true)
  await assert.rejects(logout)
  const next = await signin.login()
  delayed.resolve({account,accessToken:'stale'})
  assert.equal(await token,null)
  assert.equal(next.session.aborted,false)
  signin.dispose()
})

test('a late login cannot reopen a closed profile', async () => {
  const delayed = Promise.withResolvers()
  const signin = create({loginPopup:() => delayed.promise})
  const pending = signin.login()
  await assert.rejects(signin.login())
  signin.dispose()
  delayed.resolve({account})
  await assert.rejects(pending)
  await assert.rejects(signin.login())
})

function tabClient(journalScope, overrides) {
  const hints = new Map(), prompts = []
  const tab = {setItem:(key,value)=>hints.set(key,value),removeItem:key=>hints.delete(key)}
  let selected = null
  const open = () => signIn({
    async loginPopup(request) { prompts.push(request); return {account} },
    async acquireTokenSilent(request) { return {account:request.account,accessToken:'active-token'} },
    getActiveAccount() { return selected },
    setActiveAccount(value) { selected = value },
    async logoutPopup() {},
    async clearCache() { selected = null },
    ...overrides
  }, environment.LEARNER_API_ORIGIN,scope,journalScope,tab)
  return {open,hints,prompts}
}

test('reopening or reloading the tab restores only the selected account and keeps guest mode separate', async () => {
  for (const journal of [undefined, 'api://profile/journal.sync']) {
    const {open,hints,prompts} = tabClient(journal)
    const first = open()
    hints.set('aobane.study.active','1')
    assert.equal(first.resume(),undefined,'A dashboard hint alone cannot sign in')
    assert.equal(hints.size,0)
    const identity = await first.login()
    const dashboard = journal ? [['aobane.study.active','1']] : []
    assert.deepEqual([...hints],dashboard)
    first.dispose()
    assert.equal(identity.session.aborted,true)
    assert.equal(await identity.token(),null)
    const reopened = open()
    const current = reopened.resume()
    assert.equal(await current.token(),'active-token')
    assert.equal(reopened.resume(),undefined)
    assert.deepEqual(prompts,[{scopes:journal ? [scope,journal] : [scope],prompt:'login'}])
    current.useAccountDashboard(false)
    assert.equal(hints.size,0)
    reopened.dispose()
    const reloaded = open()
    const restored = reloaded.resume()
    assert.equal(await restored.token(),'active-token')
    restored.useAccountDashboard(true)
    assert.deepEqual([...hints],dashboard)
    await reloaded.logout()
    assert.equal(hints.size,0)
    assert.equal(restored.session.aborted,true)
    assert.equal(open().resume(),undefined)
  }
})

test('a restored account cannot survive token mismatch, API rejection or a failed sign-out popup', async () => {
  for (const reason of ['mismatch','reject','logout']) {
    const {open,hints} = tabClient('journal',{
      async acquireTokenSilent() {
        return {account:reason==='mismatch' ? {...account,tenantId:'another'} : account,accessToken:'token'}
      },
      async logoutPopup() { throw Error('popup blocked') }
    })
    const first = open()
    await first.login()
    first.dispose()
    const resumed = open()
    const identity = resumed.resume()
    if (reason==='logout') await assert.rejects(resumed.logout(),/popup blocked/)
    else {
      let reads = 0
      const store = accountProfiles(identity, async () => {
        reads++
        return new Response(null,{status:401})
      })
      await assert.rejects(store.load(),SessionError)
      assert.equal(reads,reason==='reject' ? 1 : 0)
    }
    assert.equal(identity.session.aborted,true)
    assert.equal(hints.size,0)
    assert.equal(open().resume(),undefined)
  }
})

test('a cancelled popup cannot replace or clear a later sign-in in the same tab', async () => {
  const late = Promise.withResolvers()
  let attempts = 0
  const {open} = tabClient('journal',{async loginPopup() {
    return ++attempts===1 ? late.promise : {account}
  }})
  const cancelled = open()
  const signingIn = cancelled.login()
  cancelled.dispose()
  const next = open()
  await next.login()
  late.resolve({account:{...account,localAccountId:'other'}})
  await assert.rejects(signingIn)
  next.dispose()
  assert.equal(await open().resume().token(),'active-token')
})

function devices() {
  const values = new Map()
  const storage = map => ({
    getItem:key=>map.get(key) ?? null,
    setItem:(key,value)=>map.set(key,value),
    removeItem:key=>map.delete(key)
  })
  const events = new EventTarget(), calls = []
  function cache(name) {
    let selected = null
    return {
      getActiveAccount:()=>selected,
      setActiveAccount(value) { selected=value },
      async loginPopup() { calls.push([name,'login']); return {account} },
      async acquireTokenSilent({account,cacheLookupPolicy}) {
        calls.push([name,'renew',cacheLookupPolicy])
        return {account,accessToken:'provider-token'}
      },
      async ssoSilent() {
        calls.push([name,'sso'])
        return {account,accessToken:'provider-token'}
      },
      async logoutPopup() { calls.push([name,'logout']) },
      async clearCache() { selected=null }
    }
  }
  const local = cache('local')
  async function open(t,shared=cache('tab'),journal='journal') {
    const device = await privateDevice(local,storage(values),events,'app')
    const provider = signIn(shared,environment.LEARNER_API_ORIGIN,scope,journal,storage(new Map()),device)
    t.after(()=>provider.dispose())
    return provider
  }
  return {open,values,events,calls,local,cache}
}

test('only journal opt-in remembers a selection, never the token, username or account ID', async t => {
  const {open,values,calls,local} = devices()
  const profile = await open(t,undefined,null)
  assert.equal(profile.canRemember,false)
  await assert.rejects(profile.login('login',true))
  const normal = await open(t)
  assert.equal(normal.canRemember,true)
  const tab = await normal.login()
  assert.equal(tab.remembered,undefined)
  assert.equal(local.getActiveAccount(),null)
  assert.equal(values.size,0)
  assert.equal((await open(t)).resume(),undefined)
  await normal.logout()
  const device = await normal.login('login',true)
  const key = device.remembered
  assert.ok(key)
  assert.equal(await device.token(),'provider-token')
  normal.dispose()
  assert.equal(values.get('aobane.study.active'),'1')
  assert.doesNotMatch(JSON.stringify([...values]),/first|provider-token|homeAccountId|accessToken|refreshToken|@/)
  const restart = await open(t)
  const restored = restart.resume()
  assert.equal(restored.remembered,key)
  assert.equal(await restored.token(),'provider-token')
  assert.deepEqual(calls,[['tab','login'],['tab','logout'],['local','login'],
    ['local','renew',CacheLookupPolicy.Default],['local','renew',CacheLookupPolicy.Default]])
  restored.useAccountDashboard(false)
  assert.equal(values.has('aobane.study.active'),false)
  assert.ok((await open(t)).resume())
  await restart.logout()
  assert.equal(values.size,0)
  assert.equal((await open(t)).resume(),undefined)
})

test('when the MSAL cache ends with the browser silent SSO must match the original selection exactly', async t => {
  for (const mismatch of [null,{localAccountId:'new-local'},{homeAccountId:'new-home'},{tenantId:'other'}]) {
    const {open,local,values} = devices()
    const first = await open(t)
    const identity = await first.login('login',true)
    first.dispose()
    local.setActiveAccount(null)
    local.ssoSilent = async ({scopes})=>{
      assert.deepEqual(scopes,[scope,'journal'])
      return {account:{...account,...mismatch},accessToken:'silent-token'}
    }
    const resumed = (await open(t)).resume()
    assert.equal(resumed.remembered,identity.remembered)
    assert.equal(await resumed.token(),mismatch ? null : 'silent-token')
    assert.equal(resumed.session.aborted,!!mismatch)
    assert.deepEqual(local.getActiveAccount(),mismatch ? null : account)
    if (mismatch) assert.equal(values.size,0)
  }
})

test('a remembered account cannot silently change when a tab or its provider selects another learner', async t => {
  const {open,values,local,cache} = devices()
  const first = await open(t)
  await first.login('login',true)
  first.dispose()
  const other = {...account,homeAccountId:'second'}
  const tab = cache('tab')
  tab.setActiveAccount(other)
  const selected = (await open(t,tab)).resume()
  assert.equal(selected.remembered,undefined)
  assert.equal(await selected.token(),'provider-token')
  local.setActiveAccount(other)
  assert.equal((await open(t)).resume(),undefined)
  assert.equal(values.size,0)
  assert.equal(selected.session.aborted,false)
})

test('device expiry clears the offline profile and requires explicit sign-in even if MSAL kept its account', async t => {
  const {open,values,local} = devices()
  const first = await open(t)
  const identity = await first.login('login',true)
  values.set('aobane.study.offline.v1',JSON.stringify({remembered:identity.remembered}))
  first.dispose()
  const expired = Date.now()+31*86_400_000
  t.mock.method(Date,'now',()=>expired)
  assert.equal((await open(t)).resume(),undefined)
  assert.equal(local.getActiveAccount(),null)
  assert.equal(values.size,0)
})

test('another tab signing out cancels an in-flight renewal without discarding a later account', async t => {
  const {open,values,events,local} = devices()
  const first = await open(t)
  const identity = await first.login('login',true)
  values.set('aobane.study.offline.v1',JSON.stringify({remembered:identity.remembered}))
  const next = await open(t)
  assert.equal(next.resume().remembered,identity.remembered)
  const pending = Promise.withResolvers()
  local.acquireTokenSilent = () => pending.promise
  const result = identity.token()
  await next.logout()
  assert.equal(values.size,0)
  const renewed = await next.login('login',true)
  assert.notEqual(renewed.remembered,identity.remembered)
  events.dispatchEvent(new Event('storage'))
  assert.equal(identity.session.aborted,true)
  pending.resolve({account,accessToken:'stale'})
  assert.equal(await result,null)
  assert.equal(renewed.session.aborted,false)
  assert.equal((await open(t)).resume().remembered,renewed.remembered)
})

test('temporary network errors retain device choice but interaction required ends it', async t => {
  const {open,local,values} = devices()
  const first = await open(t)
  const identity = await first.login('login',true)
  local.acquireTokenSilent = async () => { throw {errorCode:'post_request_failed'} }
  await assert.rejects(identity.token(),/Offline/)
  assert.equal(identity.session.aborted,false)
  local.acquireTokenSilent = async () => { throw {errorCode:'interaction_required'} }
  assert.equal(await identity.token(),null)
  assert.equal(identity.session.aborted,true)
  assert.equal(values.size,0)
})

test('offline sign-out needs no network and removes only matching local access', async t => {
  const {open,values,calls} = devices()
  const provider = await open(t)
  const identity = await provider.login('login',true)
  Object.defineProperty(navigator,'onLine',{value:false,configurable:true})
  t.after(()=>{delete navigator.onLine})
  const other = JSON.stringify({remembered:'other'})
  values.set('aobane.study.offline.v1',other)
  await assert.rejects(identity.token(),/Offline/)
  await provider.logout()
  assert.equal(identity.session.aborted,true)
  assert.deepEqual(calls,[['local','login']])
  assert.deepEqual([...values],[['aobane.study.offline.v1',other]])
  assert.equal((await open(t)).resume(),undefined)
})

test('a resumed expired provider session can be recovered explicitly without silently retaining a device choice', async t => {
  const {open,local,values} = devices()
  const first = await open(t)
  const identity = await first.login('login',true)
  values.set('aobane.study.offline.v1',JSON.stringify({remembered:identity.remembered}))
  first.dispose()
  local.setActiveAccount(null)
  local.ssoSilent = async () => { throw {errorCode:'interaction_required'} }
  const next = await open(t)
  const resumed = next.resume()
  assert.equal(await resumed.token(),null)
  assert.equal(resumed.session.aborted,true)
  assert.equal(values.size,0)
  const tab = await next.login()
  assert.equal(tab.remembered,undefined)
  assert.equal(await tab.token(),'provider-token')
  assert.equal(values.size,0)
})

test('an expired suspended page stops even offline, and a changed provider selection cannot authorise another upload', async t => {
  const {open,local,values,events} = devices()
  const first = await open(t)
  const identity = await first.login('login',true)
  local.setActiveAccount({...account,tenantId:'other'})
  assert.equal(await identity.token(),null)
  assert.equal(identity.session.aborted,true)
  const next = await first.login('login',true)
  const expired = Date.now()+31*86_400_000
  t.mock.method(Date,'now',()=>expired)
  events.dispatchEvent(new Event('pageshow'))
  assert.equal(next.session.aborted,true)
  assert.equal(values.size,0)
})

test('a late private popup cannot remember an account after the learner cancelled or replaced it', async t => {
  const {open,local,values} = devices()
  const late = Promise.withResolvers()
  const original = local.loginPopup
  local.loginPopup = ()=>late.promise
  const cancelled = await open(t)
  const popup = cancelled.login('login',true)
  cancelled.dispose()
  local.loginPopup = original
  const next = await open(t)
  const identity = await next.login('login',true)
  const before = [...values]
  late.resolve({account:{...account,homeAccountId:'other'}})
  await assert.rejects(popup)
  assert.deepEqual([...values],before)
  assert.equal(identity.session.aborted,false)
  assert.equal(await identity.token(),'provider-token')
})
