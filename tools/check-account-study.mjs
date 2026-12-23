import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
import Learning from '../web/shared/platform.js'
import {readStudy} from '../platform/sync/portable.ts'
import {Replica} from '../platform/sync/replica.ts'
import {studyPage} from './account-page.mjs'

const scope = {learnerId:'first',language:'ja',courseId:'ja-aobane'}
const partition = {version:1,language:scope.language,courseId:scope.courseId,generation:1}
const sessionId = 'B01-E01-S009'
const day = 86400000

export function journalFixture(webOrigin,apiOrigin) {
  const account = new Replica()
  const tickets = new Map()
  const notebooks = new Map()
  let revision = 0
  function words(learnerId,body) {
    const {after,changes,...course} = body
    assert.deepEqual(course,partition)
    assert.ok(Number.isSafeInteger(after) && after>=0 && after<=revision)
    assert.ok(Array.isArray(changes))
    const owner = learnerId+':'+course.language
    if (!notebooks.has(owner)) notebooks.set(owner,new Map())
    const rows = notebooks.get(owner)
    const conflicts = []
    for (const {key,value,base} of changes) {
      assert.equal(learnerId,'first','A second account tried to upload the first notebook')
      assert.equal(typeof key,'string')
      assert.equal(typeof value,'string')
      const prior = rows.get(key)
      if (prior?.value===value) continue
      if ((prior?.revision ?? 0)!==base) {
        assert.ok(prior)
        conflicts.push(prior)
      } else rows.set(key,{key,value,revision:++revision})
    }
    const items = [...rows.values()].filter(row=>row.revision>after).sort((a,b)=>a.revision-b.revision)
    return {...partition,after,next:items.at(-1)?.revision ?? after,more:false,items,conflicts}
  }
  const connect = (id,learnerId=scope.learnerId)=>account.connect({...scope,learnerId},id,new AbortController().signal)

  // Exercise the real bearer and ticket transport. Only the simulated
  // authorization service and the remote journal are test doubles.
  const sync = apiOrigin+'/api/v1/sync/'
  const headers = {'access-control-allow-origin':webOrigin,'access-control-allow-methods':'POST',
    'access-control-allow-headers':'authorization, content-type, x-learner-device-ticket'}
  const faults = {}
  async function exchange(route) {
    const request = route.request()
    if (request.method()==='OPTIONS') return route.fulfill({status:204,headers})
    assert.equal(request.method(),'POST')
    const learnerId = /^Bearer (first|second)$/.exec(await request.headerValue('authorization'))?.[1]
    assert.ok(learnerId)
    const operation = request.url().slice(sync.length)
    const body = request.postDataJSON()
    const respond = json=>route.fulfill({headers,json})
    const registration = {...partition,learnerId,deviceId:body.deviceId}
    if (operation==='status') return respond({...partition,learnerId})
    if (operation==='challenge' && faults.rejectResume) return route.fulfill({status:401,headers})
    if (operation==='challenge') return respond({...registration,challenge:'A'.repeat(64)})
    if (operation==='register') {
      const ticket = String(tickets.size+1).padStart(64,'0')
      tickets.set(ticket,connect(body.deviceId,learnerId))
      return respond({...registration,ticket})
    }
    const server = tickets.get(await request.headerValue('x-learner-device-ticket'))
    assert.ok(server,'Missing registration')
    assert.equal(server.learnerId,learnerId)
    if (operation==='words') return respond(words(learnerId,body))
    if (operation==='pull') return respond(await server.pull(body))
    assert.equal(operation,'push')
    if (faults.rejectLogin) return route.fulfill({status:401,headers})
    if (faults.disconnected) return route.fulfill({status:503,headers})
    assert.equal(learnerId,'first')
    if (body.seed) assert.ok(faults.allowCopy,'Study copied a guest baseline without permission')
    return respond(await server.push(body))
  }
  return {connect,sync,exchange,faults,notebooks}
}

