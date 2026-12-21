import test from 'node:test'
import assert from 'node:assert/strict'
import {IDBDatabase, IDBFactory, IDBObjectStore} from 'fake-indexeddb'
import {openGuestStore} from '../platform/guest-store.ts'
import Learning from '../web/shared/platform.js'

const course = {id:'ja-aobane', language:'ja', revision:'edition-1'}
const sessionId = 'B01-E01-S009'
const cardId = 'R001'
const fresh = () => ({
  current:0, sessions:[{}], cards:{}, history:0,
  progressIds:{version:2, tracks:['core'], scenes:{0:sessionId}, arrivals:{}, audio:{}, cards:{}}
})
const request = op => new Promise((resolve,reject) => {
  op.onsuccess = () => resolve(op.result)
  op.onerror = () => reject(op.error)
})
async function fixture(t) {
  const data = new Map()
  const storage = {
    getItem:key=>data.get(key) ?? null,
    setItem:(key,value)=>data.set(key,value),
    removeItem:key=>data.delete(key)
  }
  Object.defineProperty(globalThis,'localStorage',{configurable:true,value:storage})
  globalThis.indexedDB = new IDBFactory()
  const source = Learning.progress(course,()=>storage)
  const open = () => openGuestStore(source,course)
  const store = await open()
  const db = await request(indexedDB.open(source.key+'.guest'))
  t.after(async () => { await store.close(); db.close() })
  async function inspect() {
    const tx = db.transaction(['progress','events','outbox'])
    return Promise.all(['progress','events','outbox'].map(name=>request(tx.objectStore(name).getAll())))
  }
  const change = (table,key,value) => {
    const target = db.transaction(table,'readwrite').objectStore(table)
    return request(value===undefined ? target.delete(key) : target.put(value,key))
  }
  const state = fresh()
  state.sessions[0] = {done:true, privateNotes:'keep these private'}
  state.cards['0-0'] = {stage:1, at:123}
  state.progressIds.cards['0-0'] = [sessionId,cardId]
  state.history = 4
  assert.equal(store.save(state),true)
  await store.flush()
  function grade() {
    state.history++
    state.cards['0-0'] = Learning.nextReview(state.cards['0-0'].stage,2)
    assert.equal(store.save(state,[{type:'review',slot:'0-0',grade:2}]),true)
  }
  return {store,open,grade,inspect,change,storage,key:source.key}
}

test('read only the confirmed journal in one transaction and keep its original event IDs',async t=>{
  const {store,open,grade,inspect,change,storage,key} = await fixture(t)
  const old = {eventId:'old',privateText:'never export an old queued item'}
  await change('outbox',old.eventId,old)
  for (let i=0;i<12;i++) grade()
  // The final save is still in flight. The export must wait for its commit.
  const result = await store.syncSource()
  assert.equal(store.health,'mirrored')
  const raw = storage.getItem(key)
  const {id} = JSON.parse(raw).guestMirror
  assert.equal(result.key,'guest:'+id+':0')
  assert.deepEqual(result.baseline,{learnerId:result.key,courseId:course.id,language:course.language,
    completed:[sessionId],cards:[{sessionId,cardId,stage:1,dueAt:123}],reviewCount:4})
  assert.deepEqual(result.events.map(e=>e.eventId),Array.from({length:12},(_,i)=>id+':'+(i+1)))
  assert.doesNotMatch(JSON.stringify(result),/private|queued item/)
  const original = await inspect()
  const read = IDBDatabase.prototype.transaction
  const calls = []
  const mock = t.mock.method(IDBDatabase.prototype,'transaction',function(...args) {
    const tx = read.apply(this,args)
    calls.push([tx.mode,Array.from(tx.objectStoreNames).sort()])
    return tx
  })
  const copy = await store.syncSource()
  mock.mock.restore()
  assert.deepEqual(calls,[['readonly',['events','progress']]])
  assert.deepEqual(copy,result)
  copy.baseline.cards[0].stage = 10
  copy.events[0].grade = 0
  assert.deepEqual(await inspect(),original)
  assert.equal(storage.getItem(key),raw)
  await store.close()
  await assert.rejects(store.syncSource())
  const reopened = await open()
  assert.deepEqual(await reopened.syncSource(),result)
  await reopened.close()
})

