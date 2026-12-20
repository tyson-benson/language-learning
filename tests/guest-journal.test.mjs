import test from 'node:test'
import assert from 'node:assert/strict'
import { IDBFactory, IDBObjectStore } from 'fake-indexeddb'
import { openGuestStore } from '../platform/guest-store.ts'
import { replayLearning } from '../platform/learning-events.ts'
import Learning from '../web/shared/platform.js'

const course = { id:'ja-aobane', language:'ja', legacyKey:'aobane.story.v1', revision:'rev-2' }
const sessionId = 'B01-E01-S009'
const slot = 'intro-8-0'
const bus = 'B01-E03-S001'
const now = Date.UTC(2026,11,20)
const fresh = () => ({
  current:0, tracks:[0], sessions:[{}], cards:{}, history:0, arrivals:{}, audioLessons:{},
  progressIds:{ version:2, tracks:['core'], scenes:{0:bus}, arrivals:{}, audio:{}, cards:{} }
})
function progress() {
  const state = fresh()
  state.sessions[0] = {done:true}
  state.history = 11
  state.cards[slot] = {stage:0,at:0}
  state.progressIds.cards[slot] = [sessionId,'R001']
  state.arrivals['B01-09'] = {inProgress:true, step:7, attempt:{
    stepId:'A008', rounds:Array.from({length:8},(_,i)=>i===7 ? {turn:1,text:true} : {})}}
  state.progressIds.arrivals['B01-09'] = sessionId
  state.audioLessons['badge-mix-up'] = {
    index:1, chapterId:'C02', cueId:'Q003', position:6.749, cueOffset:.25, delivery:'practice'
  }
  state.progressIds.audio['badge-mix-up'] = sessionId
  return state
}
function grade(store,state) {
  state.cards[slot] = Learning.nextReview(state.cards[slot].stage,2,now)
  state.history++
  return store.save(state,[{type:'review',slot,grade:2}])
}

const result = request => new Promise((resolve,reject)=>{
  request.onsuccess = ()=>resolve(request.result)
  request.onerror = ()=>reject(request.error)
})
function fixture() {
  const data = new Map()
  const storage = {
    getItem:key=>data.get(key) ?? null,
    setItem:(key,value)=>data.set(key,value),
    removeItem:key=>data.delete(key)
  }
  Object.defineProperty(globalThis,'localStorage',{configurable:true,value:storage})
  globalThis.indexedDB = new IDBFactory()
  const source = Learning.progress(course,()=>storage)
  const name = source.key+'.guest'
  async function seedV1(state,event) {
    const raw = JSON.stringify(state)
    storage.setItem(source.key,raw)
    const opening = indexedDB.open(name,1)
    opening.onupgradeneeded = ()=>{
      opening.result.createObjectStore('progress').put(raw,'current')
      opening.result.createObjectStore('outbox').put(event,event.eventId)
    }
    const db = await result(opening)
    db.close()
  }
  async function inspect() {
    const db = await result(indexedDB.open(name))
    try {
      assert.equal(db.version,2)
      // Observe all three stores in a single transaction.
      const tx = db.transaction(['progress','events','outbox'])
      const records = tx.objectStore('progress')
      const [raw,baseline,events,outbox] = await Promise.all([
        result(records.get('current')), result(records.get('baseline')),
        result(tx.objectStore('events').getAll()), result(tx.objectStore('outbox').getAll())
      ])
      return {raw,baseline,events,outbox}
    } finally { db.close() }
  }
  return {open:()=>openGuestStore(source,course), source, inspect, seedV1, storage}
}