// Share only the simulated account. The two browsers never share cookies,
// IndexedDB, course snapshots or injected player state.
// Seed a previously synced course in this disposable browser. The staging
// catalogue only publishes Japanese, so no made-up course reaches its API.
async function secondLanguage(page) {
  await page.evaluate(async()=>{
    const db = await new Promise((resolve,reject)=>{
      const request = indexedDB.open('language-learning.activity-sync.v1',1)
      request.onsuccess = ()=>resolve(request.result)
      request.onerror = ()=>reject(request.error)
    })
    const tx = db.transaction(['heads','events'],'readwrite')
    db.close()
    const scope = {learnerId:'first',language:'zh',courseId:'zh-lantern'}
    const device = 'reader-test'
    const key = JSON.stringify([scope.learnerId,scope.language,scope.courseId,device])
    const event = {...scope,deviceId:device,version:1,revision:'fixture',sessionId:'B01-E01-S001',
      type:'active',durationMs:60000,sequence:1,eventId:'one',occurredAt:Date.now()}
    tx.objectStore('events').add({key,position:0,event})
    // A delayed acknowledgement can temporarily leave the same event queued.
    tx.objectStore('heads').add({revision:1,after:1,value:{
      scope,device,generation:1,lastSync:Date.now(),queue:new Map([[event.eventId,event]])
    }},key)
    await new Promise((resolve,reject)=>{
      tx.oncomplete = resolve
      tx.onabort = ()=>reject(tx.error)
    })
  })
}

