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
    export {showHistory} from './platform/sync/history.ts'
    export {capture} from './platform/dictionary/capture.ts'
    export {readWords,annotate} from './platform/dictionary/notebook.ts'
    export {localSync} from './infra/api/local-sync.ts'
    export {deviceKey} from './infra/api/sync-key.ts'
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
         (request.method()==='POST' && /^\/v1\/sync\/(status|challenge|register|push|pull|retire|words)$/.test(url.pathname))))
      return route.continue()
    unexpected++
    return route.abort()
  })
  await context.routeWebSocket('**/*',socket=>{ unexpected++; return socket.close() })
  const page = await context.newPage()
  await page.goto(origin)
  return page
}

// Two tabs can race to initialise the same device. Only the public key
// leaves the page, and neither registration can replace the other key.
async function checkKeyRace(page) {
  const sibling = await page.context().newPage()
  await sibling.goto(origin)
  async function create(tab) {
    await tab.addScriptTag({content:outputFiles[0].text})
    return tab.evaluate(async index=>{
      const key = await Test.deviceKey(index)
      if (key.privateKey.extractable) throw Error('Extractable device key')
      const spki = await crypto.subtle.exportKey('spki',key.publicKey)
      return btoa(String.fromCharCode(...new Uint8Array(spki)))
    },[learnerId,partition.language,partition.courseId,'11-22'])
  }
  const [a,b] = await Promise.all([create(page),create(sibling)])
  assert.equal(a,b)
  await sibling.close()
  await page.reload()
}

async function checkWrongDeviceKey() {
  const page = await profile()
  await page.addScriptTag({content:outputFiles[0].text})
  const issues = await page.evaluate(async ({owner,token,partition})=>{
    const remote = Test.localSync(owner,'11-22',token,new AbortController().signal)
    const issue = action=>action.then(()=>'accepted',error=>error.issue)
    return [await issue(remote.register(partition)),await issue(remote.pull({...partition,after:0,limit:1}))]
  },{owner:learnerId,token:config.phone,partition})
  assert.deepEqual(issues,['invalid','invalid'])
  await page.context().close()
}

