// Windows LocalDB rehearsal. The .NET test owns the ephemeral loopback host,
// signs short-lived test sessions and pipes them to this process only.
import assert from 'node:assert/strict'
import {build} from 'esbuild'
import {chromium} from 'playwright'
import {courseRevision} from '../../tools/course-revision.mjs'
import {text} from 'node:stream/consumers'

let config
try { config = JSON.parse((await text(process.stdin)).trim()) }
catch { throw Error('Invalid test session input') }
const {origin,learnerId,otherId} = config
assert.ok(/^http:\/\/127\.0\.0\.1:[1-9]\d{0,4}$/.test(origin) && new URL(origin).origin===origin)
assert.ok(learnerId && otherId && learnerId!==otherId)
const revision = await courseRevision()
const partition = {version:1,language:'ja',courseId:'ja-aobane',generation:1}
const sessionId = 'B01-E01-S009'
const early = 1800000000000, late = early+60000
const {outputFiles} = await build({
  stdin:{resolveDir:process.cwd(),contents:`
    export {default as Learning} from './web/shared/platform.js'
    export {openGuestStore} from './platform/guest-store.ts'
    export {activityStore} from './platform/sync/activity-store.ts'
    export {openActivity} from './platform/sync/activity.ts'
    export {SyncError} from './platform/sync/protocol.ts'
    export {localSync} from './infra/api/local-sync.ts'
  `},
  bundle:true,write:false,globalName:'Test',format:'iife'
})
const browser = await chromium.launch()
let unexpected = 0

async function profile() {
  const context = await browser.newContext({serviceWorkers:'block'})
  await context.route('**/*',route=>{
    const request = route.request(), url = new URL(request.url())
    if (url.origin===origin && !url.search && !url.hash &&
        ((request.method()==='GET' && url.pathname==='/') ||
         (request.method()==='POST' && /^\/v1\/sync\/(register|push|pull|retire)$/.test(url.pathname))))
      return route.continue()
    unexpected++
    return route.abort()
  })
  await context.routeWebSocket('**/*',socket=>{ unexpected++; return socket.close() })
  const page = await context.newPage()
  await page.goto(origin)
  return page
}

async function signIn(page,name,device,{owner=learnerId,generation=1,interrupt=false}={}) {
  await page.addScriptTag({content:outputFiles[0].text})
  await page.evaluate(async ({partition,owner,device,token,interrupt})=>{
    const {language,courseId,generation} = partition
    const scope = {language,courseId,learnerId:owner}
    const login = window.login = new AbortController()
    const session = login.signal
    const remote = Test.localSync(owner,device,token,session)
    await remote.register(partition)
    window.cursors = []
    const transport = {...remote,async push(batch) {
      window.cursors.push(batch.after)
      const reply = await remote.push(batch)
      window.reply = reply
      // The SQL transaction completed. Lose the reply before Device sees it.
      if (interrupt) throw new Test.SyncError('offline')
      return reply
    }}
    const options = {scope,device,generation,transport,session,schedule:Test.Learning.nextReview}
    window.client = await Test.openActivity(options)
    window.reopen = ()=>Test.openActivity(options)
    window.register = ()=>remote.register(partition)
    window.retire = ()=>remote.retire(partition)
  },{partition:{...partition,generation},owner,device,token:config[name],interrupt})
}

// Feed the existing guest writer the same snapshot and actions as the lesson.
async function grade(page,device,when,legacy=false) {
  await page.clock.setFixedTime(when)
  return page.evaluate(async ({device,legacy,sessionId,revision})=>{
    const course = {id:'ja-aobane',language:'ja',revision}
    const save = Test.Learning.progress(course)
    const state = save.load(()=>({
      current:0,sessions:[{done:legacy}],history:legacy?4:0,
      guestMirror:{id:device,revision:1,sequence:0},
      cards:{slot:{stage:legacy?1:0,at:legacy?123:0}},
      progressIds:{version:2,tracks:['core'],scenes:{0:'B01-E01-S001'},arrivals:{},
        audio:{badge:sessionId},cards:{slot:[sessionId,'R001']}}
    }))
    if (localStorage.getItem(save.key)===null) localStorage.setItem(save.key,JSON.stringify(state))
    const guest = await Test.openGuestStore(save,course)
    try {
      state.history++
      state.cards.slot = Test.Learning.nextReview(state.cards.slot.stage,2)
      const actions = [{type:'review',slot:'slot',grade:2}]
      if (legacy) {
        state.audioLessons = {badge:{chapterId:'C02',cueId:'Q001',cueOffset:.75,position:6,delivery:'practice'}}
        actions.push({sessionId,type:'attempt',skillId:'speak',activityId:'A008',turnId:'T002',outcome:'supported'})
      }
      if (!guest.save(state,actions)) throw Error('Guest save failed')
      return await guest.syncSource()
    } finally { await guest.close() }
  },{device,legacy,sessionId,revision})
}