export async function checkAccountStudy({browser,phone,serve,html,webOrigin,apiOrigin,legacy}) {
  const {connect,exchange,sync,faults} = journalFixture(webOrigin,apiOrigin)
  const original = connect('previous')
  const occurredAt = Date.now()-2*day
  const common = {version:1,language:scope.language,courseId:scope.courseId,revision:'previous',
    sessionId,deviceId:'previous',occurredAt}
  await original.push({...partition,after:0,events:[
    {...common,sequence:1,eventId:'previous:1',type:'review',cardId:'R001',grade:2,stage:1,dueAt:occurredAt+day},
    {...common,sequence:2,eventId:'previous:2',type:'practice',activityId:'A008',turnId:'T001'}
  ]})

  const reviews = (phone ? legacy.history : 0)+2

  const errors = []
  const study = studyPage(html,'shared/boot.js?v=28')
  const frame = 'iframe[title="Account lesson"]'
  for (const first of [true,false]) {
    const mobile = !!phone && first
    const context = await (mobile ? phone : browser).newContext({serviceWorkers:'block',reducedMotion:'reduce',
      ...(mobile ? {viewport:{width:390,height:844},isMobile:true,hasTouch:true,deviceScaleFactor:3} : {}),
      ...(first ? {storageState:{cookies:[],origins:[{origin:webOrigin,localStorage:[
        {name:'aobane.story.v1',value:JSON.stringify(legacy)}
      ]}]}} : {})})
    context.setDefaultTimeout(15000)
    context.on('weberror',e=>errors.push(e.error().message))
    try {
      await context.route(/^https?:\/\//,serve)
      await context.route(sync+'*',exchange)
      await context.route(webOrigin+'/account-study.html*',route=>route.fulfill({contentType:'text/html',body:study}))
      const page = await context.newPage()
      await page.addInitScript(()=>{ window.studyFixture = true })
      const press = locator=>mobile ? locator.tap() : locator.click()
      const click = name=>press(page.getByRole('button',{name,exact:true}))
      const guest = ()=>page.evaluate(async ()=>{
        // Query the guest journal alone. The account key cannot be exported.
        await progressStore.flush()
        return {local:{...localStorage},source:await progressStore.syncSource().catch(()=>null)}
      })
      async function back() {
        await click('Back to profile')
        await page.locator(frame).waitFor({state:'detached'})
        await page.locator('[data-account-progress]').waitFor()
      }
      const pushed = matches=>page.waitForResponse(response=>response.url()===sync+'push' &&
        response.request().method()==='POST' && response.request().postDataJSON().events.some(matches))

      // An unowned frame or a bookmarked URL must not start a guest writer.
      if (first) {
        await page.goto(webOrigin+'/account-study.html')
        await page.getByRole('alert').waitFor()
        if (!mobile) assert.deepEqual(await page.evaluate(()=>indexedDB.databases()),[])
        assert.deepEqual(await page.evaluate(()=>({...localStorage})),{'aobane.story.v1':JSON.stringify(legacy)})
      }
      await page.goto(webOrigin+'/')
      // A returning guest may already have a daily cap on this browser.
      await page.evaluate(()=>localStorage.setItem('language-learning.ja-aobane.guest.review-limit','50'))
      await click('Learner profile')
      const before = await guest()
      if (first) assert.equal(before.source.baseline.reviewCount,legacy.history)
      await click('Sign in')
      const lesson = page.frameLocator(frame)
      const totals = page.locator('[data-account-progress]')
      const dashboard = page.getByRole('dialog',{name:'Account study',exact:true})
      const recording = lesson.locator('button.recording[data-session="B01-E01-S001"]')
      const button = (host,name)=>host.getByRole('button',{name,exact:true})
      async function checkTools() {
        await dashboard.getByRole('status').filter({hasText:'Account study · Synced'}).waitFor()
        const learn = lesson.locator('studio-learn')
        await button(learn,'My words').waitFor()
        assert.equal(await button(learn,'Conversations').count(),0)
        await secondLanguage(page)
        await press(button(learn,'Today’s plan'))
        const plan = lesson.getByRole('dialog',{name:'Today’s plan'})
        await press(plan.locator('summary').filter({hasText:'All languages'}))
        await plan.getByText(/Chinese .*1 min logged/).waitFor()
        await press(button(plan,'5 min'))
        await plan.getByRole('status').filter({hasText:/About [1-5] min/}).waitFor()
        assert.equal(await plan.locator('[data-kind="review"]').count(),0,'The graded card is no longer due')
        assert.doesNotMatch(await plan.innerText(),/\bguest\b/i)
        await press(button(plan,'Close'))
        await press(button(learn,'Study insights'))
        const insights = lesson.getByRole('dialog',{name:'Study insights'})
        // The prior grade came from a different device two days earlier.
        // A local-only report or a report built from guest history fails here.
        await insights.getByText('1 of 1 recalled',{exact:true}).waitFor()
        await insights.getByText(/Transcripts 1 · Hints 0/).waitFor()
        await press(button(insights,'90 days'))
        await insights.getByText(/in the last 90 days/).first().waitFor()
        const scope = insights.getByRole('combobox',{name:'Report scope'})
        await scope.selectOption('all')
        await insights.getByRole('heading',{name:'Chinese · 1 course'}).waitFor()
        await insights.getByText(/Some enrolled courses/).waitFor()
        await scope.selectOption('language')
        await insights.getByRole('heading',{name:'Japanese · 1 course'}).waitFor()
        assert.doesNotMatch(await insights.innerText(),/Chinese/)
        await scope.selectOption('course')
        await insights.getByText('1 of 1 recalled',{exact:true}).waitFor()
        await press(button(insights,'Close'))
      }
      if (!first) {
        // A replacement device loads the signed-in dashboard directly after
        // sign-in, without checking history or importing a guest file.
        await click('Account dashboard')
        await recording.filter({hasText:'Resume audio'}).waitFor()
        await checkTools()
        await press(dashboard.getByRole('button',{name:'Learner profile',exact:true}))
        await page.locator(frame).waitFor({state:'detached'})
      } else await click('Check account progress')
      const recovered = new RegExp('Reviews '+reviews+' .*Cards due 0')
      await totals.filter({hasText:first ? /Reviews 1 .*Cards due 1/ : recovered}).waitFor()
      const profilePanel = page.getByRole('dialog',{name:'Learner profile',exact:true})
      assert.doesNotMatch(await profilePanel.innerText(),/\bguest\b/i)
      assert.equal(await profilePanel.getByRole('button',{name:'Preview import from this device'}).count(),1)
      if (mobile) {
        // This time explicitly approve the original guest record before
        // resuming signed-in study. Other runs must never copy it.
        await click('Preview import from this device')
        await page.locator('[data-history-preview]').filter({hasText:'Reviews '+legacy.history}).waitFor()
        faults.allowCopy = true
        await click('Copy guest activity')
        await totals.filter({hasText:'Sessions complete 1 · Reviews '+(reviews-1)}).waitFor()
        faults.allowCopy = false
      }
      if (first) await click('Study with account')
      else {
        // The newest bookmark is now audio. The independent practice
        // checkpoint must also be available through the normal dashboard.
        await click('Account dashboard')
        await press(lesson.locator('article:has(.recording[data-session="B01-E01-S009"]) .practise'))
      }
      const badge = lesson.locator('studio-badge')
      const turn = n=>badge.locator('.lesson > .label').filter({hasText:'Turn '+n+'/2'}).waitFor()
      await turn(first ? 1 : 2)
      assert.equal(await lesson.locator('#learning-shell[data-account-study]').getAttribute('data-identity'),null)
      if (first) {
        await press(badge.locator('[data-bd="text"]'))
        const moved = pushed(e=>e.type==='practice' && e.turnId==='T002')
        await press(badge.locator('[data-bd="reply"]'))
        await turn(2)
        await moved
        await back()
        await click('Review account cards')
        const review = lesson.locator('studio-review')
        await review.getByRole('button',{name:'Reveal answer'}).waitFor()
        const cap = review.getByRole('combobox',{name:'Daily limit'})
        assert.equal(await cap.inputValue(),'0','The guest cap must not leak into account study')
        await cap.selectOption('1')
        await review.getByText(/0 of 1 ratings today/).waitFor()
        await press(button(review,'Pause card'))
        await review.getByText('Remaining cards paused').waitFor()
        await press(button(review,'Undo pause'))
        await review.getByRole('checkbox',{name:'Confirm ratings'}).check()
        await press(button(review,'Reveal answer'))
        await press(review.getByRole('button',{name:/^Again/}))
        await press(button(review,'Undo rating'))
        await press(review.getByRole('button',{name:/^Good/}))
        faults.disconnected = true
        await press(button(review,'Save rating · Good'))
        await review.getByText('All caught up',{exact:true}).waitFor()
        await review.getByText(/1 of 1 ratings today/).waitFor()
        await cap.selectOption('0')
        await page.getByRole('dialog',{name:'Account study'}).getByRole('status')
          .filter({hasText:/Sync paused · 1 queued/}).waitFor()
        const rated = pushed(e=>e.type==='review')
        faults.disconnected = false
        await page.evaluate(()=>window.dispatchEvent(new Event('online')))
        await rated
        await back()
        await totals.filter({hasText:recovered}).waitFor()
        const panel = page.locator('details').filter({has:page.getByText('Study files',{exact:true})})
        await press(panel.locator('summary'))
        const [download] = await Promise.all([page.waitForEvent('download'),click('Download account study')])
        const buffer = await readFile(await download.path())
        const text = buffer.toString('utf8')
        assert.doesNotMatch(text,/reader-|guest:|"learnerId"|"receiptIds"|"ticket"|"authorization"/i)
        const archive = readStudy(text,Learning.nextReview)
        assert.equal(archive.courses.length,1)
        assert.equal(archive.profile.enrolments.length,3)
        const [course] = archive.courses
        assert.equal(course.courseId,scope.courseId)
        assert.equal(course.progress.reviewCount,reviews)
        assert.equal(course.progress.practice.get(sessionId).turnId,'T002')
        assert.equal(course.progress.due.length,0)
        const inspect = data=>panel.locator('input[type=file]').setInputFiles({
          buffer:data,name:'study.json',mimeType:'application/json'})
        await inspect(buffer)
        await panel.getByRole('status').filter({hasText:'Reviews '+reviews}).waitFor()
        await inspect(Buffer.from('{"version":1}'))
        await panel.getByText(/Could not read this study file/).waitFor()
        assert.deepEqual(await guest(),before)
        await totals.filter({hasText:recovered}).waitFor()

        // Follow the ordinary dashboard audio route. A seek must generate
        // a real account checkpoint before returning to the profile.
        await click('Account dashboard')
        await checkTools()
        await press(recording)
        const slider = lesson.locator('#pod-seek')
        await slider.waitFor()
        const checkpoint = pushed(e=>e.type==='checkpoint' && e.sessionId==='B01-E01-S001' && e.offsetMs>0)
        await slider.fill('7.25')
        await checkpoint
        await press(lesson.locator('[data-control="back"]'))
        await recording.filter({hasText:'Resume audio'}).waitFor()
        await dashboard.getByRole('status').filter({hasText:'Account study · Synced'}).waitFor()
        assert.ok(await page.evaluate(()=>sessionStorage.getItem('aobane.study.active')==='1'))
        await page.reload()
        try {
          await dashboard.waitFor()
          await recording.waitFor()
          await recording.filter({hasText:'Resume audio'}).waitFor()
        } catch (error) {
          // This test runs exclusively against fixture data on example.test.
          console.error('Account reload',await page.evaluate(()=>({
            selected:!!sessionStorage.getItem('fixtureAccount'),
            launch:sessionStorage.getItem('aobane.study.active')==='1',
            dialogs:[...document.querySelectorAll('dialog')].map(d=>d.getAttribute('aria-label')),
            messages:[...document.querySelectorAll('[role=alert],[data-history-state]')].map(n=>n.textContent),
            verified:!!document.querySelector('[data-account-verified]'),
            auto:!!document.querySelector('[data-auto-study]')
          })),errors)
          throw error
        }
        assert.deepEqual(await page.evaluate(()=>window.testPrompts),[],'Reload opened a new sign-in prompt')
        await press(dashboard.getByRole('button',{name:'Learner profile',exact:true}))
        await page.locator(frame).waitFor({state:'detached'})
        await totals.filter({hasText:'Audio bookmarks 1'}).waitFor()
        assert.deepEqual(await guest(),before,'Account playback changed the guest journal')
        await click('Sign out')
      } else {
        // Expiry during a study write must close the player. Its queued
        // evidence belongs only to this login and cannot reach another user.
        if (phone) faults.rejectLogin = true
        else await page.evaluate(()=>{ window.expireStudySession = true })
        await badge.locator('[data-bd="text"]').click()
        await page.getByText(/Session ended/).waitFor()
        faults.rejectLogin = false
        await page.evaluate(()=>{ window.expireStudySession = false })
      }
      await page.getByText('This browser only',{exact:true}).waitFor()
      assert.equal(await totals.count(),0)
      assert.equal(await page.locator(frame).count(),0)
      assert.deepEqual(await guest(),before,'Account study changed guest progress')
      await click('Sign in')
      await page.locator('[data-account-verified]').waitFor()
      assert.equal(await page.getByLabel('Display name').inputValue(),'Fern')
      assert.equal(await page.getByRole('button',{name:'Study with account'}).count(),0)
      assert.equal(await totals.count(),0)
      await click('Check account progress')
      await totals.filter({hasText:/Sessions complete 0 · Reviews 0 · Attempts 0 · Audio bookmarks 0 · Cards due 0/}).waitFor()
      if (first) {
        // A cached account must never bypass fresh API authorization.
        faults.rejectResume = true
        await click('Account dashboard')
        await page.getByText(/Session ended/).waitFor()
        await page.getByRole('button',{name:'Sign in',exact:true}).waitFor()
        assert.equal(await page.locator(frame).count(),0)
        assert.equal(await totals.count(),0)
        faults.rejectResume = false
      } else await click('Sign out')
    } finally { await context.close() }
  }

  const {events,seed} = await original.pull({...partition,after:2,limit:64})
  if (phone) assert.equal(seed.reviewCount,legacy.history)
  else assert.equal(seed,undefined)
  assert.ok(events.every(e=>(e.sessionId===sessionId || e.sessionId==='B01-E01-S001') && !/^[0-9-]+$/.test(e.deviceId)))
  assert.ok(events.some(e=>e.type==='checkpoint' && e.sessionId==='B01-E01-S001' && e.offsetMs>0))
  assert.equal(new Set(events.map(e=>e.deviceId)).size,1)
  assert.ok(events.some(e=>e.type==='help' && e.source==='transcript' && e.turnId==='T001'))
  assert.ok(events.some(e=>e.type==='practice' && e.activityId==='A008' && e.turnId==='T002'))
  assert.deepEqual(events.filter(e=>e.type==='review').map(e=>[e.cardId,e.grade,e.stage]),[['R001',2,2]])
  assert.deepEqual(errors,[])
  console.log(phone ? 'Mobile WebKit to Chromium.' : 'Chromium to Chromium.', 'Account study passed. A fresh browser recovered the audio bookmark, practice turn and review schedule. Guest progress stayed separate.')
}
