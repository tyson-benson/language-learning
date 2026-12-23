import test from 'node:test'
import assert from 'node:assert/strict'
import {journal} from '../platform/sync/device.ts'
import {activityStore,pendingDevices} from '../platform/sync/activity-store.ts'

const scope = {learnerId:'demo:River',language:'ja',courseId:'ja-aobane'}
const device = '12-34'
const event = sequence => ({
  ...scope,version:1,deviceId:device,eventId:device+':'+sequence,sequence,occurredAt:1000+sequence,
  revision:'edition-1',sessionId:'B01-E01-S009',type:'complete'
})
function confirm(state, sequence) {
  const item = event(sequence)
  state.receiptIds.push(item.eventId)
  state.confirmed.set(item.eventId,item)
}

test('IndexedDB appends receipts in server order and commits the outbox atomically',async t=>{
  const {IDBFactory,IDBObjectStore} = await import('fake-indexeddb')
  const store = activityStore(scope,device,new IDBFactory())
  assert.equal(await store.read(),undefined)
  const state = journal(scope,device,1)
  for (let i=130;i>1;i--) confirm(state,i)
  state.queue.set(event(1).eventId,event(1))
  await store.write(0,state)
  const before = await store.read()
  assert.deepEqual(before,{revision:1,value:state})
  confirm(state,1)
  state.queue.clear()
  const put = IDBObjectStore.prototype.put
  const fail = t.mock.method(IDBObjectStore.prototype,'put',function(...args) {
    const request = put.apply(this,args)
    this.transaction.abort()
    return request
  })
  await assert.rejects(store.write(1,state))
  fail.mock.restore()
  assert.deepEqual(await store.read(),before)
  const add = t.mock.method(IDBObjectStore.prototype,'add')
  await store.write(1,state)
  assert.equal(add.mock.callCount(),1)
  assert.deepEqual(await store.read(),{revision:2,value:state})
})

test('IndexedDB isolates device partitions and rejects competing tabs and stale resurrection',async()=>{
  const {IDBFactory} = await import('fake-indexeddb')
  const factory = new IDBFactory()
  const store = activityStore(scope,device,factory)
  const tab = activityStore(scope,device,factory)
  const state = journal(scope,device,1)
  confirm(state,1)
  const results = await Promise.allSettled([store.write(0,state),tab.write(0,state)])
  assert.equal(results.filter(r=>r.status==='fulfilled').length,1)
  assert.equal(results.find(r=>r.status==='rejected').reason.issue,'conflict')
  for (const [owner,id] of [
    [{...scope,learnerId:'demo:Fern'},device],[{...scope,language:'zh'},device],
    [{...scope,courseId:'ja-other'},device],[scope,'56-78']
  ]) assert.equal(await activityStore(owner,id,factory).read(),undefined)
  const other = activityStore(scope,'56-78',factory)
  const laptop = {...state,device:'56-78'}
  await other.write(0,laptop)
  const tombstone = {...journal(scope,device,1),retired:true}
  await store.write(1,tombstone)
  await assert.rejects(tab.write(1,state),{issue:'conflict'})
  await assert.rejects(tab.write(2,state),{issue:'deleted'})
  assert.deepEqual(await store.read(),{revision:2,value:tombstone})
  assert.deepEqual(await other.read(),{revision:1,value:laptop})
})