async function guestData(page) {
  const {origins} = await page.context().storageState({indexedDB:true})
  return origins.map(o=>({...o,indexedDB:o.indexedDB.filter(db=>db.name.endsWith('.guest'))}))
}

async function recover(page) {
  return page.evaluate(async ()=>{
    await client.sync()
    const p = client.progress()
    return {status:client.status,pending:client.pending,count:p.reviewCount,
      completed:[...p.completed],cards:[...p.cards.values()],history:p.history}
  })
}

async function checkRetiredOnRestart(page,learnerId,device,token,confirmed) {
  await page.addScriptTag({content:outputFiles[0].text})
  const cold = await page.evaluate(async ({learnerId,device,token,partition})=>{
    const {courseId,language} = partition
    const store = Test.activityStore({learnerId,courseId,language},device)
    const before = await store.read()
    const remote = Test.localSync(learnerId,device,token,new AbortController().signal)
    const issue = await remote.register(partition).then(()=>'accepted',error=>error.issue)
    const {value} = await store.read()
    return [before.value.confirmed.size,issue,value.retired,value.confirmed.size,value.queue.size,value.seed]
  },{learnerId,device,token,partition})
  assert.deepEqual(cold,[confirmed,'deleted',true,0,0,undefined])
}

async function checkStudyReset() {
  const empty = {status:'synced',pending:0,count:0,completed:[],cards:[],history:[]}
  const owner = otherId
  const phone = await profile(), sleeping = await profile()
  await signIn(phone,'other','11-22',{owner})
  assert.deepEqual(await recover(phone),empty)
  const original = await grade(phone,'11-22',early,true)
  await phone.evaluate(source=>client.copy(source),original)
  await signIn(sleeping,'sleeping','33-44',{owner})
  const before = await recover(sleeping)
  assert.equal(before.count,5)
  assert.equal(before.history.length,3)
  await sleeping.reload()

  await phone.evaluate(()=>client.setOnline(false))
  const queued = await grade(phone,'11-22',late)
  await phone.evaluate(source=>client.copy(source),queued)
  assert.equal(await phone.evaluate(()=>client.pending),1)
  const guest = await guestData(phone)

  // Only the Node fixture has this key. Neither the browser nor a posted
  // identifier chooses the account to reset.
  const resetFern = headers=>fetch(origin+'/fixture/reset-fern',{
    method:'POST',redirect:'error',signal:AbortSignal.timeout(30000),headers
  })
  assert.equal((await resetFern({})).status,401)
  const reset = await resetFern({'X-Fixture-Reset':config.resetKey})
  assert.equal(reset.status,200)
  const {generation} = await reset.json()
  assert.equal(generation,2)
  const retired = await phone.evaluate(async ()=>{
    await client.setOnline(true)
    const issue = await reopen().then(()=>'accepted',error=>error.issue)
    return [client.status,client.pending,issue]
  })
  assert.deepEqual(retired,['deleted',0,'deleted'])
  assert.deepEqual(await guestData(phone),guest)
  await checkRetiredOnRestart(sleeping,owner,'33-44',config.sleeping,3)

  const fresh = await profile(), peer = await profile()
  await signIn(fresh,'fresh','77-88',{owner,generation})
  assert.deepEqual(await recover(fresh),empty)
  const gradeAfterReset = await grade(fresh,'77-88',late+60000)
  await fresh.evaluate(source=>client.copy(source),gradeAfterReset)
  const after = await recover(fresh)
  assert.equal(after.count,1)
  assert.deepEqual(after.history,gradeAfterReset.events.map(event=>({...event,learnerId:owner})))
  await signIn(peer,'peer','99-00',{owner,generation})
  assert.deepEqual(await recover(peer),after)
  console.log('SQL browser reset passed. Two retired devices, intact guest save and one new grade on both fresh devices.')
}