test('reset starts a new source and makes an old tab and an in-flight preview stale',async t=>{
  const {store,open,grade} = await fixture(t)
  grade()
  const first = await store.syncSource()
  const stale = await open()
  const pending = store.syncSource()
  assert.equal(store.reset(fresh()),true)
  await assert.rejects(pending)
  const next = await store.syncSource()
  assert.notEqual(first.key,next.key)
  assert.equal(next.key,next.baseline.learnerId)
  assert.equal(next.baseline.reviewCount,0)
  assert.deepEqual(next.baseline.completed,[])
  assert.deepEqual(next.events,[])
  await assert.rejects(stale.syncSource())
  await stale.close()
})

test('an interrupted write cannot export an older mirror or unconfirmed events',async t=>{
  const {store,open,grade} = await fixture(t)
  const put = IDBObjectStore.prototype.put
  const mock = t.mock.method(IDBObjectStore.prototype,'put',function(...args) {
    const op = put.apply(this,args)
    if (this.name==='progress' && args[1]==='current')
      op.addEventListener('success',()=>this.transaction.abort())
    return op
  })
  grade()
  await assert.rejects(store.syncSource())
  mock.mock.restore()
  assert.equal(store.health,'local-only')
  await store.close()
  const retry = await open()
  await assert.rejects(retry.syncSource())
  assert.equal(retry.save(retry.load(fresh)),true)
  const {events} = await retry.syncSource()
  assert.equal(events.length,1)
  assert.equal(events[0].grade,2)
  await retry.close()
})

test('a missing confirmed checkpoint cannot turn the latest revision into an empty import',async t=>{
  const {store,change} = await fixture(t)
  const current = store.load(fresh)
  current.progressIds.audio.lesson = sessionId
  current.audioLessons = {lesson:{chapterId:'C01',position:5,delivery:'natural'}}
  assert.equal(store.save(current),true)
  const {events} = await store.syncSource()
  assert.equal(events[0].type,'checkpoint')
  await change('events',events[0].eventId,undefined)
  await assert.rejects(store.syncSource())
})

test('reject stale revisions, mismatched keys, damaged data and extra fields without leaking values',async t=>{
  const {store,grade,change,storage,key} = await fixture(t)
  const before = storage.getItem(key)
  grade()
  const source = await store.syncSource()
  const [event] = source.events
  const baseline = source.baseline
  const reject = () => assert.rejects(store.syncSource(),{message:'No verified guest journal to import'})
  await change('progress','current',before)
  await reject()
  await change('progress','current',storage.getItem(key))
  for (const invalid of [
    undefined, {...baseline,language:'zh'}, {...baseline,learnerId:'guest:other:0'},
    {...baseline,reviewCount:14}, {...baseline,notes:'private'},
    {...baseline,cards:[{...baseline.cards[0],recording:'private'}]},
    {...baseline,cards:[{...baseline.cards[0],stage:-1}]},
    {...baseline,completed:['private text']}, {...baseline,completed:[sessionId,sessionId]}
  ]) {
    await change('progress','baseline',invalid)
    await reject()
  }
  await change('progress','baseline',baseline)
  for (const invalid of [
    undefined, {...event,deviceId:'other'}, {...event,learnerId:'guest:other:0'},
    {...event,sequence:42}, {...event,eventId:'other:1'}, {...event,courseId:'other'},
    {...event,version:2}, {...event,transcript:'private'}, {...event,grade:9}
  ]) {
    await change('events',event.eventId,invalid)
    await reject()
  }
  await change('events',event.eventId,event)
  assert.deepEqual(await store.syncSource(),source)
})