test('IndexedDB detects gaps and duplicate receipts, and retirement removes orphaned history',async()=>{
  const {IDBFactory} = await import('fake-indexeddb')
  const factory = new IDBFactory()
  const store = activityStore(scope,device,factory)
  const state = journal(scope,device,1)
  confirm(state,1)
  confirm(state,2)
  await store.write(0,state)
  const corrupt = structuredClone(state)
  corrupt.confirmed.set('extra',event(3))
  corrupt.receiptIds.push(event(1).eventId)
  await assert.rejects(store.write(1,corrupt))
  assert.deepEqual(await store.read(),{revision:1,value:state})
  await new Promise((resolve,reject)=>{
    const open = factory.open('language-learning.activity-sync.v1')
    open.onerror = ()=>reject(open.error)
    open.onsuccess = ()=>{
      const tx = open.result.transaction('events','readwrite')
      const rows = tx.objectStore('events')
      const keys = rows.getAllKeys()
      keys.onsuccess = ()=>rows.delete(keys.result[0])
      tx.oncomplete = ()=>resolve()
      tx.onabort = ()=>reject(tx.error)
      open.result.close()
    }
  })
  await assert.rejects(store.read(),{issue:'invalid'})
  const tombstone = {...journal(scope,device,1),retired:true}
  await store.write(1,tombstone)
  assert.deepEqual(await store.read(),{revision:2,value:tombstone})
})

test('independent native and guest queues can both resume for the same enrolled learner',async t=>{
  const {IDBFactory,IDBKeyRange} = await import('fake-indexeddb')
  const previous = globalThis.IDBKeyRange
  globalThis.IDBKeyRange = IDBKeyRange
  t.after(()=>{ if (previous) globalThis.IDBKeyRange = previous; else delete globalThis.IDBKeyRange })
  const factory = new IDBFactory()
  const other = {...scope,learnerId:'demo:Fern'}
  for (const [owner,id] of [[scope,device],[scope,'reader-123'],[other,'reader-456']]) {
    const state = journal(owner,id,1)
    const item = {...event(1),...owner,deviceId:id,eventId:id+':1'}
    state.queue.set(item.eventId,item)
    await activityStore(owner,id,factory).write(0,state)
  }
  assert.deepEqual(await pendingDevices(scope,factory),[device,'reader-123'])
  assert.deepEqual(await pendingDevices(other,factory),['reader-456'])
})

test('only current, enrolled, synced account readers contribute to multi-course totals',async t=>{
  const {IDBFactory,IDBKeyRange} = await import('fake-indexeddb')
  const {enrolledEvidence} = await import('../platform/sync/activity.ts')
  const factory = new IDBFactory()
  const prior = globalThis.IDBKeyRange
  globalThis.IDBKeyRange = IDBKeyRange
  t.after(()=>{ globalThis.IDBKeyRange = prior })
  const session = new AbortController()
  async function seed(language,device,changes={},learnerId=scope.learnerId) {
    const owner = {language,learnerId,courseId:language+'-demo'}
    const state = {...journal(owner,device,2),lastSync:10,...changes}
    if (!state.retired) {
      const item = {...event(1),...owner,deviceId:device}
      state.confirmed.set(item.eventId,item)
      state.receiptIds.push(item.eventId)
      const next = {...item,eventId:'queued',sequence:2,type:'active',durationMs:45000}
      state.queue.set(next.eventId,next)
    }
    await activityStore(owner,device,factory).write(0,state)
  }
  await seed('ja','reader-a')
  await seed('zh','reader-b')
  await seed('zh','reader-c',{},'other')
  await seed('de','reader-d',{generation:1})
  await seed('es','reader-e',{lastSync:undefined})
  await seed('fr','reader-f',{retired:true,lastSync:undefined})
  await seed('ko','reader-g')
  await seed('it','guest')
  const list = ['ja','de','zh','es','fr','it'].map(language=>({language,course:language+'-demo',resume:null}))
  const read = ()=>enrolledEvidence(scope,2,list,session.signal,factory)
  const data = await read()
  assert.deepEqual(data.unavailable,['de','es','fr','it'])
  assert.deepEqual(data.otherCourses.map(c=>c.baseline.language),['ja','zh'])
  assert.deepEqual(data.otherCourses[1].events.map(e=>e.type),['complete','active'])
  assert.ok(data.otherCourses.every(c=>c.baseline.learnerId===scope.learnerId))
  session.abort()
  await assert.rejects(read(),{name:'AbortError'})
})
