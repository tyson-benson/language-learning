import test from 'node:test'
import assert from 'node:assert/strict'
import Learning from '../web/shared/platform.js'
import {openDemo} from '../platform/sync/demo.ts'

test('simulation uses the same guest baseline once, resumes on visibility and leaves the guest journal untouched', async t => {
  globalThis.window = new EventTarget()
  globalThis.document = new EventTarget()
  const account = new AbortController()
  const other = new AbortController()
  t.after(() => {
    account.abort()
    other.abort()
    delete globalThis.window
    delete globalThis.document
  })
  const start = (id, session) => openDemo(id,session,Learning.nextReview,()=>{})
  const demo = start('River',account.signal)
  const key = 'guest:42-27:0'
  const scope = {learnerId:key,courseId:'ja-aobane',language:'ja'}
  const source = {
    key, baseline:{...scope, completed:['earlier'], reviewCount:5, cards:[]},
    events:[{...scope,deviceId:'42-27',eventId:'42-27:1',sequence:1,version:1,revision:'A',
      sessionId:'badge',occurredAt:45000,type:'review',cardId:'R001',grade:2,stage:1,dueAt:86445000}]
  }
  const original = structuredClone(source)
  await demo.phone.toggle()
  await demo.copy(source)
  const guest = {completed:1,attempts:0,bookmarks:0,due:1}
  assert.deepEqual(demo.read().map(d=>d.guest),[undefined,guest])
  assert.deepEqual(demo.read().map(d=>d.reviews),[0,6])
  await demo.phone.toggle()
  await demo.copy(source)
  assert.deepEqual(demo.read().map(d=>d.reviews),[6,6])
  assert.deepEqual(demo.read().map(d=>d.guest),[guest,guest])
  assert.deepEqual(source,original)
  assert.deepEqual(start('Fern',other.signal).read().map(d=>d.reviews),[0,0])
  await assert.rejects(demo.copy({...source, key:'guest:42-27:1'}))
  await demo.phone.review()
  assert.deepEqual(demo.read().map(d=>d.reviews),[7,6])
  document.dispatchEvent(new Event('visibilitychange'))
  await new Promise(done=>setImmediate(done))
  assert.deepEqual(demo.read().map(d=>d.reviews),[7,7])
  await demo.laptop.review()
  window.dispatchEvent(new Event('online'))
  await new Promise(done=>setImmediate(done))
  assert.deepEqual(demo.read().map(d=>[d.reviews,d.seconds]),[[8,60],[8,60]])
  account.abort()
  await assert.rejects(demo.copy(source))
  assert.throws(()=>demo.phone.review())
})
