// Run against the bundled guest build. Serve a staging-only identity entry
// in this context. All HTTP, including the profile API, stays in Playwright.
import assert from 'node:assert/strict'
import {readFile,realpath} from 'node:fs/promises'
import {join} from 'node:path'
import {isDeepStrictEqual} from 'node:util'
import {build} from 'esbuild'
import {chromium} from 'playwright'
import {bundledFiles,origin} from './serve-bundled.mjs'

const webOrigin = 'https://studio.example.test'
const apiOrigin = 'https://api.example.test'
const root = await realpath('dist/site')
const html = await readFile(join(root,'index.html'),'utf8')
assert.ok(!html.includes('data-identity='),'Use the public guest build')
const staged = html.replace('id="learning-shell"','id="learning-shell" data-identity="identity-test.js"')
assert.ok(html!==staged)

// Bundle the real origin check, session lifecycle and token handling.
// Only the popup provider is a fixture. The second account expires on save.
const {outputFiles:[identity]} = await build({
  entryPoints:['platform/identity/browser.ts'],bundle:true,write:false,format:'iife',globalName:'LearningIdentity',
  define:{PROFILE_AUTH:JSON.stringify({webOrigin,apiOrigin,tenant:'example',clientId:'studio',apiId:'profile'})},
  plugins:[{name:'offline-identity',setup(builder) {
    builder.onResolve({filter:/^@azure\/msal-browser$/},()=>({path:'provider',namespace:'mock'}))
    builder.onLoad({filter:/.*/,namespace:'mock'},()=>({contents:`
      export const BrowserCacheLocation = {MemoryStorage:'memory'}
      export const CacheLookupPolicy = {AccessTokenAndRefreshToken:'silent'}
      let logins = 0
      export class PublicClientApplication {
        async initialize() {}
        async loginPopup() {
          const id = ++logins===2 ? 'second' : 'first'
          this.calls = 0
          return {account:{homeAccountId:id,localAccountId:id,tenantId:'example'}}
        }
        async acquireTokenSilent({account}) {
          if (account.homeAccountId==='second' && ++this.calls>1) throw Error('Expired')
          return {account,accessToken:account.homeAccountId}
        }
        async logoutPopup() {}
        async clearCache() {}
      }`}))
  }}]
})

