import assert from 'node:assert/strict'
import {Replica} from '../platform/sync/replica.ts'
import {studyPage} from './account-page.mjs'

const scope = {learnerId:'first',language:'ja',courseId:'ja-aobane'}
const partition = {version:1,language:scope.language,courseId:scope.courseId,generation:1}
const sessionId = 'B01-E01-S009'
const day = 86400000

// Share only the simulated account. The two browsers never share cookies,
// IndexedDB, course snapshots or injected player state.
export async function checkAccountStudy({browser,serve,html,webOrigin,apiOrigin,legacy}) {
  const account = new Replica()
  const tickets = new Map()
  const connect = id=>account.connect(scope,id,new AbortController().signal)
  const original = connect('previous')
  const occurredAt = Date.now()-2*day
  const common = {version:1,language:scope.language,courseId:scope.courseId,revision:'previous',
    sessionId,deviceId:'previous',occurredAt}
  await original.push({...partition,after:0,events:[
    {...common,sequence:1,eventId:'previous:1',type:'review',cardId:'R001',grade:2,stage:1,dueAt:occurredAt+day},
    {...common,sequence:2,eventId:'previous:2',type:'practice',activityId:'A008',turnId:'T001'}
  ]})

  // Exercise the real bearer and ticket transport. Only the simulated
  // authorization service and the remote journal are test doubles.
  const sync = apiOrigin+'/api/v1/sync/'
  const headers = {'access-control-allow-origin':webOrigin,'access-control-allow-methods':'POST',
    'access-control-allow-headers':'authorization, content-type, x-learner-device-ticket'}
  let disconnected = false
  async function exchange(route) {
    const request = route.request()
    if (request.method()==='OPTIONS') return route.fulfill({status:204,headers})
    assert.equal(request.method(),'POST')
    assert.equal(await request.headerValue('authorization'),'Bearer first')
    const operation = request.url().slice(sync.length)
    const body = request.postDataJSON()
    const respond = json=>route.fulfill({headers,json})
    const registration = {...partition,learnerId:scope.learnerId,deviceId:body.deviceId}
    if (operation==='status') return respond({...partition,learnerId:scope.learnerId})
    if (operation==='challenge') return respond({...registration,challenge:'A'.repeat(64)})
    if (operation==='register') {
      const ticket = String(tickets.size+1).padStart(64,'0')
      tickets.set(ticket,connect(body.deviceId))
      return respond({...registration,ticket})
    }
    const server = tickets.get(await request.headerValue('x-learner-device-ticket'))
    assert.ok(server,'Missing registration')
    if (operation==='pull') return respond(await server.pull(body))
    assert.equal(operation,'push')
    if (disconnected) return route.abort('internetdisconnected')
    assert.ok(!Object.hasOwn(body,'seed'),'Study copied a guest baseline without permission')
    return respond(await server.push(body))
  }

  const errors = []
  const study = studyPage(html,'shared/boot.js?v=25')
  const frame = 'iframe[title="Account lesson"]'
  for (const first of [true,false]) {
    const context = await browser.newContext({serviceWorkers:'block',reducedMotion:'reduce',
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
      const click = name=>page.getByRole('button',{name,exact:true}).click()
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
        assert.deepEqual(await page.evaluate(()=>indexedDB.databases()),[])
        assert.deepEqual(await page.evaluate(()=>({...localStorage})),{'aobane.story.v1':JSON.stringify(legacy)})
      }
      await page.goto(webOrigin+'/')
      await click('Learner profile')
      const before = await guest()
      if (first) assert.equal(before.source.baseline.reviewCount,legacy.history)
      await click('Sign in')
      await click('Check account progress')
      const totals = page.locator('[data-account-progress]')
      await totals.filter({hasText:first ? /Reviews 1 .*Cards due 1/ : /Reviews 2 .*Cards due 0/}).waitFor()
      await click('Study with account')
      const lesson = page.frameLocator(frame)
      const badge = lesson.locator('studio-badge')
      const turn = n=>badge.locator('.lesson > .label').filter({hasText:'Turn '+n+'/2'}).waitFor()
      await turn(first ? 1 : 2)
      assert.equal(await lesson.locator('#learning-shell[data-account-study]').getAttribute('data-identity'),null)
      if (first) {
        await badge.locator('[data-bd="text"]').click()
        const moved = pushed(e=>e.type==='practice' && e.turnId==='T002')
        await badge.locator('[data-bd="reply"]').click()
        await turn(2)
        await moved
        await back()
        await click('Review account cards')
        const review = lesson.locator('studio-review')
        await review.getByRole('button',{name:'Reveal answer'}).click()
        disconnected = true
        await review.getByRole('button',{name:/^Good/}).click()
        await review.getByText('All caught up',{exact:true}).waitFor()
        await page.getByRole('dialog',{name:'Account study'}).getByRole('status')
          .filter({hasText:/Sync paused · 1 queued/}).waitFor()
        const rated = pushed(e=>e.type==='review')
        disconnected = false
        await page.evaluate(()=>window.dispatchEvent(new Event('online')))
        await rated
        await back()
        await totals.filter({hasText:/Reviews 2 .*Cards due 0/}).waitFor()
        await click('Sign out')
      } else {
        // Expiry during a study write must close the player. Its queued
        // evidence belongs only to this login and cannot reach another user.
        await page.evaluate(()=>{ window.expireStudySession = true })
        await badge.locator('[data-bd="text"]').click()
        await page.getByText(/Session ended/).waitFor()
        await page.evaluate(()=>{ window.expireStudySession = false })
      }
      await page.getByText('This browser only',{exact:true}).waitFor()
      assert.equal(await totals.count(),0)
      assert.equal(await page.locator(frame).count(),0)
      assert.deepEqual(await guest(),before,'Account study changed guest progress')
      await click('Sign in')
      await page.locator('[data-guest-preview]').waitFor()
      assert.equal(await page.getByLabel('Display name').inputValue(),'Fern')
      assert.equal(await page.getByRole('button',{name:'Study with account'}).count(),0)
      assert.equal(await totals.count(),0)
      await click('Sign out')
    } finally { await context.close() }
  }

  const {events,seed} = await original.pull({...partition,after:2,limit:64})
  assert.equal(seed,undefined)
  assert.ok(events.every(e=>e.sessionId===sessionId && !/^[0-9-]+$/.test(e.deviceId)))
  assert.equal(new Set(events.map(e=>e.deviceId)).size,1)
  assert.ok(events.some(e=>e.type==='help' && e.source==='transcript' && e.turnId==='T001'))
  assert.ok(events.some(e=>e.type==='practice' && e.activityId==='A008' && e.turnId==='T002'))
  assert.deepEqual(events.filter(e=>e.type==='review').map(e=>[e.cardId,e.grade,e.stage]),[['R001',2,2]])
  assert.deepEqual(errors,[])
  console.log('Account study passed. A fresh browser recovered the new practice turn and review schedule. Guest progress stayed separate.')
}
