// Drive the actual page without injecting identity, course or API fixtures.
// Both modes use the staging origin. Only --live can fetch its static files.
import assert from 'node:assert/strict'
import {mkdtemp,realpath,rm} from 'node:fs/promises'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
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
async function guard(context) {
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
}

const browser = await chromium.launch({executablePath:process.env.CHROMIUM_PATH})
try {
  const context = await browser.newContext({
    viewport:{width:320,height:640},reducedMotion:'reduce',offline:!live,serviceWorkers:'block',
    // This isolated browser starts with guest history predating the journal.
    storageState:{cookies:[],origins:[{origin:site,localStorage:[{
      name:'aobane.story.v1', value:JSON.stringify({
        current:0,sessions:[{done:true}],cards:{'0-0':{stage:3,at:12345678}},history:12
      })
    }]}]}
  })
  await guard(context)

  const page = await context.newPage()
  const dialog = page.getByRole('dialog',{name:'Learner profile'})
  const button = name=>dialog.getByRole('button',{name,exact:true})
  const displayName = dialog.getByLabel('Display name')
  const lesson = dialog.getByRole('combobox',{name:'Saved lesson for Aobane',exact:true})
  const link = dialog.getByRole('link',{name:'Open as guest',exact:true})
  const sync = dialog.locator('[data-sync-demo]')
  function device(id) {
    const panel = sync.locator('[data-device="'+id+'"]')
    return {
      click:name=>panel.getByRole('button',{name,exact:true}).click(),
      reviews:count=>panel.locator('[data-reviews]').filter({hasText:new RegExp('^\\s*'+count+'\\s*$')}).waitFor(),
      status:label=>panel.locator('[data-status]').filter({hasText:label}).waitFor(),
      online:value=>panel.getByText(value?'Online':'Offline',{exact:true}).waitFor(),
      studied:seconds=>panel.getByText(new RegExp('\\b'+seconds+' s studied$')).waitFor(),
      due:()=>panel.locator('[data-due]').innerText()
    }
  }
  const phone = device('phone'), laptop = device('laptop')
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
    assert.equal(await button('Try device sync').count(),0)
    assert.equal(await button('Try saved device sync').count(),0)
    assert.equal(await sync.locator('[data-device]').count(),0)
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
      assert.equal(await button('Try device sync').count(),0)
      assert.equal(await button('Try saved device sync').count(),0)
      assert.equal(await sync.locator('[data-device]').count(),0)
      await checkLayoutAndStorage()
    }
    assert.equal(await displayName.inputValue(),name)
  }
  async function guestStorage() {
    await page.evaluate(()=>progressStore.flush())
    return (await context.storageState({indexedDB:true})).origins
  }
  async function enrol() {
    await button('Enrol').click()
    await lesson.selectOption(session)
    assert.equal(await link.count(),0)
    assert.equal(await button('Try device sync').count(),0)
    await button('Save profile').click()
    await dialog.getByText('Demo profile saved in this tab.',{exact:true}).waitFor()
    await savedLesson()
  }
  async function devices(count) {
    await button('Try device sync').click()
    await Promise.all([phone.reviews(count),laptop.reviews(count)])
    await checkLayoutAndStorage()
  }
  async function converged() {
    for (const device of [phone,laptop]) {
      await device.status('Synced')
      await device.reviews(2)
    }
    const due = (await phone.due()).trim()
    assert.match(due,/\d/,'Expected a scheduled review date')
    assert.equal((await laptop.due()).trim(),due,'Device schedules disagree')
    await checkLayoutAndStorage()
    return due
  }

  await page.goto(site+'/')
  await open()
  const before = await guestStorage()
  await tryProfile('River')
  await enrol()
  await devices(0)
  // Both devices review the same card before either sees the other's grade.
  await phone.click('Go offline')
  await phone.click('Review card')
  await phone.status('Queued')
  await phone.reviews(1)
  await laptop.reviews(0)
  await laptop.click('Review card')
  await laptop.reviews(1)
  await laptop.click('Sync now')
  await laptop.status('Synced')
  await phone.status('Queued')
  await checkLayoutAndStorage()

  await button('Expire session').click()
  await guest()
  await tryProfile('Fern')
  await enrol()
  await devices(0)
  await laptop.click('Sync now')
  await laptop.status('Synced')
  await laptop.reviews(0)
  await button('Sign out').click()
  await guest()
  await tryProfile('River',true)
  await devices(1)
  await phone.status('Queued')
  await phone.click('Reconnect')
  await phone.status('Synced')
  await phone.reviews(2)
  await laptop.click('Sync now')
  const due = await converged()
  await phone.click('Sync now')
  await phone.status('Synced')
  await laptop.click('Sync now')
  assert.equal(await converged(),due,'Retry changed the review schedule')
  await button('Close').click()
  await dialog.waitFor({state:'detached'})
  await open()
  await tryProfile('River',true)
  await devices(2)
  assert.ok(isDeepStrictEqual(await guestStorage(),before),'Demo changed guest storage')

  await page.reload()
  await open()
  await tryProfile('River')
  await enrol()
  await devices(0)
  await phone.click('Sync now')
  await phone.status('Synced')
  await phone.reviews(0)
  // Only an explicit copy makes the guest totals appear in a demo.
  const saved = await guestStorage()
  const summary = sync.locator('[data-guest-activity]')
  assert.equal(await summary.count(),0)
  await button('Preview guest progress').click()
  const table = dialog.getByRole('table',{name:'Guest progress on this device'})
  await table.waitFor()
  assert.deepEqual(await table.locator('td').allTextContents(),['1','1','12','0'])
  await phone.reviews(0)
  for (let i=0; i<2; i++) {
    await button('Copy to River demo').click()
    await dialog.getByText(/Copied to this demo/).waitFor()
    await phone.reviews(12)
    await laptop.reviews(12)
    assert.equal(await summary.count(),2)
    for (const text of await summary.allInnerTexts()) {
      assert.match(text,/Lessons completed 1\b/)
      assert.match(text,/Cards due 1\b/)
    }
  }
  await sync.locator('[data-device=phone]').getByRole('checkbox',{name:'Lose next reply'}).check()
  await phone.click('Review card')
  await phone.reviews(13)
  await phone.status('Synced')
  await laptop.click('Sync now')
  await laptop.reviews(13)
  await phone.reviews(13)
  assert.equal(await laptop.due(),await phone.due())
  await checkLayoutAndStorage()
  assert.ok(isDeepStrictEqual(await guestStorage(),saved),'An import changed guest storage')

  // Compare all guest data within each page lifetime, after startup migration.
  // Only the opt-in rehearsal may use its own separate IndexedDB database.
  async function guestOnly() {
    const origins = await guestStorage()
    for (const entry of origins) {
      if (entry.origin===site && entry.indexedDB)
        entry.indexedDB = entry.indexedDB.filter(db=>db.name!=='language-learning.demo-sync.v1')
    }
    return origins
  }
  let original = await guestOnly()
  async function restart(name) {
    await page.reload()
    await open()
    original = await guestOnly()
    await tryProfile(name)
    await enrol()
    await button('Try saved device sync').click()
    await sync.locator('[data-device=phone]').waitFor()
    assert.equal(await summary.count(),0)
  }
  async function emptyDevices() {
    for (const device of [phone,laptop]) {
      await device.reviews(0)
      await device.studied(0)
      await device.online(true)
    }
    await checkLayoutAndStorage()
  }

  // River's guest import and extra review from the temporary demo stay in that mode.
  await button('Sign out').click()
  await guest()
  await tryProfile('River',true)
  await button('Try saved device sync').click()
  await emptyDevices()
  await button('Preview guest progress').click()
  await table.waitFor()
  assert.equal(await button('Copy to River demo').count(),0)
  await phone.click('Go offline')
  await phone.online(false)
  await phone.click('Review card')
  await phone.status('Queued')
  await phone.reviews(1)
  await laptop.click('Review card')
  await laptop.reviews(1)
  await laptop.status('Synced')
  assert.deepEqual(await guestOnly(),original,'Saving sample reviews changed guest storage')

  await restart('Fern')
  await emptyDevices()
  await laptop.click('Review card')
  await laptop.reviews(1)
  await laptop.status('Synced')
  await button('Sign out').click()
  await guest()
  await tryProfile('River')
  await enrol()
  await button('Try saved device sync').click()
  await phone.online(false)
  await phone.status('Queued')
  await phone.reviews(1)
  await laptop.reviews(1)
  await laptop.status('Synced')
  assert.deepEqual(await guestOnly(),original,'Reopening saved devices changed guest storage')

  // Reload in the backoff window, after the simulated server committed the phone batch.
  await sync.locator('[data-device=phone]').getByRole('checkbox',{name:'Lose next reply'}).check()
  await phone.click('Reconnect')
  await phone.status('Reply lost')
  await restart('River')
  await phone.online(true)
  await phone.status('Synced')
  await phone.reviews(2)
  await laptop.click('Sync now')
  const restoredDue = await converged()
  await phone.click('Sync now')
  await laptop.click('Sync now')
  assert.equal(await converged(),restoredDue,'Retry after restart changed the review schedule')
  for (const device of [phone,laptop]) await device.studied(60)
  await button('Clear sample reviews').click()
  await button('Confirm clear').click()
  await emptyDevices()
  assert.deepEqual(await guestOnly(),original,'Recovering or clearing sample reviews changed guest storage')
  await restart('River')
  await emptyDevices()
  await button('Sign out').click()
  await guest()
  await tryProfile('Fern')
  await enrol()
  await button('Try saved device sync').click()
  await laptop.reviews(1)
  await laptop.studied(30)
  assert.deepEqual(await guestOnly(),original,'Switching learners changed guest storage')
  assert.equal(context.pages().length,1)
  assert.deepEqual(errors,[])
  await coldRestart()
  assert.deepEqual(errors,[])
  console.log((live?'Azure':'Bundled')+' demo passed at 320px. Two offline and online reviews converged across devices. Verified lost replies, repeated guest import, profile isolation, expiry, close, restart recovery, per-learner reset and guest storage. No API or external requests.')
} finally { await browser.close() }

