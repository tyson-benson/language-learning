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
  define:{PROFILE_AUTH:JSON.stringify({webOrigin,apiOrigin,authority:'https://example.ciamlogin.com/33333333-3333-4333-8333-333333333333/',clientId:'studio',apiId:'profile'})},
  plugins:[{name:'offline-identity',setup(builder) {
    builder.onResolve({filter:/^@azure\/msal-browser$/},()=>({path:'provider',namespace:'mock'}))
    builder.onLoad({filter:/.*/,namespace:'mock'},()=>({contents:`
      export const BrowserCacheLocation = {MemoryStorage:'memory'}
      export const CacheLookupPolicy = {AccessTokenAndRefreshToken:'silent'}
      let logins = 0
      window.testPrompts = []
      export class PublicClientApplication {
        constructor(config) {
          if (config.system.popupBridgeTimeout !== 300000) throw Error('Registration timeout')
        }
        async initialize() {}
        async loginPopup({prompt}) {
          window.testPrompts.push(prompt)
          if (prompt === 'create' && window.testPrompts.length === 1) return new Promise(resolve => {
            window.addEventListener('finish-cancelled-registration', () => resolve({
              account:{homeAccountId:'stale',localAccountId:'stale',tenantId:'example'}
            }), {once:true})
          })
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

// Course IDs, not a shared language or session ID, own the resume positions.
// Only the staging page sees these extra courses. The guest page uses the unmodified catalogue.
const moreCourses = [
  {id:'ja-harbour',title:'Harbour',language:'ja',languageName:'Japanese',
    resumeSessions:[{id:'B01-E01-S001',title:'Ferry tickets'},{id:'JA-002',title:'Finding the departure gate'}]},
  {id:'zh-lantern',title:'Lantern',language:'zh',languageName:'Chinese',
    resumeSessions:[{id:'B01-E01-S001',title:'The night market'},{id:'ZH-002',title:'Ordering tea'}]}
]
const catalog = await readFile(join(root,'catalog.js'),'utf8')+'\ncatalog.push(...'+JSON.stringify(moreCourses)+')'
const aobane = 'B01-E01-S009'
const positions = {'ja-aobane':aobane,'ja-harbour':'JA-002','zh-lantern':'B01-E01-S001'}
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
  const errors = [], reads = [], writes = []
  const profiles = {first:profile('River'),second:profile('Fern')}
  profiles.second.languages.push({language:'ja',level:'beginner',dailyMinutes:15,readingAid:'kana',speechSpeed:'natural'})
  // This saved ID exists only in Aobane. Harbour cannot use it to produce a lesson link.
  profiles.second.enrolments.push({language:'ja',course:'ja-harbour',resume:aobane})
  let version = 1
  const etag = id=>'"'+id+'-'+version+'"'
  const files = bundledFiles(()=>root,errors)
  context.setDefaultTimeout(10000)
  context.on('weberror',()=>errors.push('Uncaught browser error'))
  await context.route(files.url,async route=>{
    const request = route.request()
    const url = new URL(request.url())
    const method = request.method()
    if (request.url()===apiOrigin+'/api/v1/profile') {
      const headers = {'access-control-allow-origin':webOrigin,'access-control-expose-headers':'ETag',
        'access-control-allow-methods':'GET, PUT','access-control-allow-headers':'authorization, content-type, if-match'}
      if (method==='OPTIONS') return route.fulfill({status:204,headers})
      const id = /^Bearer (first|second)$/.exec(await request.headerValue('authorization'))?.[1]
      if (method==='GET' && id && !request.postData()) {
        reads.push(id)
        return route.fulfill({headers:{...headers,etag:etag(id)},json:{learnerId:id,profile:profiles[id]}})
      }
      if (method==='PUT' && id==='first') {
        const tag = await request.headerValue('if-match')
        const body = request.postDataJSON()
        writes.push({tag,body})
        if (tag!==etag(id)) return route.fulfill({status:412,headers})
        profiles[id] = body
        version++
        return route.fulfill({headers:{...headers,etag:etag(id)},json:{learnerId:id,profile:profiles[id]}})
      }
    }
    if (url.origin!==webOrigin || method!=='GET' || url.pathname.startsWith('/api/')) {
      errors.push('Unexpected request')
      return route.abort()
    }
    if (url.pathname==='/') return route.fulfill({contentType:'text/html',body:staged})
    if (url.pathname==='/catalog.js') return route.fulfill({contentType:'text/javascript',body:catalog})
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
  const course = title=>dialog.locator('.course').filter({has:page.getByText(title,{exact:true})})
  const lesson = title=>dialog.getByRole('combobox',{name:'Saved lesson for '+title,exact:true})
  const language = value=>dialog.getByRole('combobox',{name:'Language',exact:true}).selectOption(value)
  const fit = async ()=>assert.ok(await dialog.evaluate(el=>el.scrollWidth<=el.clientWidth+1),'Narrow profile overflow')
  async function enrol(title,id) {
    await course(title).getByRole('button',{name:/Enrol/}).click()
    await lesson(title).selectOption(positions[id])
  }
  async function verifyResume(title,id) {
    assert.equal(await lesson(title).inputValue(),positions[id])
    const link = course(title).getByRole('link',{name:'Open as guest',exact:true})
    await link.waitFor()
    const href = new URL(await link.getAttribute('href'),webOrigin)
    assert.equal(href.href,webOrigin+'/?course='+id+'&lesson='+positions[id])
    await fit()
  }
  async function guest() {
    await dialog.getByText('This browser only',{exact:true}).waitFor()
    assert.equal(await dialog.getByLabel('Display name').inputValue(),'Guest')
    assert.equal(await preview.count(),0)
    assert.equal(await lesson('Aobane').count(),0)
  }
  async function login(name,action='Sign in') {
    await guest()
    await click(action)
    await preview.waitFor()
    assert.equal(await page.evaluate(()=>window.testPrompts.at(-1)),action==='Sign in' ? 'login' : 'create')
    assert.equal(await dialog.getByLabel('Display name').inputValue(),name)
    assert.equal(await table.count(),0)
  }
  async function show() {
    await click('Preview guest progress')
    await table.waitFor()
    await preview.getByText('Aobane',{exact:true}).waitFor()
    assert.deepEqual(await table.locator('td').allTextContents(),['1','1','12','0'])
    await fit()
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

  await fit()
  await click('Create learner account')
  await click('Cancel and return to guest')
  assert.deepEqual(await page.evaluate(()=>window.testPrompts),['create'])
  await guest()
  assert.deepEqual(reads,[])
  await login('River','Create learner account')
  await page.evaluate(()=>window.dispatchEvent(new Event('finish-cancelled-registration')))
  assert.equal(await dialog.getByRole('alert').count(),0)
  assert.equal(await dialog.getByLabel('Display name').inputValue(),'River')
  await show()
  await click('Hide guest progress')
  await table.waitFor({state:'detached'})
  await show()
  assert.deepEqual(reads,['first'])
  assert.equal(writes.length,0)
  await enrol('Aobane','ja-aobane')
  await enrol('Harbour','ja-harbour')
  await language('zh')
  await enrol('Lantern','zh-lantern')
  assert.equal(await dialog.locator('.course a[href]').count(),0)
  await click('Save profile')
  await dialog.getByText('Profile saved to your test account.').waitFor()
  assert.equal(writes.length,1)
  assert.equal(writes[0].tag,'"first-1"')
  const saved = writes[0].body
  assert.deepEqual(Object.keys(saved).sort(),Object.keys(profile('')).sort())
  assert.equal(saved.displayName,'River')
  assert.deepEqual(Object.fromEntries(saved.enrolments.map(row=>[row.course,row.resume])),positions)
  assert.deepEqual(saved.languages.map(row=>row.language).sort(),['ja','zh'])
  await verifyResume('Lantern','zh-lantern')
  await language('ja')
  await verifyResume('Aobane','ja-aobane')
  await verifyResume('Harbour','ja-harbour')

  // A concurrent save advances the server revision. A stale clear must not be
  // presented as committed, followed as a link or retried against another account.
  version++
  await lesson('Harbour').selectOption('')
  await dialog.getByText('Unsaved changes',{exact:true}).waitFor()
  assert.equal(await dialog.locator('.course a[href]').count(),0)
  await click('Save profile')
  await dialog.getByText(/The profile changed/).waitFor()
  assert.equal(writes.length,2)
  assert.equal(writes[1].tag,'"first-2"')
  assert.deepEqual(Object.fromEntries(writes[1].body.enrolments.map(row=>[row.course,row.resume])),
    {...positions,'ja-harbour':null})
  assert.equal(await dialog.locator('.course a[href]').count(),0)
  await click('Sign out')
  await login('Fern')
  assert.equal(await lesson('Aobane').count(),0)
  assert.equal(await lesson('Harbour').inputValue(),aobane)
  assert.equal(await lesson('Harbour').locator('option:checked').innerText(),'Unavailable in this edition')
  assert.equal(await course('Harbour').locator('a[href*="lesson="]').count(),0)
  await fit()
  await show()
  await dialog.getByLabel('Display name').fill('Unsaved edit')
  // Silent renewal fails before a PUT. Guest settings and saves must stay intact.
  await click('Save profile')
  await dialog.getByText(/Session ended/).waitFor()
  await login('River')
  await verifyResume('Aobane','ja-aobane')
  await verifyResume('Harbour','ja-harbour')
  await language('zh')
  await verifyResume('Lantern','zh-lantern')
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
  assert.equal(writes.length,2)
  assert.deepEqual(errors,[])
  console.log('Independent course positions, conditional saves, profile preview and account isolation passed')
} finally { await browser.close() }
