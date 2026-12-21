// Independent browser processes, sharing only a test replica in Node. Never
// publish the injected client, bindings or test accounts to either studio.
import assert from 'node:assert/strict'
import {mkdtemp,rm} from 'node:fs/promises'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {build} from 'esbuild'
import {chromium} from 'playwright'
import {Replica} from '../../platform/sync/replica.ts'
import {SyncError} from '../../platform/sync/protocol.ts'
import {bundledFiles,origin} from '../../tools/serve-bundled.mjs'

const scope = {learnerId:'test:river',language:'ja',courseId:'ja-aobane'}
const sessionId = 'B01-E01-S009'
const day = 86400000
// Start at the second turn exercise with one ungraded card. All graded
// activity comes from the real lesson, never a test-generated event.
const legacy = {
  current:0, tracks:[0,3,6,9], sessions:Array.from({length:15},()=>({})),
  arrivals:{'B01-09':{step:7,inProgress:true,read:'First try',listen:'Transcript used',attempt:{
    rounds:Array.from({length:8},(_,i)=>({misses:[],turn:0,correct:i<7,text:i>=3 && i<7}))
  }}},
  cards:{'intro-8-0':{stage:0,at:0}}, history:0
}

async function study(page,when,practice) {
  if (practice) {
    await page.goto(origin+'/?lesson=B01-09')
    const badge = page.locator('studio-badge')
    const action = name=>badge.locator('[data-bd="'+name+'"]').click()
    const label = badge.locator('.lesson > .label')
    await label.filter({hasText:'Turn 1/2'}).waitFor()
    await action('text')
    await action('reply')
    await label.filter({hasText:'Turn 2/2'}).waitFor()
    await badge.locator('#bd-audio').filter({hasText:'Your turn.'}).waitFor()
    await action('check')
    await action('supported')
    await label.filter({hasText:'9 of 15'}).waitFor()
  }
  await page.locator('#nav [data-page="review"]').click()
  const review = page.locator('studio-review')
  await review.getByRole('button',{name:'Reveal answer'}).click()
  await page.clock.setFixedTime(when)
  await review.getByRole('button',{name:/^Good/}).click()
  await review.getByText('All caught up',{exact:true}).waitFor()
}

async function guest(context) {
  const {origins} = await context.storageState({indexedDB:true})
  return origins.map(entry=>({...entry,indexedDB:entry.indexedDB.filter(db=>db.name.endsWith('.guest'))}))
}