test('v1 migration preserves queued work and a renamed lesson without replaying past reviews',async()=>{
  const {open,source,storage,seedV1,inspect} = fixture()
  const old = {
    version:1, sequence:1, revision:'rev-1', occurredAt:now-1, deviceId:'phone', learnerId:'guest:phone:0',
    language:'ja', courseId:course.id, sessionId, type:'practice', activityId:'A008', turnId:'T002', eventId:'phone:1'
  }
  await seedV1({...progress(), guestMirror:{id:'phone',sequence:1,revision:5}},old)
  const store = await open()
  const state = store.load(fresh)
  assert.deepEqual(state.arrivals,progress().arrivals)
  // Only the public title changed. The bookmark belongs to the same session.
  state.audioLessons = {'ren-at-the-desk':state.audioLessons['badge-mix-up']}
  state.progressIds.audio = {'ren-at-the-desk':sessionId}
  assert.equal(store.save(state),true)
  await store.flush()
  const migrated = await inspect()
  assert.equal(migrated.raw,storage.getItem(source.key))
  assert.deepEqual(migrated.events,[])
  assert.deepEqual(migrated.outbox,[old])
  assert.deepEqual(migrated.baseline.completed,[bus])
  assert.equal(migrated.baseline.reviewCount,11)
  assert.deepEqual(migrated.baseline.cards,[{sessionId,cardId:'R001',stage:0,dueAt:0}])

  assert.equal(grade(store,state),true)
  await store.close()
  const again = await open()
  const copy = again.load(fresh)
  assert.equal(copy.history,12)
  assert.deepEqual(copy.audioLessons,state.audioLessons)
  assert.deepEqual(copy.arrivals,state.arrivals)
  assert.deepEqual(copy.cards[slot],{stage:1,at:now+86400000})
  assert.equal(again.save(copy),true)
  await again.close()
  const {raw,baseline,events,outbox} = await inspect()
  assert.equal(raw,storage.getItem(source.key))
  assert.deepEqual(baseline,migrated.baseline)
  assert.equal(events.length,1)
  const [review] = events
  assert.equal(review.sequence,2)
  assert.equal(review.grade,2)
  assert.deepEqual(outbox,[old,review])
  const replay = replayLearning(events,baseline,now+86400000,baseline)
  assert.equal(replay.reviewCount,12)
  assert.deepEqual(replay.due,[{sessionId,cardId:'R001',stage:1,dueAt:now+86400000}])
})

// Abort after the storage engine has accepted a write, before commit. An
// exception before the first write would not prove that all stores roll back.
function abortSave(t) {
  const put = IDBObjectStore.prototype.put
  let aborted = false
  const mock = t.mock.method(IDBObjectStore.prototype,'put',function(...args) {
    const request = put.apply(this,args)
    if (this.name==='progress' && args[1]==='current') {
      request.addEventListener('success',()=>{
        this.transaction.abort()
        aborted = true
      })
    }
    return request
  })
  return ()=>{
    mock.mock.restore()
    assert.ok(aborted,'Expected to interrupt an in-flight IndexedDB commit')
  }
}

test('a failed commit exposes no partial grade and reopening retries the same work exactly once',async t=>{
  const {open,storage,source,inspect} = fixture()
  const first = await open()
  const state = progress()
  assert.equal(first.save(state),true)
  await first.flush()
  const before = await inspect()
  const verifyAbort = abortSave(t)
  assert.equal(grade(first,state),true)
  await first.flush()
  assert.notEqual(first.health,'mirrored')
  assert.deepEqual(await inspect(),before)
  assert.equal(JSON.parse(storage.getItem(source.key)).history,12)
  await first.close()
  verifyAbort()

  let committed
  for (let i=0;i<2;i++) {
    const retry = await open()
    const current = retry.load(fresh)
    assert.equal(current.history,12)
    assert.deepEqual(current.cards,state.cards)
    assert.equal(retry.save(current),true)
    await retry.flush()
    assert.equal(retry.health,'mirrored')
    await retry.close()
    const {raw,baseline,events,outbox} = await inspect()
    assert.equal(raw,storage.getItem(source.key))
    assert.deepEqual(baseline,before.baseline)
    assert.equal(events.length,1)
    committed ??= events[0]
    assert.deepEqual(events[0],committed)
    assert.deepEqual(outbox,events)
    assert.equal(events[0].type,'review')
    assert.equal(events[0].dueAt,state.cards[slot].at)
    assert.equal(replayLearning(events,baseline,now,baseline).reviewCount,12)
  }
})