try {
  const phone = await profile(), laptop = await profile()
  await signIn(phone,'phone','11-22',{interrupt:true})
  await phone.evaluate(()=>client.setOnline(false))
  const first = await grade(phone,'11-22',early,true)
  const original = await guestData(phone)
  await phone.evaluate(source=>client.copy(source),first)
  assert.equal(await phone.evaluate(()=>client.pending),4) // three events and a baseline
  await signIn(laptop,'laptop','33-44')
  const second = await grade(laptop,'33-44',late)
  const laptopSave = await guestData(laptop)
  await laptop.evaluate(source=>client.copy(source),second)
  assert.equal((await recover(laptop)).count,1)

  const lost = await phone.evaluate(async ()=>{
    await client.setOnline(true)
    const result = {cursors,reply:window.reply,issue:client.issue,pending:client.pending}
    login.abort() // stop automatic retry before reloading the tab
    return result
  })
  assert.deepEqual(lost.cursors,[0,1])
  assert.equal(lost.issue,'offline')
  assert.equal(lost.pending,4)
  assert.equal(lost.reply.seedKey,first.key)
  await phone.reload()
  await signIn(phone,'phone','11-22')
  assert.equal(await phone.evaluate(()=>client.pending),4)
  const shared = await recover(phone)
  assert.deepEqual(await phone.evaluate(()=>window.reply),lost.reply)
  assert.equal(shared.status,'synced')
  assert.equal(shared.pending,0)
  assert.equal(shared.count,6)
  assert.deepEqual(shared.completed,['B01-E01-S001'])
  assert.deepEqual(shared.cards,[{sessionId,cardId:'R001',stage:3,dueAt:late+7*86400000}])
  assert.deepEqual(shared.history,[...first.events,...second.events].map(e=>({...e,learnerId})))
  await phone.evaluate(source=>client.copy(source),first)
  assert.deepEqual(await recover(laptop),shared)
  assert.deepEqual(await guestData(phone),original)
  assert.deepEqual(await guestData(laptop),laptopSave)

  // Another session on this device shuts down with a local copy and learns
  // about retirement only when the next sign-in is rejected.
  const sleeping = await profile()
  await signIn(sleeping,'phone','11-22')
  assert.deepEqual(await recover(sleeping),shared)
  await sleeping.reload()
  await phone.evaluate(()=>client.setOnline(false))
  const pending = await grade(phone,'11-22',late+60000)
  const lastSave = await guestData(phone)
  await phone.evaluate(source=>client.copy(source),pending)
  assert.equal(await phone.evaluate(()=>client.pending),1)
  const retired = await phone.evaluate(async ()=>{
    await retire()
    await client.setOnline(true)
    const issue = action=>action().then(()=>'accepted',error=>error.issue)
    return [client.status,client.pending,await issue(register),await issue(reopen)]
  })
  assert.deepEqual(retired,['deleted',0,'deleted','deleted'])
  assert.deepEqual(await guestData(phone),lastSave)
  await checkRetiredOnRestart(sleeping,learnerId,'11-22',config.phone,4)
  const replacement = await profile()
  await signIn(replacement,'replacement','55-66')
  assert.equal(await replacement.evaluate(()=>client.progress().history.length),0)
  assert.deepEqual(await recover(replacement),shared)
  await checkStudyReset()
  assert.deepEqual(await recover(replacement),shared)
  assert.deepEqual(await guestData(phone),lastSave)
  assert.equal(unexpected,0)
  console.log('SQL browser sync passed. Four events, one baseline, unchanged receipts, six reviews, replacement recovery and device retirement.')
} finally { await browser.close() }
