// Drive the actual page without injecting identity, course or API fixtures.
// Both modes use the staging origin. Only --live can fetch its static files.
import assert from 'node:assert/strict'
import {realpath} from 'node:fs/promises'
import {isDeepStrictEqual} from 'node:util'
import {chromium} from 'playwright'
import {bundledFiles,origin} from '../../tools/serve-bundled.mjs'

const args = process.argv.slice(2)
assert.ok(!args.length || (args.length===1 && args[0]==='--live'),'Expected no arguments or --live')
const live = args[0]==='--live'
const site = 'https://victorious-pond-040e23300.6.azurestaticapps.net'
const session = 'B01-E01-S009'
const root = live ? undefined : await realpath('dist/site')
const errors = []
const files = bundledFiles(()=>root,errors)
const browser = await chromium.launch({executablePath:process.env.CHROMIUM_PATH})
try {
  const context = await browser.newContext({
    viewport:{width:320,height:640},reducedMotion:'reduce',offline:!live,serviceWorkers:'block'
  })
  context.setDefaultTimeout(live ? 30000 : 10000)
  context.on('weberror',()=>errors.push('Uncaught browser error'))
  await context.routeWebSocket('**/*',socket=>{
    errors.push('Unexpected WebSocket')
    return socket.close()
  })
  await context.route(files.url,async route=>{
    const request = route.request()
    const url = new URL(request.url())
    const block = ()=>{
      errors.push('Unexpected external, API or non-static request')
      return route.abort()
    }
    if (url.origin!==site || url.username || url.password || request.method()!=='GET' ||
        /^\/(api|\.auth)(\/|$)/i.test(decodeURIComponent(url.pathname)) ||
        await request.headerValue('authorization')) return block()
    if (live) {
      // Do not allow a stage response to redirect the browser elsewhere.
      const response = await route.fetch({maxRedirects:0})
      if (response.status()>=300 && response.status()<400) return block()
      return route.fulfill({response})
    }
    return files.handle({
      request:()=>({url:()=>origin+url.pathname,headers:()=>request.headers()}),
      fulfill:options=>route.fulfill(options),abort:()=>route.abort()
    })
  })

  const page = await context.newPage()
  const dialog = page.getByRole('dialog',{name:'Learner profile'})
  const button = name=>dialog.getByRole('button',{name,exact:true})
  const displayName = dialog.getByLabel('Display name')
  const lesson = dialog.getByRole('combobox',{name:'Saved lesson for Aobane',exact:true})
  const link = dialog.getByRole('link',{name:'Open as guest',exact:true})
  async function checkLayoutAndStorage() {
    assert.ok(await dialog.evaluate(el=>{
      const box = el.getBoundingClientRect()
      return box.left>=-1 && box.right<=innerWidth+1 && el.scrollWidth<=el.clientWidth+1 &&
        document.documentElement.scrollWidth<=innerWidth+1
    }),'Profile overflow at 320px')
    assert.ok(await page.evaluate(()=>{
      const key = 'language-learning.guest.profile.v1'
      return localStorage.getItem(key)===null && sessionStorage.getItem(key)===null
    }),'A demo profile leaked into browser storage')
  }
  async function guest() {
    await button('Try River').waitFor()
    await button('Try Fern').waitFor()
    await button('Enrol').waitFor()
    assert.equal(await displayName.inputValue(),'')
    assert.equal(await lesson.count(),0)
    assert.equal(await link.count(),0)
    await checkLayoutAndStorage()
  }
  async function open() {
    await page.getByRole('button',{name:'Learner profile',exact:true}).click()
    await guest()
  }
  async function savedLesson() {
    await link.waitFor()
    assert.equal(await lesson.inputValue(),session)
    assert.equal(new URL(await link.getAttribute('href'),site).href,site+'/?course=ja-aobane&lesson='+session)
    await checkLayoutAndStorage()
  }
  async function tryProfile(name,enrolled=false) {
    await button('Try '+name).click()
    await button('Sign out').waitFor()
    await button('Expire session').waitFor()
    if (enrolled) await savedLesson()
    else {
      await button('Enrol').waitFor()
      assert.equal(await lesson.count(),0)
      assert.equal(await link.count(),0)
      await checkLayoutAndStorage()
    }
    assert.equal(await displayName.inputValue(),name)
  }
  async function guestStorage() {
    await page.evaluate(()=>progressStore.flush())
    return (await context.storageState({indexedDB:true})).origins
  }

  await page.goto(site+'/')
  await open()
  const before = await guestStorage()
  await tryProfile('River')
  await button('Enrol').click()
  await lesson.selectOption(session)
  assert.equal(await link.count(),0)
  await button('Save profile').click()
  await dialog.getByText('Demo profile saved in this tab.',{exact:true}).waitFor()
  await savedLesson()

  await button('Sign out').click()
  await guest()
  await tryProfile('Fern')
  await button('Expire session').click()
  await guest()
  await tryProfile('River',true)
  await button('Close').click()
  await dialog.waitFor({state:'detached'})
  await open()
  await tryProfile('River',true)
  assert.ok(isDeepStrictEqual(await guestStorage(),before),'Demo changed guest storage')

  await page.reload()
  await open()
  await tryProfile('River')
  assert.equal(context.pages().length,1)
  assert.deepEqual(errors,[])
  console.log((live?'Azure':'Bundled')+' demo passed at 320px. Separate profiles, expiry, close, reload and guest storage verified. No API or external requests.')
} finally { await browser.close() }
