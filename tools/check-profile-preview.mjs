// Run against the bundled guest build. Serve a staging-only identity entry
// in this context. All HTTP, including the profile API, stays in Playwright.
import assert from 'node:assert/strict'
import {readFile,realpath} from 'node:fs/promises'
import {join} from 'node:path'
import {isDeepStrictEqual} from 'node:util'
import {build} from 'esbuild'
import {chromium,webkit} from 'playwright'
import {checkAccountStudy} from './check-account-study.mjs'
import {bundledFiles,origin} from './serve-bundled.mjs'

const webOrigin = 'https://studio.example.test'
const apiOrigin = 'https://api.example.test'
const root = await realpath('dist/site')
const html = await readFile(join(root,'index.html'),'utf8')
assert.ok(!html.includes('data-identity='),'Use the public guest build')
const staged = html.replace('id="learning-shell"','id="learning-shell" data-account-page="account-study.html" data-identity="identity-test.js"')
assert.ok(html!==staged)

// Bundle the real origin check, session lifecycle and token handling.
// Only the popup provider is a fixture. The second account expires on save.
const {outputFiles:[identity]} = await build({
  entryPoints:['platform/identity/history-browser.ts'],bundle:true,write:false,format:'iife',globalName:'LearningIdentity',
  define:{PROFILE_AUTH:JSON.stringify({webOrigin,apiOrigin,authority:'https://example.ciamlogin.com/33333333-3333-4333-8333-333333333333/',clientId:'studio',apiId:'profile',journalScope:'api://profile/journal.sync'})},
  plugins:[{name:'offline-identity',setup(builder) {
    builder.onResolve({filter:/^@azure\/msal-browser$/},()=>({path:'provider',namespace:'mock'}))
    builder.onLoad({filter:/.*/,namespace:'mock'},()=>({contents:`
      export const BrowserCacheLocation = {MemoryStorage:'memory',SessionStorage:'session'}
      export const CacheLookupPolicy = {AccessTokenAndRefreshToken:'silent'}
      let logins = window.studyFixture ? Number(sessionStorage.getItem('fixtureLogins'))
        : sessionStorage.getItem('fixtureAccount') ? 1 : 0
      window.testPrompts = []
      export class PublicClientApplication {
        constructor(config) {
          this.calls = 0
          if (config.cache.cacheLocation !== 'session') throw Error('Tab session required')
          if (config.system.popupBridgeTimeout !== 300000) throw Error('Registration timeout')
        }
        async initialize() {}
        getActiveAccount() { return JSON.parse(sessionStorage.getItem('fixtureAccount')) }
        setActiveAccount(account) {
          if (account) sessionStorage.setItem('fixtureAccount',JSON.stringify(account))
          else sessionStorage.removeItem('fixtureAccount')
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
          if (window.expireStudySession || (account.homeAccountId==='second' && !window.studyFixture && ++this.calls>1)) throw Error('Expired')
          return {account,accessToken:account.homeAccountId}
        }
        async logoutPopup() {}
        async clearCache() { this.setActiveAccount(null) }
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
const legacy = {current:0,lastSession:{core:'B01-E01-S001'},sessions:[{done:true}],cards:{'0-0':{stage:3,at:12345678}},history:12}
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
  let failedReadId
  const profiles = {first:profile('River'),second:profile('Fern')}
  profiles.second.languages.push({language:'ja',level:'beginner',dailyMinutes:15,readingAid:'kana',speechSpeed:'natural'})
  // This saved ID exists only in Aobane. Harbour cannot use it to produce a lesson link.
  profiles.second.enrolments.push({language:'ja',course:'ja-harbour',resume:aobane})
  let version = 1
  const etag = id=>'"'+id+'-'+version+'"'
  const files = bundledFiles(()=>root,errors)
  context.setDefaultTimeout(10000)
  context.on('weberror',()=>errors.push('Uncaught browser error'))
  const serve = async route=>{
    const request = route.request()
    const url = new URL(request.url())
    const method = request.method()
    if (request.url()===apiOrigin+'/api/v1/profile') {
      const headers = {'access-control-allow-origin':webOrigin,'access-control-expose-headers':'ETag, X-Request-Id',
        'access-control-allow-methods':'GET, PUT','access-control-allow-headers':'authorization, content-type, if-match'}
      if (method==='OPTIONS') return route.fulfill({status:204,headers})
      const id = /^Bearer (first|second)$/.exec(await request.headerValue('authorization'))?.[1]
      if (method==='GET' && id && !request.postData()) {
        reads.push(id)
        if (failedReadId) return route.fulfill({status:500,headers:{...headers,'X-Request-Id':failedReadId},json:{issue:'unavailable'}})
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
  }
  await context.route(files.url,serve)
  const page = await context.newPage()
  let verifications = 0
  page.on('request',request=>{ if (/\/verification-[a-f0-9]{16}\.js$/.test(request.url())) verifications++ })
  const dialog = page.getByRole('dialog',{name:'Learner profile'})
  const click = name=>page.getByRole('button',{name,exact:true}).click()
  const history = dialog.getByRole('button',{name:'Check account progress',exact:true})
  const retry = dialog.locator('learner-profile').getByRole('button',{name:'Try again',exact:true})
  const preview = dialog.locator('[data-guest-preview]')
  async function openDeviceOptions(scope = dialog) {
    const details = scope.locator('[data-guest-preview]')
    if (!await details.evaluate(el=>el.open)) await details.locator('summary').click()
  }
  async function accountFirst(scope = dialog) {
    await scope.locator('[data-account-verified]').waitFor()
    assert.equal(await scope.locator('[data-guest-preview]').evaluate(el=>el.open),false)
    assert.equal(await scope.getByRole('button',{name:/guest/i}).count(),0)
    assert.equal(await scope.getByRole('link',{name:/guest/i}).count(),0)
    assert.doesNotMatch(await scope.innerText(),/\bguest\b/i)
  }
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
    assert.equal(await course(title).locator('a[href]').count(),0)
    await openDeviceOptions()
    const link = preview.getByRole('link',{name:'Open '+title+' as guest',exact:true})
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
    await accountFirst()
    assert.equal(await page.evaluate(()=>window.testPrompts.at(-1)),action==='Sign in' ? 'login' : 'create')
    assert.equal(await dialog.getByLabel('Display name').inputValue(),name)
    assert.equal(await table.count(),0)
  }
  async function show() {
    await openDeviceOptions()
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
  assert.equal(verifications,0)
  await show()
  assert.equal(verifications,1)
  assert.equal(await preview.getByRole('button',{name:'Use this lesson link'}).count(),0)
  await preview.locator('summary').click()
  await table.waitFor({state:'detached'})
  await accountFirst()
  await show()
  assert.deepEqual(reads,['first'])
  assert.equal(writes.length,0)
  assert.equal(await history.count(),0)
  await enrol('Aobane','ja-aobane')
  assert.equal(await history.count(),0)
  await enrol('Harbour','ja-harbour')
  await language('zh')
  await enrol('Lantern','zh-lantern')
  assert.equal(await dialog.locator('.course a[href], [data-guest-preview] a[href]').count(),0)
  await click('Save profile')
  await dialog.getByText('Profile saved to your test account.').waitFor()
  await history.waitFor()
  await fit()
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
  assert.equal(await dialog.locator('.course a[href], [data-guest-preview] a[href]').count(),0)
  await click('Save profile')
  await dialog.getByText(/The profile changed/).waitFor()
  assert.equal(await retry.count(),0)
  assert.equal(writes.length,2)
  assert.equal(writes[1].tag,'"first-2"')
  assert.deepEqual(Object.fromEntries(writes[1].body.enrolments.map(row=>[row.course,row.resume])),
    {...positions,'ja-harbour':null})
  assert.equal(await dialog.locator('.course a[href], [data-guest-preview] a[href]').count(),0)
  await click('Sign out')
  await login('Fern')
  assert.equal(await history.count(),0)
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
  assert.equal(await retry.count(),0)
  await login('River')
  await verifyResume('Aobane','ja-aobane')
  await verifyResume('Harbour','ja-harbour')
  await language('zh')
  await verifyResume('Lantern','zh-lantern')
  await show()
  assert.equal(verifications,1)
  await click('Use this lesson link')
  await preview.getByText(/Link selected/).waitFor()
  assert.equal(await lesson('Aobane').inputValue(),'B01-E01-S001')
  assert.equal(await lesson('Harbour').inputValue(),positions['ja-harbour'])
  assert.equal(profiles.first.enrolments.find(item=>item.course==='ja-aobane').resume,aobane)
  assert.equal(writes.length,2)
  await fit()
  await click('Save profile')
  await dialog.getByText('Profile saved to your test account.').waitFor()
  const bookmarked = structuredClone(saved)
  bookmarked.enrolments.find(e=>e.course==='ja-aobane').resume = 'B01-E01-S001'
  assert.deepEqual(writes.at(-1).body,bookmarked)

  // A second browser starts without any of the first browser's guest saves.
  const replacement = await browser.newContext({serviceWorkers:'block'})
  replacement.setDefaultTimeout(10000)
  try {
    await replacement.route(files.url,serve)
    let checks = 0
    await replacement.route(apiOrigin+'/api/v1/sync/status',async route=>{
      const headers = {'access-control-allow-origin':webOrigin,'access-control-allow-methods':'POST',
        'access-control-allow-headers':'authorization, content-type'}
      if (route.request().method()==='OPTIONS') return route.fulfill({status:204,headers})
      assert.equal(route.request().method(),'POST')
      assert.ok(await route.request().headerValue('authorization')==='Bearer first')
      assert.deepEqual(route.request().postDataJSON(),{version:1,language:'ja',courseId:'ja-aobane'})
      ++checks
      await route.fulfill({status:503,headers,json:{issue:'offline'}})
    })
    const device = await replacement.newPage()
    await device.goto(webOrigin+'/')
    await device.getByRole('button',{name:'Learner profile',exact:true}).click()
    await device.getByRole('button',{name:'Sign in',exact:true}).click()
    const fresh = device.getByRole('dialog',{name:'Learner profile'})
    await accountFirst(fresh)
    await openDeviceOptions(fresh)
    const link = fresh.getByRole('link',{name:'Open Aobane as guest',exact:true})
    await link.waitFor()
    assert.equal(await link.getAttribute('href'),'?course=ja-aobane&lesson=B01-E01-S001')
    assert.equal(await device.evaluate(()=>localStorage.getItem('aobane.story.v1')),null)
    assert.equal(checks,0)
    await device.getByRole('button',{name:'Check account progress'}).click()
    await device.getByText(/Couldn’t reach your account/).waitFor()
    assert.equal(checks,1)
    await device.getByRole('button',{name:'Sign out',exact:true}).click()
    await device.getByText(/Couldn’t reach your account/).waitFor({state:'detached'})
    assert.equal(await device.locator('[data-account-progress]').count(),0)
  } finally { await replacement.close() }
  await lesson('Aobane').selectOption(aobane)
  await click('Save profile')
  await dialog.getByText('Profile saved to your test account.').waitFor()
  assert.deepEqual(profiles.first,saved)
  const previousPrompts = await page.evaluate(()=>window.testPrompts)
  await openDeviceOptions()
  await click('Use guest dashboard')
  await dialog.waitFor({state:'detached'})
  await click('Learner profile')
  await history.waitFor()
  assert.equal(await dialog.getByLabel('Display name').inputValue(),'River')
  assert.deepEqual(await page.evaluate(()=>window.testPrompts),previousPrompts)
  assert.deepEqual(reads,['first','second','first','first','first'])
  assert.ok(isDeepStrictEqual(await storage(),original),'Profile access changed browser storage')

  // A split local/IndexedDB history must not expose either copy as authoritative.
  await openDeviceOptions()
  await click('Use guest dashboard')
  await dialog.waitFor({state:'detached'})
  await page.evaluate(key=>{
    localStorage.setItem(key,JSON.stringify({...JSON.parse(localStorage.getItem(key)),history:23}))
  },progressKey)
  await page.reload()
  await click('Learner profile')
  await history.waitFor()
  assert.equal(await dialog.getByLabel('Display name').inputValue(),'River')
  assert.deepEqual(await page.evaluate(()=>window.testPrompts),[])
  const conflict = await storage()
  await accountFirst()
  await openDeviceOptions()
  await click('Preview guest progress')
  await preview.getByRole('alert').filter({hasText:/Restore progress/}).waitFor()
  assert.equal(await table.count(),0)
  assert.ok(isDeepStrictEqual(await storage(),conflict),'Preview resolved a conflict')
  assert.deepEqual(reads,['first','second','first','first','first','first'])
  assert.equal(writes.length,4)
  assert.deepEqual(errors,[])

  // A profile travels independently of this browser's conflicted course history.
  const editor = dialog.locator('learner-profile')
  const replace = editor.getByRole('button',{name:'Replace profile',exact:true})
  const cancel = editor.getByRole('button',{name:'Cancel import',exact:true})
  const undo = editor.getByRole('button',{name:'Undo import',exact:true})
  const savedWrites = writes.length
  async function openBackup() {
    const summary = editor.locator('summary').filter({hasText:'Profile backup'})
    if (!await summary.evaluate(el=>el.parentElement.open)) await summary.click()
    await fit()
  }
  async function chooseProfile(data) {
    await editor.locator('input[type=file]').setInputFiles({
      name:'profile.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(data))
    })
  }
  await openBackup()
  const downloading = page.waitForEvent('download')
  await click('Download profile')
  const download = await downloading
  const file = JSON.parse(await readFile(await download.path(),'utf8'))
  assert.ok(Number.isSafeInteger(file.exportedAt) && file.exportedAt>0)
  // Exact equality excludes the learner ID, ETag, login credentials and guest records.
  assert.deepEqual(file,{format:'language-learning.profile',version:1,exportedAt:file.exportedAt,profile:profiles.first})
  assert.deepEqual(Object.fromEntries(file.profile.enrolments.map(row=>[row.course,row.resume])),positions)
  await chooseProfile({...file,profile:{...file.profile,learnerId:'first'}})
  await editor.getByText(/Could not read this profile file/).waitFor()
  assert.equal(await replace.count(),0)
  const unknown = structuredClone(file)
  unknown.profile.enrolments[1].resume = 'missing-session'
  await chooseProfile(unknown)
  await editor.getByText(/Unavailable courses or lessons/).waitFor()
  await editor.getByText(/missing-session/).waitFor()
  assert.equal(await replace.count(),0)
  await click('Cancel import')
  const edited = {...file,profile:{...file.profile,displayName:'Other name'}}
  await chooseProfile(edited)
  await replace.waitFor()
  await fit()
  await click('Cancel import')
  await replace.waitFor({state:'detached'})
  assert.equal(await editor.getByLabel('Display name').inputValue(),'River')
  assert.equal(writes.length,savedWrites)

  // A concurrent account edit wins over an old preview. Never retry with a fresh tag.
  await chooseProfile(edited)
  await replace.waitFor()
  const oldTag = etag('first')
  const newer = profile('Updated')
  profiles.first = newer
  version++
  await click('Replace profile')
  await editor.getByText(/The profile changed/).waitFor()
  assert.equal(writes.length,savedWrites+1)
  assert.deepEqual(writes.at(-1),{tag:oldTag,body:edited.profile})
  assert.deepEqual(profiles.first,newer)
  await click('Sign out')
  await login('Fern')
  await openBackup()
  assert.equal(await cancel.count(),0)
  await chooseProfile(file)
  await replace.waitFor()
  await click('Sign out')
  await login('Updated')
  await openBackup()
  assert.equal(await cancel.count(),0)
  assert.equal(await undo.count(),0)
  assert.equal(writes.length,savedWrites+1)

  // Restore the download to the updated account. A repeat needs no PUT and
  // must keep the original undo copy, including its empty language list.
  const newTag = etag('first')
  await chooseProfile(file)
  await replace.waitFor()
  assert.equal(writes.length,savedWrites+1)
  await click('Replace profile')
  await undo.waitFor()
  assert.deepEqual(writes.at(-1),{tag:newTag,body:file.profile})
  await language('ja')
  await verifyResume('Aobane','ja-aobane')
  await verifyResume('Harbour','ja-harbour')
  await language('zh')
  await verifyResume('Lantern','zh-lantern')
  await chooseProfile(file)
  await editor.getByText('This profile already matches your saved profile.',{exact:true}).waitFor()
  if (await replace.isVisible()) assert.ok(await replace.isDisabled())
  if (await cancel.isVisible()) await click('Cancel import')
  assert.equal(writes.length,savedWrites+2)
  const undoTag = etag('first')
  await click('Undo import')
  await undo.waitFor({state:'detached'})
  assert.deepEqual(writes.at(-1),{tag:undoTag,body:newer})
  assert.equal(await editor.getByLabel('Display name').inputValue(),'Updated')
  assert.equal(await lesson('Aobane').count(),0)
  await click('Sign out')
  await guest()
  assert.ok(isDeepStrictEqual(await storage(),conflict),'Account restore changed guest data')

  // Import the same file explicitly as a guest and undo without an API call.
  await openBackup()
  await chooseProfile(file)
  await replace.waitFor()
  const beforeGuest = reads.length
  await click('Replace profile')
  await undo.waitFor()
  assert.deepEqual(await page.evaluate(()=>JSON.parse(localStorage.getItem('language-learning.guest.profile.v1'))),file.profile)
  await click('Undo import')
  await undo.waitFor({state:'detached'})
  await guest()
  assert.ok(isDeepStrictEqual(await storage(),conflict),'Guest undo failed to restore all device data')
  assert.equal(reads.length,beforeGuest)
  assert.equal(writes.length,savedWrites+3)
  assert.deepEqual(errors,[])
  console.log('Portable profile passed. Three course positions, stale import, account isolation, repeat and undo.')
  console.log('Independent course positions, conditional saves, profile preview and account isolation passed')
  profiles.first = saved

  // Use a terminal GET failure here. The store tests cover the timed 503 retries.
  const prompts = await page.evaluate(()=>window.testPrompts)
  const beforeRetry = {reads:reads.length,writes:writes.length}
  failedReadId = '0123456789abcdef0123456789abcdef'
  await click('Sign in')
  await retry.waitFor()
  const reference = editor.getByText(failedReadId)
  await reference.waitFor()
  await fit()
  assert.equal(await history.count(),0)
  assert.equal(await preview.count(),0)
  assert.equal(await editor.getByLabel('Display name').count(),0)
  assert.deepEqual(reads.slice(beforeRetry.reads),['first'])
  failedReadId = undefined
  await retry.click()
  await history.waitFor()
  await accountFirst()
  assert.equal(await retry.count(),0)
  assert.equal(await reference.count(),0)
  assert.equal(await editor.getByLabel('Display name').inputValue(),saved.displayName)
  assert.deepEqual(await page.evaluate(()=>window.testPrompts),[...prompts,'login'])
  assert.deepEqual(reads.slice(beforeRetry.reads),['first','first'])
  assert.equal(writes.length,beforeRetry.writes)
  await click('Sign out')
  await guest()
  assert.ok(isDeepStrictEqual(await storage(),conflict),'Profile retry changed guest data')

  profiles.second.enrolments.push({language:'ja',course:'ja-aobane',resume:null})
  const fixture = {browser,serve,html,webOrigin,apiOrigin,legacy}
  await checkAccountStudy(fixture)
  if (process.argv.includes('--mobile')) {
    const phone = await webkit.launch({executablePath:process.env.WEBKIT_PATH})
    try { await checkAccountStudy({...fixture,phone,legacy:{...legacy,cards:{'0-0':{stage:3,at:4102444800000}}}}) }
    finally { await phone.close() }
  }
  assert.deepEqual(errors,[])
} finally { await browser.close() }