export async function checkActivity(root) {
  const {outputFiles} = await build({
    stdin:{contents:"export {openActivity} from './platform/sync/activity.ts'; export {SyncError} from './platform/sync/protocol.ts'",
      resolveDir:process.cwd()},
    bundle:true,write:false,globalName:'ActivityTest',format:'iife'
  })
  const folder = await mkdtemp(join(tmpdir(),'learner-activity-'))
  const replica = new Replica()
  const errors = [], receipts = [], contexts = new Set()
  const files = bundledFiles(()=>root,errors)
  let lost = false

  async function open(name,when) {
    const context = await chromium.launchPersistentContext(join(folder,name),{
      executablePath:process.env.CHROMIUM_PATH,reducedMotion:'reduce',serviceWorkers:'block'
    })
    contexts.add(context)
    context.setDefaultTimeout(15000)
    context.on('weberror',error=>errors.push(error.error().message))
    await context.route(files.url,files.handle)
    await context.routeWebSocket('**/*',socket=>{
      errors.push('Unexpected WebSocket')
      return socket.close()
    })
    const page = context.pages()[0] ?? await context.newPage()
    if (when) await page.addInitScript(value=>{
      if (location.origin===value.origin && !localStorage.getItem('aobane.story.v1'))
        localStorage.setItem('aobane.story.v1',JSON.stringify(value.legacy))
    },{origin,legacy})
    await page.goto(origin+'/')
    await page.locator('studio-learn #session-title').waitFor()
    await page.evaluate(()=>progressStore.flush())
    if (when) await study(page,when,name==='phone')
    // A replacement device has no guest journal to preview or import.
    const source = name==='replacement' ? undefined : await page.evaluate(async ()=>{
      await progressStore.flush()
      return progressStore.syncSource()
    })
    const before = await guest(context)
    const device = source ? source.key.split(':')[1] : 'replacement'
    const login = new AbortController()
    const server = replica.connect(scope,device,login.signal)
    await page.exposeBinding('exchange',async (_,method,request)=>{
      try {
        if (method==='pull') return {result:await server.pull(request)}
        assert.equal(method,'push')
        const result = await server.push(request)
        receipts.push({device,result})
        if (name==='phone' && !lost) {
          lost = true
          return {issue:'offline'}
        }
        return {result}
      } catch (error) {
        if (error instanceof SyncError) return {issue:error.issue}
        throw error
      }
    })
    await page.addScriptTag({content:outputFiles[0].text})
    await page.evaluate(async config=>{
      const send = method=>async request=>{
        const {issue,result} = await window.exchange(method,request)
        if (issue) throw new ActivityTest.SyncError(issue)
        return result
      }
      window.login = new AbortController()
      window.activity = await ActivityTest.openActivity({...config,session:window.login.signal,
        schedule:Learning.nextReview,transport:{learnerId:config.scope.learnerId,push:send('push'),pull:send('pull')}})
    },{scope,device,generation:replica.generation(scope)})
    return {
      source,device,page,
      copy:()=>page.evaluate(async ()=>window.activity.copy(await progressStore.syncSource())),
      async recover() {
        return page.evaluate(async ()=>{
          const client = window.activity
          await client.sync()
          const {history,cards,reviewCount} = client.progress()
          return {status:client.status,pending:client.pending,history,cards:[...cards.values()],reviewCount}
        })
      },
      async close() {
        assert.deepEqual(await guest(context),before,'Activity sync changed the guest save or outbox')
        login.abort()
        await context.close()
        contexts.delete(context)
      }
    }
  }

  try {
    const early = Date.now(), late = early + 60000
    const phone = await open('phone',early)
    await phone.page.evaluate(()=>window.activity.setOnline(false))
    await phone.copy()
    assert.equal(receipts.length,0)
    const laptop = await open('laptop',late)
    assert.notEqual(phone.device,laptop.device)
    await laptop.copy()
    const first = await laptop.recover()
    assert.equal(first.reviewCount,1)
    assert.deepEqual(first.cards,[{sessionId,cardId:'R001',stage:1,dueAt:late+day}])

    // The earlier grade arrives second. Stop the login before backoff can
    // retry and exit Chromium with a committed but unacknowledged upload.
    const pending = await phone.page.evaluate(async ()=>{
      const client = window.activity
      await client.setOnline(true)
      const state = [client.issue,client.pending]
      window.login.abort()
      return state
    })
    assert.ok(lost)
    assert.deepEqual(pending,['offline',phone.source.events.length])
    await phone.close()
    const restarted = await open('phone')
    assert.equal(restarted.device,phone.device)
    assert.equal(await restarted.page.evaluate(()=>window.activity.pending),pending[1])
    const recovered = await restarted.recover()
    assert.deepEqual(receipts.map(r=>r.device),[laptop.device,phone.device,phone.device])
    assert.deepEqual(receipts[2],receipts[1],'A retry changed an original receipt')
    assert.equal(recovered.status,'synced')
    assert.equal(recovered.pending,0)
    assert.equal(recovered.reviewCount,2)
    assert.deepEqual(recovered.cards,[{sessionId,cardId:'R001',stage:2,dueAt:late+3*day}])
    const history = recovered.history
    assert.ok(history.some(e=>e.type==='help' && e.source==='transcript' && e.turnId==='T001'))
    assert.ok(history.some(e=>e.type==='attempt' && e.outcome==='supported' && e.turnId==='T002'))
    assert.deepEqual(history.filter(e=>e.type==='review').map(e=>[e.deviceId,e.grade,e.dueAt]),
      [[phone.device,2,early+day],[laptop.device,2,late+day]])
    assert.deepEqual(history.map(e=>e.eventId).sort(),
      [...phone.source.events,...laptop.source.events].map(e=>e.eventId).sort())
    assert.deepEqual(await laptop.recover(),recovered)
    const replacement = await open('replacement')
    assert.equal(await replacement.page.evaluate(()=>window.activity.progress().history.length),0)
    assert.deepEqual(await replacement.recover(),recovered)
    for (const profile of [restarted,laptop,replacement]) await profile.close()
    assert.deepEqual(errors,[])
    console.log('Independent Chromium profiles passed. Real lesson help, attempts and two grades survived a lost reply and restart. A fresh browser recovered the same history and review date.')
  } finally {
    await Promise.allSettled([...contexts].map(context=>context.close()))
    await rm(folder,{recursive:true,force:true})
  }
}