const progressKey = 'language-learning.ja-aobane.v1'
const legacy = {current:0,sessions:[{done:true}],cards:{'0-0':{stage:3,at:12345678}},history:12}
const profile = displayName=>({version:1,displayName,timeZone:'UTC',dailyMinutes:15,languages:[],enrolments:[]})
const browser = await chromium.launch({executablePath:process.env.CHROMIUM_PATH})
try {
  const context = await browser.newContext({
    viewport:{width:320,height:540},serviceWorkers:'block',reducedMotion:'reduce',
    storageState:{cookies:[],origins:[{origin:webOrigin,localStorage:[
      {name:'aobane.story.v1',value:JSON.stringify(legacy)},
      {name:'language-learning.guest.profile.v1',value:JSON.stringify(profile('Guest'))}
    ]}]}
  })
  const errors = [], reads = []
  const files = bundledFiles(()=>root,errors)
  context.setDefaultTimeout(10000)
  context.on('weberror',()=>errors.push('Uncaught browser error'))
  await context.route(files.url,async route=>{
    const request = route.request()
    const url = new URL(request.url())
    const method = request.method()
    if (request.url()===apiOrigin+'/api/v1/profile') {
      const headers = {'access-control-allow-origin':webOrigin,'access-control-expose-headers':'ETag',
        'access-control-allow-methods':'GET','access-control-allow-headers':'authorization'}
      if (method==='OPTIONS') return route.fulfill({status:204,headers})
      const id = /^Bearer (first|second)$/.exec(await request.headerValue('authorization'))?.[1]
      if (method==='GET' && id && !request.postData()) {
        reads.push(id)
        return route.fulfill({headers:{...headers,etag:'"revision"'},
          json:{learnerId:id,profile:profile(id==='first'?'River':'Fern')}})
      }
    }
    if (url.origin!==webOrigin || method!=='GET' || url.pathname.startsWith('/api/')) {
      errors.push('Unexpected request')
      return route.abort()
    }
    if (url.pathname==='/') return route.fulfill({contentType:'text/html',body:staged})
    if (url.pathname==='/identity-test.js') return route.fulfill({contentType:'text/javascript',body:identity.text})
    // Reuse the bundled file server's path and range checks under a synthetic HTTPS origin.
    return files.handle({
      request:()=>({url:()=>origin+url.pathname,headers:()=>request.headers()}),
      fulfill:options=>route.fulfill(options),abort:()=>route.abort()
    })
  })
  const page = await context.newPage()
  const dialog = page.getByRole('dialog',{name:'Learner profile'})
  const click = name=>page.getByRole('button',{name,exact:true}).click()
  const preview = dialog.locator('[data-guest-preview]')
  const table = preview.getByRole('table',{name:'Guest progress on this device'})
  async function guest() {
    await dialog.getByText('This browser only',{exact:true}).waitFor()
    assert.equal(await dialog.getByLabel('Display name').inputValue(),'Guest')
    assert.equal(await preview.count(),0)
  }
  async function login(name) {
    await guest()
    await click('Sign in to a test profile')
    await preview.waitFor()
    assert.equal(await dialog.getByLabel('Display name').inputValue(),name)
    assert.equal(await table.count(),0)
  }
  async function show() {
    await click('Preview guest progress')
    await table.waitFor()
    await preview.getByText('Aobane',{exact:true}).waitFor()
    assert.deepEqual(await table.locator('td').allTextContents(),['1','1','12','0'])
    assert.ok(await dialog.evaluate(el=>el.scrollWidth<=el.clientWidth+1),'Narrow profile overflow')
  }
  async function storage() {
    await page.evaluate(()=>progressStore.flush())
    return context.storageState({indexedDB:true})
  }
  await page.goto(webOrigin+'/')
  await click('Learner profile')
  await guest()
  const original = await storage()
  assert.ok(original.origins[0].indexedDB.some(db=>db.name===progressKey+'.guest'))
  assert.deepEqual(reads,[])

  await login('River')
  await show()
  await click('Hide guest progress')
  await table.waitFor({state:'detached'})
  await show()
  assert.deepEqual(reads,['first'])
  await click('Sign out')
  await login('Fern')
  await show()
  // Silent renewal fails before a PUT. Guest settings and saves must stay intact.
  await click('Save profile')
  await dialog.getByText(/Session ended/).waitFor()
  await login('River')
  await show()
  await click('Close')
  await dialog.waitFor({state:'detached'})
  await click('Learner profile')
  await guest()
  assert.deepEqual(reads,['first','second','first'])
  assert.ok(isDeepStrictEqual(await storage(),original),'Profile access changed browser storage')

  // A split local/IndexedDB history must not expose either copy as authoritative.
  await click('Close')
  await dialog.waitFor({state:'detached'})
  await page.evaluate(key=>{
    localStorage.setItem(key,JSON.stringify({...JSON.parse(localStorage.getItem(key)),history:23}))
  },progressKey)
  await page.reload()
  await click('Learner profile')
  await login('River')
  const conflict = await storage()
  await click('Preview guest progress')
  await preview.getByRole('alert').filter({hasText:/Restore progress/}).waitFor()
  assert.equal(await table.count(),0)
  assert.ok(isDeepStrictEqual(await storage(),conflict),'Preview resolved a conflict')
  assert.deepEqual(reads,['first','second','first','first'])
  assert.deepEqual(errors,[])
  console.log('Account preview, sign-out, expiry, close, conflicting saves and guest isolation passed')
} finally { await browser.close() }