test('quota failure preserves the last durable revision and does not enqueue a grade',async()=>{
  const {open,storage,source,inspect} = fixture()
  const store = await open()
  const state = progress()
  store.save(state)
  await store.flush()
  const before = await inspect()
  storage.setItem = ()=>{throw new DOMException('No space','QuotaExceededError')}
  assert.equal(grade(store,state),false)
  await store.flush()
  assert.equal(store.health,'unavailable')
  assert.equal(storage.getItem(source.key),before.raw)
  assert.deepEqual(await inspect(),before)
  await store.close()
})

test('reset replaces the guest generation, clears its journal and rejects account access',async()=>{
  const {open,source,inspect} = fixture()
  const first = await open()
  const state = progress()
  first.save(state)
  grade(first,state)
  await first.flush()
  const before = await inspect()
  assert.equal(before.events.length,1)
  await assert.rejects(openGuestStore(source,{...course,learnerId:'account:example'}))
  assert.deepEqual(await inspect(),before)
  const stale = await open()
  assert.equal(first.reset(fresh()),true)
  await first.close()
  assert.equal(stale.save(state),false)
  await stale.close()
  const next = await open()
  const current = next.load(fresh)
  assert.equal(current.history,0)
  assert.equal(next.save(current),true)
  await next.close()
  const {events,outbox,baseline} = await inspect()
  assert.deepEqual(events,[])
  assert.deepEqual(outbox,[])
  assert.notEqual(baseline.learnerId,before.baseline.learnerId)
  assert.deepEqual(baseline.completed,[])
  assert.deepEqual(baseline.cards,[])
  assert.equal(baseline.reviewCount,0)
})

test('the first migration keeps the original until the entire IndexedDB write commits',async t=>{
  const {open,source,storage,inspect}=fixture()
  const original=JSON.stringify(progress())
  storage.setItem(source.key,original)
  const first=await open()
  const aborted=abortSave(t)
  const state=first.load(fresh)
  assert.equal(first.save(state),true)
  await first.close()
  aborted()
  assert.equal(storage.getItem(source.key+'.before-journal'),original)
  assert.deepEqual(await inspect(),{raw:undefined,baseline:undefined,events:[],outbox:[]})
  const resumed=await open()
  assert.deepEqual(resumed.load(fresh),state)
  assert.equal(resumed.save(state),true)
  await resumed.close()
  const saved=await inspect()
  assert.equal(storage.getItem(source.key+'.before-journal'),null)
  assert.equal(saved.baseline.reviewCount,11)
  assert.deepEqual(saved.events,[])
  assert.deepEqual(saved.outbox,[])
})

test('a browser without IndexedDB preserves real decisions but coalesces pending audio',async()=>{
  const {open,storage,source,inspect}=fixture()
  const db=indexedDB
  globalThis.indexedDB=undefined
  const offline=await open()
  const state=progress()
  offline.save(state)
  grade(offline,state)
  for (const n of [1,2,3]) {
    state.audioLessons['badge-mix-up'].cueOffset=n/10
    offline.save(state)
  }
  assert.equal(offline.health,'local-only')
  const backup=JSON.parse(await offline.backup())
  assert.equal(backup.state.history,12)
  assert.equal(backup.state.guestMirror,undefined)
  await offline.close()
  globalThis.indexedDB=db
  const retry=await open()
  assert.equal(retry.save(retry.load(fresh)),true)
  await retry.close()
  const {events,baseline,raw,outbox}=await inspect()
  assert.equal(raw,storage.getItem(source.key))
  assert.equal(baseline.reviewCount,11)
  assert.equal(events.length,2)
  assert.equal(outbox.length,2)
  assert.equal(events.find(e=>e.type==='checkpoint').offsetMs,300)
  assert.equal(replayLearning(events,baseline,now,baseline).reviewCount,12)
})
