import test from 'node:test'
import assert from 'node:assert/strict'
import Learning from '../web/shared/platform.js'
import {Replica} from '../platform/sync/replica.ts'
import {openSavedDemo} from '../platform/sync/demo.ts'
import {reviewStore, StaleReviewStore} from '../platform/sync/review-store.ts'

const scope = {learnerId:'demo:River',language:'ja',courseId:'ja-aobane'}

function setup(t) {
  globalThis.window = new EventTarget()
  globalThis.document = new EventTarget()
  const controllers = []
  t.after(()=>{
    for (const controller of controllers) controller.abort()
    delete globalThis.window
    delete globalThis.document
  })
  let data
  const storage = {
    async read() { return structuredClone(data) },
    async write(revision,value) {
      if ((data?.revision ?? 0)!==revision) throw new StaleReviewStore()
      data = structuredClone({revision:revision+1,value})
    }
  }
  async function start(store=storage, name='River') {
    const controller = new AbortController()
    controllers.push(controller)
    const demo = await openSavedDemo(name,controller.signal,Learning.nextReview,()=>{},store)
    return {demo,close:()=>controller.abort()}
  }
  return {start, storage}
}

test('restart after lost reply keeps the original evidence and replays both grades once', async t=>{
  const {start,storage} = setup(t)
  const first = await start()
  await first.demo.phone.toggle()
  await first.demo.phone.review()
  await first.demo.laptop.review()
  first.close()
  const next = await start()
  assert.deepEqual(next.demo.read().map(d=>[d.online,d.reviews,d.pending]),[[false,1,2],[true,1,0]])
  next.demo.phone.interrupt()
  await next.demo.phone.toggle()
  assert.match(next.demo.phone.read().status,/Reply lost/)
  next.close()
  const dropped = (await storage.read()).value
  assert.equal(dropped.history.length,4)
  assert.equal(dropped.phone.queue.length,2)
  const {demo} = await start()
  await demo.phone.sync()
  await demo.laptop.sync()
  assert.deepEqual(demo.read().map(d=>[d.pending,d.reviews,d.seconds]),[[0,2,60],[0,2,60]])
  assert.equal(demo.phone.read().due,demo.laptop.read().due)
  assert.deepEqual((await storage.read()).value.history,dropped.history)
  await demo.phone.review()
  await demo.laptop.sync()
  assert.equal(demo.laptop.read().reviews,3)
  assert.equal(demo.laptop.read().seconds,90)
  await assert.rejects(demo.copy({}))
})

test('queued work across several upload pages survives repeated restarts and a learner reset',async t=>{
  const {start} = setup(t)
  const first = await start()
  await first.demo.laptop.toggle()
  for (let i=0;i<35;i++) await first.demo.laptop.review()
  first.close()
  const next = await start()
  assert.equal(next.demo.laptop.read().pending,70)
  await next.demo.laptop.toggle()
  await next.demo.phone.sync()
  next.close()
  const {demo} = await start()
  assert.deepEqual(demo.read().map(d=>d.reviews),[35,35])
  await demo.clear()
  await demo.phone.review()
  await demo.clear()
  const fresh = await start()
  assert.deepEqual(fresh.demo.read().map(d=>[d.online,d.reviews,d.pending]),[[true,0,0],[true,0,0]])
})

test('a late server reply cannot recreate reviews after clearing both devices',async t=>{
  const {start} = setup(t)
  const delivered = Promise.withResolvers()
  const resume = Promise.withResolvers()
  const connect = Replica.prototype.connect
  t.mock.method(Replica.prototype,'connect',function(...args) {
    const remote = connect.apply(this,args)
    return {...remote,async push(message) {
      const result = await remote.push(message)
      delivered.resolve()
      await resume.promise
      return result
    }}
  })
  const {demo} = await start()
  const review = demo.phone.review()
  await delivered.promise
  await demo.clear()
  resume.resolve()
  await review
  assert.equal(demo.phone.read().reviews,0)
  const reopened = await start()
  assert.equal(reopened.demo.phone.read().reviews,0)
  assert.equal(reopened.demo.phone.read().pending,0)
})

test('immediate sign-in waits for the previous session’s offline write',async t=>{
  const {start,storage} = setup(t)
  const first = await start()
  await first.demo.phone.toggle()
  const writing = first.demo.phone.review()
  first.close()
  const next = await start()
  await writing
  assert.equal(next.demo.phone.read().reviews,1)
  assert.equal(next.demo.phone.read().pending,2)
  await next.demo.phone.review()
  assert.equal(next.demo.error(),'')
  assert.equal((await storage.read()).value.phone.queue.length,4)
})

test('a failed local commit never delivers the new grade or reports it synced',async t=>{
  const {start,storage} = setup(t)
  const {demo} = await start({...storage,async write() { throw Error('quota') }})
  await demo.phone.review()
  assert.match(demo.error(),/couldn’t be saved/)
  assert.equal(demo.phone.read().pending,2)
  assert.equal(demo.phone.read().status,'Not saved')
  await demo.laptop.sync()
  assert.equal(demo.laptop.read().reviews,0)
  assert.equal(await storage.read(),undefined)
})

test('reject foreign, truncated and conflicting data before displaying or replacing a save',async t=>{
  const {start,storage} = setup(t)
  const {demo,close} = await start()
  demo.phone.interrupt()
  await demo.phone.review()
  close()
  const original = await storage.read()
  await assert.rejects(start(storage,'Fern'))
  for (const corrupt of [
    v=>{ v.history.pop() },
    v=>{ v.phone.after = 999 },
    v=>{ v.history[0].event.learnerId = 'demo:Fern' },
    v=>{ v.phone.queue[0].stage++ },
    v=>{ v.phone.queue.length = 0 },
    v=>{ v.laptop.queue = v.phone.queue },
    v=>{ v.version++ }
  ]) {
    const data = structuredClone(original)
    corrupt(data.value)
    await assert.rejects(start({...storage,read:async()=>data}))
  }
  assert.deepEqual(await storage.read(),original)
})

test('IndexedDB serialises writes across tabs and prevents stale resurrection without touching another learner',async t=>{
  const {IDBFactory,IDBObjectStore} = await import('fake-indexeddb')
  const factory = new IDBFactory()
  const {start} = setup(t)
  const river = reviewStore(scope,factory)
  const fern = reviewStore({...scope,learnerId:'demo:Fern'},factory)
  const a = await start(river)
  const b = await start(reviewStore(scope,factory))
  const other = await start(fern,'Fern')
  await other.demo.phone.review()
  await a.demo.phone.review()
  await a.demo.clear()
  await b.demo.phone.review()
  assert.match(b.demo.error(),/Another tab/)
  assert.equal((await start(river)).demo.phone.read().reviews,0)
  assert.equal((await start(fern,'Fern')).demo.phone.read().reviews,1)
  const before = await river.read()
  const put = IDBObjectStore.prototype.put
  const mock = t.mock.method(IDBObjectStore.prototype,'put',function(...args) {
    const request = put.apply(this,args)
    this.transaction.abort()
    return request
  })
  await a.demo.laptop.review()
  mock.mock.restore()
  assert.match(a.demo.error(),/couldn’t be saved/)
  assert.deepEqual(await river.read(),before)
})