async function signIn(page,name,device,{owner=learnerId,fresh=false,expectedGeneration=1,interrupt=false,words=false}={}) {
  await page.addScriptTag({content:outputFiles[0].text})
  const current = await page.evaluate(async ({partition,owner,device,token,interrupt,fresh,words})=>{
    const {version,language,courseId} = partition
    const scope = {language,courseId,learnerId:owner}
    const login = window.login = new AbortController()
    const session = login.signal
    const remote = Test.localSync(owner,device,token,session)
    // Existing devices always send their original generation. Only a new
    // browser without pending work asks the service where to start.
    if (fresh) partition.generation = await remote.status({version,language,courseId})
    const {generation} = partition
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
    const options = {scope,device,generation,transport,session,schedule:Test.Learning.nextReview,
      ...(words ? {words:remote.words} : {})}
    window.client = await Test.openActivity(options)
    window.reopen = ()=>Test.openActivity(options)
    window.register = ()=>remote.register(partition)
    window.retire = ()=>remote.retire(partition)
    return generation
  },{partition,owner,device,token:config[name],interrupt,fresh,words})
  assert.equal(current,expectedGeneration)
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
  // Read only guest stores. Playwright storageState would try to serialise
  // every origin database, including the non-extractable device key.
  return page.evaluate(async ()=>{
    const read = request=>new Promise((resolve,reject)=>{
      request.onsuccess = ()=>resolve(request.result)
      request.onerror = ()=>reject(request.error)
    })
    const guests = (await indexedDB.databases()).filter(d=>d.name.endsWith('.guest'))
    if (guests.length!==1) throw Error('Expected one guest database')
    const db = await read(indexedDB.open(guests[0].name))
    try {
      const names = [...db.objectStoreNames]
      const tx = db.transaction(names,'readonly')
      const records = await Promise.all(names.map(async name=>{
        const store = tx.objectStore(name)
        return [name,...await Promise.all([read(store.getAllKeys()),read(store.getAll())])]
      }))
      return {records,local:{...localStorage}}
    } finally { db.close() }
  })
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

// Expire the SQL tickets without advancing the login clock or exposing
// any test controller credential to the browser.
async function expireTickets() {
  const result = await fetch(origin+'/fixture/expire-tickets',{
    method:'POST',redirect:'error',signal:AbortSignal.timeout(30000),
    headers:{'X-Fixture-Reset':config.resetKey}
  })
  assert.equal(result.status,204)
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
  await expireTickets()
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
  await signIn(fresh,'fresh','77-88',{owner,fresh:true,expectedGeneration:2})
  assert.deepEqual(await recover(fresh),empty)
  const gradeAfterReset = await grade(fresh,'77-88',late+60000)
  await fresh.evaluate(source=>client.copy(source),gradeAfterReset)
  const after = await recover(fresh)
  assert.equal(after.count,1)
  assert.deepEqual(after.history,gradeAfterReset.events.map(event=>({...event,learnerId:owner})))
  await signIn(peer,'peer','99-00',{owner,fresh:true,expectedGeneration:2})
  assert.deepEqual(await recover(peer),after)
  console.log('SQL browser reset passed. Two retired devices, intact guest save and one new grade on both fresh devices.')
}

// Two browsers have the same starting cursor, disconnected edits and
// clocks 15 minutes apart. A synthetic active interval accompanies each
// real guest grade so a duplicate can be detected in the time projection.
async function checkWords() {
  const phone = await profile(), laptop = await profile()
  await signIn(phone,'phone','91-92',{words:true})
  await signIn(laptop,'laptop','93-94',{words:true})
  await phone.evaluate(async ()=>{
    await client.setOnline(false)
    const word = {text:'こんにちは',kana:'こんにちは',roman:'konnichiwa',meaning:'Hello',
      role:'phrase',label:'Expression',note:'Write は.',usage:'A daytime greeting.'}
    const source = {course:'ja-aobane',track:'Aobane',title:'Meet Ren',example:'こんにちは。',translation:'Hello.'}
    // Fill multiple upload batches and download pages using all three source shapes.
    for (let i=0;i<17;i++) {
      Test.capture(client.words,'ja',{word,savedAt:100+i,source:{...source,session:'B01-E01-S001',
        lesson:'B01-E01-S001',kind:i%2?'practice':'transcript',model:'hello'+i,slot:0}})
    }
    Test.capture(client.words,'ja',{word,savedAt:118,source:{...source,kind:'reference',reference:'greetings'}})
    const [item] = Test.readWords(client.words,'ja').words
    Test.annotate(client.words,'ja',item,'Afternoon','travel, station',false)
    await client.setOnline(true)
  })
  assert.deepEqual(await phone.evaluate(()=>[client.pending,client.wordStatus]),[0,''])
  async function read(page) {
    return page.evaluate(async ()=>{
      await client.sync()
      const {words,damaged} = Test.readWords(client.words,'ja')
      const [entry] = words
      return [client.pending,client.wordStatus,damaged,words.length,entry?.encounters.length,
        entry?.personal.notes,entry?.personal.tags,entry?.archived]
    })
  }
  assert.deepEqual(await read(laptop),[0,'',false,1,18,'Afternoon',['travel','station'],false])
  await laptop.evaluate(async ()=>{
    const [entry] = Test.readWords(client.words,'ja').words
    Test.annotate(client.words,'ja',entry,'Midday','travel',true)
    await client.sync()
  })
  assert.deepEqual(await read(phone),[0,'',false,1,18,'Midday',['travel'],true])
  console.log('SQL notebook sync passed. Offline notes, 18 examples, tags and archive crossed browsers.')
}

async function checkConcurrentStudy() {
  const owner = config.concurrentId
  const phone = await profile(), laptop = await profile()
  const ahead = early+15*60000
  async function queue(page,device,when,durationMs) {
    await signIn(page,'current',device,{owner})
    await page.evaluate(()=>client.setOnline(false))
    const source = await grade(page,device,when)
    const [event] = source.events
    assert.equal(event.type,'review')
    const {version,language,courseId,learnerId,deviceId,occurredAt,revision,sessionId} = event
    source.events.push({version,language,courseId,learnerId,deviceId,occurredAt,revision,sessionId,
      eventId:deviceId+':2',sequence:2,type:'active',durationMs})
    await page.evaluate(data=>client.copy(data),source)
    assert.deepEqual(await page.evaluate(()=>[client.status,client.pending]),['queued',2])
  }
  await Promise.all([queue(phone,'16-17',ahead,30000),queue(laptop,'18-19',early,60000)])

  // Send a genuinely expired login to the Function. Device proof is
  // still valid. The rejection must retain both records for re-sign-in.
  await phone.route(origin+'/v1/sync/push',route=>route.continue({
    headers:{...route.request().headers(),authorization:'Bearer '+config.expired}
  }),{times:1})
  await phone.evaluate(()=>client.setOnline(true))
  assert.deepEqual(await phone.evaluate(()=>[client.status,client.pending]),['expired',2])
  await phone.reload()
  await signIn(phone,'current','16-17',{owner,interrupt:true})
  assert.equal(await phone.evaluate(()=>client.pending),2)
  const [lost] = await Promise.all([
    phone.evaluate(async ()=>{
      await client.sync()
      const state = [client.issue,client.pending,window.reply?.receipts.length]
      login.abort()
      return state
    }),
    laptop.evaluate(()=>client.setOnline(true))
  ])
  assert.deepEqual(lost,['offline',2,2])
  await phone.reload()
  await signIn(phone,'current','16-17',{owner})
  const expected = await recover(phone)
  assert.equal(expected.status,'synced')
  assert.equal(expected.pending,0)
  assert.equal(expected.count,2)
  assert.equal(expected.history.length,4)
  assert.equal(expected.cards[0].dueAt,ahead+3*86400000)
  const fresh = await profile()
  await signIn(fresh,'current','21-22',{owner,fresh:true})
  for (const page of [phone,laptop,fresh]) {
    assert.deepEqual(await recover(page),expected)
    assert.equal(await page.evaluate(()=>client.progress().activeMs),90000)
    await page.context().close()
  }
  console.log('SQL concurrent study passed. Expired sign-in, 15 minute skew, lost reply, two grades, one due date and exactly 90 seconds on three devices.')
}

// The real HTTPS client runs unmodified. Intercept the reserved test
// origin and forward only journal calls to the disposable local Function.
async function checkAccountHistory() {
  let pushes = 0, attempts = 0, unavailable = true, disconnected = false
  let lastAck
  const makeTab = async ()=>{
    const page = await profile()
    page.setDefaultTimeout(8000)
    await page.route('https://history.example.test/api/v1/sync/*',async route=>{
      const req = route.request()
      const op = new URL(req.url()).pathname.split('/').at(-1)
      const headers = {'access-control-allow-origin':origin,'access-control-allow-methods':'POST',
        'access-control-allow-headers':'authorization, content-type, x-learner-device-ticket'}
      if (req.method()==='OPTIONS') return route.fulfill({status:204,headers})
      const auth = await req.headerValue('authorization')
      if (req.method()!=='POST' || !['status','challenge','register','pull','push'].includes(op) ||
          auth!=='Bearer '+config.preview || await req.headerValue('cookie')) {
        unexpected++
        return route.abort()
      }
      if (op==='push') attempts++
      if (disconnected || (op==='push' && unavailable))
        return route.fulfill({status:503,headers,json:{issue:'offline'}})
      if (op==='push') pushes++
      const ticket = await req.headerValue('x-learner-device-ticket')
      const reply = await fetch(origin+'/v1/sync/'+op,{
        method:'POST',redirect:'error',body:req.postDataBuffer(),
        headers:{'content-type':'application/json',authorization:auth,...(ticket?{'x-learner-device-ticket':ticket}:{})}
      })
      const body = await reply.text()
      if (op==='push' && reply.ok) lastAck = JSON.parse(body)
      await route.fulfill({status:reply.status,headers,contentType:'application/json',body})
    })
    await page.addScriptTag({content:outputFiles[0].text})
    return page
  }
  async function connect(page,source) {
    await page.evaluate(async ({token,learnerId,source})=>{
      window.Learning = Test.Learning
      window.source = source
      window.login = new AbortController()
      const identity = {apiOrigin:'https://history.example.test',session:login.signal,token:async()=>token}
      const host = document.body.appendChild(document.createElement('section'))
      await Test.showHistory(host,identity,learnerId,{syncSource:async()=>window.source})
    },{token:config.preview,learnerId:config.previewId,source})
    return page.locator('[data-account-progress]')
  }
  const first = await makeTab()
  const source = await grade(first,'71-81',early,true)
  const summary = await connect(first,source)
  const click = name=>first.getByRole('button',{name,exact:true}).click()
  assert.match(await summary.innerText(),/Sessions complete 0 · Reviews 0/)
  await click('Preview guest activity')
  assert.match(await first.locator('[data-history-preview]').innerText(),/Sessions complete 1 · Reviews 5/)
  await click('Cancel')
  assert.equal(attempts,0)
  await click('Preview guest activity')
  const updated = await grade(first,'71-81',late)
  await first.evaluate(next=>{ window.source = next },updated)
  const before = await guestData(first)
  await click('Copy guest activity')
  await first.getByText(/The guest save changed/).waitFor()
  assert.equal(attempts,0)
  const state = first.locator('[data-history-state]')
  assert.match(await state.innerText(),/Synced · Last successful sync/)
  await click('Preview guest activity')
  await click('Copy guest activity')
  await first.getByText(/Sync paused · 5 queued/).waitFor()
  assert.equal(pushes,0)
  assert.deepEqual(await guestData(first),before)
  assert.ok(attempts>0)
  await click('Disconnect')
  // Even without the guest source, a failed registration must show the
  // original confirmed queue and last successful exchange.
  disconnected = true
  await connect(first)
  assert.match(await state.innerText(),/Sync paused · 5 queued · Last successful sync/)
  await click('Disconnect')
  disconnected = false
  unavailable = false
  const resumed = await connect(first,updated)
  assert.match(await resumed.innerText(),/Sessions complete 1 · Reviews 6 · Attempts 1 · Audio bookmarks 1/)
  await click('Preview guest activity')
  await click('Copy guest activity')
  await first.getByText(/Guest activity copied/).waitFor()
  assert.match(await state.innerText(),/Synced · Last successful sync/)
  assert.equal(pushes,1)
  const expected = await summary.innerText()
  assert.deepEqual(await guestData(first),before)
  await first.evaluate(()=>login.abort())
  assert.equal(await summary.count(),0)
  const fresh = await makeTab()
  await fresh.clock.setFixedTime(late)
  const recovered = await connect(fresh)
  assert.equal(await recovered.innerText(),expected)
  assert.equal(await fresh.evaluate(()=>localStorage.length),0)
  await fresh.getByRole('button',{name:'Disconnect'}).click()
  assert.equal(await recovered.count(),0)
  console.log('SQL consent and recovery passed. Cancel and stale preview sent nothing. Duplicate confirmation sent one batch. Fresh browser recovered six reviews.')

  // The account writer has its own sequence even when this browser holds
  // a guest save. Lose the first reply after SQL commits both observations.
  const owner = config.previewId, device = 'reader-71-81'
  const when = late+7*86400000
  await first.reload()
  await first.clock.setFixedTime(when)
  await signIn(first,'preview',device,{owner,fresh:true,interrupt:true})
  const previous = await recover(first)
  assert.equal(previous.count,6)
  assert.equal(previous.cards[0].dueAt,when)
  const lost = await first.evaluate(async ({revision,sessionId})=>{
    const [card] = client.progress().due
    const {stage,at} = Test.Learning.nextReview(card.stage,0)
    await client.record(revision,[
      {sessionId,type:'practice',activityId:'A008',turnId:'T002'},
      {sessionId,type:'review',cardId:card.cardId,grade:0,stage,dueAt:at}
    ])
    const result = {issue:client.issue,pending:client.pending,reply:window.reply}
    login.abort()
    return result
  },{revision,sessionId})
  assert.equal(lost.issue,'offline')
  assert.equal(lost.pending,2)
  assert.deepEqual(lost.reply.receipts.map(r=>r.eventId),[device+':1',device+':2'])

  // Reopening the profile must retry this queue ahead of the guest device,
  // without another copy or a second grade for the same decision.
  await first.reload()
  await first.addScriptTag({content:outputFiles[0].text})
  const retry = await connect(first,updated)
  assert.match(await retry.innerText(),/Sessions complete 1 · Reviews 7 · Attempts 1 · Audio bookmarks 1 · Cards due 0/)
  assert.equal(pushes,2)
  assert.deepEqual(lastAck,lost.reply)
  assert.deepEqual(await guestData(first),before)
  await fresh.clock.setFixedTime(when)
  const peer = await connect(fresh)
  assert.equal(await peer.innerText(),await retry.innerText())
  const replacement = await profile()
  await signIn(replacement,'preview','reader-replacement',{owner,fresh:true})
  const restored = await recover(replacement)
  assert.equal(restored.status,'synced')
  assert.equal(restored.count,7)
  assert.deepEqual(restored.history.slice(0,-2),previous.history)
  assert.deepEqual(restored.history.slice(-2).map(e=>[e.eventId,e.type]),[
    [device+':1','practice'],[device+':2','review']
  ])
  assert.equal(await replacement.evaluate(id=>client.progress().practice.get(id).turnId,sessionId),'T002')
  assert.deepEqual(restored.cards,[{sessionId,cardId:'R001',stage:0,dueAt:when+600000}])
  await replacement.context().close()
  await first.context().close()
  await fresh.context().close()
  console.log('SQL account study passed. Replayed two original receipts after a lost reply. A new browser recovered the turn and the grade exactly once.')
}

try {
  const phone = await profile(), laptop = await profile()
  await checkKeyRace(phone)
  await signIn(phone,'phone','11-22',{interrupt:true})
  await checkWrongDeviceKey()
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

  await expireTickets()
  const renewals = []
  const record = request=>renewals.push(new URL(request.url()).pathname.split('/').at(-1))
  phone.on('request',record)
  const lost = await phone.evaluate(async ()=>{
    await client.setOnline(true)
    const result = {cursors,reply:window.reply,issue:client.issue,pending:client.pending}
    login.abort() // stop automatic retry before reloading the tab
    return result
  })
  phone.off('request',record)
  assert.deepEqual(renewals,['push','challenge','register','push','pull','push'])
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
  console.log('SQL device renewal passed. Reconnected phone and laptop kept both grades after ticket expiry.')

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
  await phone.reload()
  await checkRetiredOnRestart(phone,learnerId,'11-22',config.phone,0)
  console.log('SQL device enrolment passed. Shared key across tabs, rejected impostor, verified reload and retirement.')
  const replacement = await profile()
  await signIn(replacement,'replacement','55-66')
  assert.equal(await replacement.evaluate(()=>client.progress().history.length),0)
  assert.deepEqual(await recover(replacement),shared)
  await checkStudyReset()
  assert.deepEqual(await recover(replacement),shared)
  assert.deepEqual(await guestData(phone),lastSave)
  await checkAccountHistory()
  await checkConcurrentStudy()
  await checkWords()
  assert.equal(unexpected,0)
  console.log('SQL browser sync passed. Four events, one baseline, unchanged receipts, six reviews, replacement recovery and device retirement.')
} finally { await browser.close() }