// Exercise an injected local transport only against private, bundled files.
if (!live) {
  const {checkActivity} = await import('./check-activity.mjs')
  await checkActivity(root)
}

// A reload can still reuse a live browser process. Start Chromium twice on
// the same temporary profile without exporting or re-injecting saved data.
async function coldRestart() {
  const folder = await mkdtemp(join(tmpdir(),'learner-restart-'))
  try {
    for (const reopen of [false,true]) {
      const context = await chromium.launchPersistentContext(folder,{
        executablePath:process.env.CHROMIUM_PATH,viewport:{width:320,height:640},
        reducedMotion:'reduce',offline:!live,serviceWorkers:'block'
      })
      try {
        await guard(context)
        const page = context.pages()[0] ?? await context.newPage()
        await page.goto(site+'/')
        await page.getByRole('button',{name:'Learner profile',exact:true}).click()
        const dialog = page.getByRole('dialog',{name:'Learner profile'})
        const click = name=>dialog.getByRole('button',{name,exact:true}).click()
        await click('Try River')
        await click('Enrol')
        await click('Save profile')
        await click('Try saved device sync')
        const phone = dialog.locator('[data-device=phone]')
        const laptop = dialog.locator('[data-device=laptop]')
        if (!reopen) {
          await phone.getByText('Go offline',{exact:true}).click()
          await phone.getByText('Review card',{exact:true}).click()
        }
        await phone.locator('[data-status]').filter({hasText:'Queued'}).waitFor()
        assert.equal(await phone.locator('[data-reviews]').innerText(),'1')
        assert.equal(await laptop.locator('[data-reviews]').innerText(),'0')
        if (reopen) {
          await phone.getByText('Reconnect',{exact:true}).click()
          await phone.getByText('Synced',{exact:true}).waitFor()
          await laptop.getByText('Sync now',{exact:true}).click()
          await laptop.getByText('Synced',{exact:true}).waitFor()
          assert.equal(await laptop.locator('[data-reviews]').innerText(),'1')
          assert.equal(await laptop.locator('[data-due]').innerText(),await phone.locator('[data-due]').innerText())
        }
      } finally { await context.close() }
    }
    console.log('Chromium restart passed. An offline review survived browser exit and synced to the laptop once.')
  } finally { await rm(folder,{recursive:true,force:true}) }
}
