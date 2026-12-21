import test from 'node:test'
import assert from 'node:assert/strict'
import {setImmediate as settle} from 'node:timers/promises'
import Learning from '../web/shared/platform.js'
import {Device, journal, progress, studyClock} from '../platform/sync/device.ts'
import {batchLimit, SyncError} from '../platform/sync/protocol.ts'
import {Replica} from '../platform/sync/replica.ts'

const scope = {learnerId:'demo:River', language:'ja', courseId:'ja-aobane'}
const start = Date.UTC(2026, 11, 21)
const sessionId = 'B01-E01-S009'
const day = 86_400_000
const {nextReview} = Learning
const event = (deviceId, sequence, action) => ({
  ...scope, deviceId, eventId:deviceId + ':' + sequence, sequence, version:1,
  revision:'edition-1', sessionId, occurredAt:start, ...action
})
const active = (id, n, durationMs = 100) => event(id, n, {type:'active', durationMs})
const seed = {key:'guest:101-102:0', reviewCount:3, completed:['B01-E01-S001'],
  cards:[{sessionId, cardId:'R001', stage:1, dueAt:start}]}

function connect(server, id, wrap = link => link, state = journal(scope,id,server.generation(scope))) {
  const login = new AbortController()
  const link = server.connect(scope,id,login.signal)
  const client = new Device(state, wrap(link, login), login.signal)
  return {client, state, login, read:(now = start) => progress(state, now, nextReview)}
}

test('offline grade, rewind and interrupted upload converge on two devices and a fresh browser', async t => {
  t.mock.timers.enable({apis:['Date'],now:start})
  const server = new Replica()
  const attempts = []
  const phone = connect(server, 'phone', link => ({...link, async push(batch) {
    const reply = await link.push(batch)
    attempts.push(reply.receipts)
    if (attempts.length === 1) throw new SyncError('offline') // Committed, but the reply was lost.
    return reply
  }}))
  t.after(() => phone.login.abort())
  const revisions = []
  const laptop = connect(server, 'laptop', link => ({...link, async push(batch) {
    revisions.push(batch.after)
    return link.push(batch)
  }}))
  assert.equal(phone.client.status, 'device')
  await phone.client.setOnline(false)

  // The wall clock jumps ahead on the first device. The scheduler and
  // checkpoint use elapsed time from the last shared sample instead.
  let elapsed = 32_000
  const clock = studyClock(start, () => elapsed)
  t.mock.timers.tick(2 * day)
  elapsed += 500
  assert.equal(clock(), start + 500)
  function practice(id, occurredAt, offsetMs, durationMs) {
    const {stage, at} = nextReview(0, 2, occurredAt)
    return [
      event(id,1,{occurredAt, type:'review', cardId:'R001', grade:2, stage, dueAt:at}),
      event(id,2,{occurredAt, type:'checkpoint', chapterId:'C02', delivery:'natural', offsetMs}),
      event(id,3,{occurredAt, type:'attempt', activityId:'A009', skillId:'listen', outcome:'independent'}),
      event(id,4,{occurredAt, type:'active', durationMs})
    ]
  }
  phone.client.queue([...practice('phone',clock(),4200,1250), event('phone',5,{type:'complete',occurredAt:clock()})])
  await phone.client.sync()
  assert.equal(phone.client.status, 'queued')
  assert.equal(attempts.length, 0)
  laptop.client.queue(practice('laptop',start + 1000,200,750))
  const sending = phone.client.setOnline(true)
  assert.equal(phone.client.status, 'syncing')
  assert.equal(sending,phone.client.sync())
  await Promise.all([sending, laptop.client.sync()])
  assert.equal(phone.client.status, 'offline')
  assert.equal(phone.client.pending, 5)
  assert.equal(phone.state.lastSync, undefined)
  assert.equal(laptop.client.status, 'synced')
  assert.deepEqual(revisions,[0,5]) // Stale writer refreshed before retrying.
  await phone.client.sync()
  assert.equal(phone.client.pending, 0)
  assert.equal(phone.client.status, 'synced')
  assert.equal(phone.state.lastSync, Date.now())
  assert.deepEqual(attempts[1],attempts[0])
  const browser = connect(server,'browser')
  await browser.client.sync()

  const dueAt = start + 1000 + 3 * day
  const result = phone.read(dueAt)
  assert.deepEqual(laptop.read(dueAt),result)
  assert.deepEqual(browser.read(dueAt),result)
  assert.deepEqual(result.due,[{sessionId, cardId:'R001', stage:2, dueAt}])
  assert.equal(result.reviewCount,2)
  assert.equal(result.history.filter(e=>e.type==='attempt').length,2)
  assert.ok(result.completed.has(sessionId))
  assert.equal(result.audio.get(sessionId).offsetMs,200)
  assert.equal(result.activeMs,2000)
  assert.equal(result.history.length,9)
})

test('expiry after commit keeps the outbox and unacknowledged import until the same learner returns', async () => {
  const server = new Replica()
  const id = '101-102'
  const initial = connect(server,id,(link,login)=>({...link, async push(request) {
    const ack = await link.push(request)
    login.abort()
    return ack
  }}))
  const original = active(id,1)
  initial.client.queue([original],seed)
  await initial.client.sync()
  assert.equal(initial.client.status,'expired')
  assert.equal(initial.client.pending,2)
  assert.equal(initial.state.confirmed.size,0)
  assert.equal(initial.state.lastSync,undefined)
  assert.throws(()=>initial.client.queue([active(id,2)]),{issue:'expired'})
  const restored = connect(server,id,undefined,initial.state)
  await restored.client.sync()
  assert.equal(restored.client.status,'synced')
  assert.equal(restored.client.pending,0)
  restored.client.queue([original],seed)
  assert.equal(restored.client.pending,0)
  assert.equal(restored.read().reviewCount,3)
  assert.equal(restored.read().activeMs,100)
  assert.deepEqual(restored.read().due,seed.cards)
  const reader = connect(server,'browser')
  await reader.client.sync()
  assert.deepEqual(reader.read(),restored.read())
})

test('uploads and catch-up reads use bounded consecutive pages including work queued during a send', async () => {
  const server = new Replica()
  const uploads = [], pulls = []
  const last = batchLimit * 2 + 1
  const writer = connect(server,'phone',link=>({...link, async push(request) {
    uploads.push([request.after,request.events.length])
    const ack = await link.push(request)
    if (uploads.length===1) writer.client.queue([active('phone',last)])
    return ack
  }}))
  writer.client.queue(Array.from({length:last-1},(_,i)=>active('phone',i+1)))
  await writer.client.sync()
  assert.deepEqual(uploads,[[0,batchLimit],[batchLimit,batchLimit],[last-1,1]])
  assert.equal(writer.client.pending,0)
  const reader = connect(server,'laptop',link=>({...link,async pull(request) {
    pulls.push([request.after, request.limit])
    return link.pull(request)
  }}))
  await reader.client.sync()
  assert.deepEqual(pulls,[[0,batchLimit],[batchLimit,batchLimit],[last-1,batchLimit]])
  assert.equal(reader.read().activeMs,last*100)
  assert.deepEqual(reader.read(),writer.read())
})

test('retired devices cannot recreate a deleted journal or its baseline on reconnect', async () => {
  const server = new Replica()
  const id = '101-102'
  const old = connect(server,id)
  old.client.queue([active(id,1)],seed)
  await old.client.sync()
  await old.client.setOnline(false)
  old.client.queue([active(id,2)])
  server.reset(scope)
  await old.client.setOnline(true)
  assert.equal(old.client.status,'deleted')
  assert.equal(old.state.lastSync,undefined)
  assert.equal(old.client.pending,0)
  assert.throws(()=>old.client.queue([active(id,3)]),{issue:'deleted'})
  const next = connect(server,'new')
  await next.client.sync()
  assert.deepEqual(next.read(),old.read())
  assert.equal(next.read().reviewCount,0)
  assert.equal(next.read().history.length,0)
})

test('temporary outages back off, stop while offline and reset after a successful sync', async t => {
  t.mock.timers.enable({apis:['setTimeout','Date'],now:start})
  const server = new Replica()
  let calls = 0, failing = true
  const device = connect(server,'phone',link=>({...link, async push(request) {
    calls++
    if (failing) throw new SyncError('offline')
    return link.push(request)
  }}))
  device.client.queue([active('phone',1)])
  await device.client.sync()
  for (const delay of [1000,2000,4000,8000,16000,32000,32000]) {
    const before = calls
    t.mock.timers.tick(delay - 1)
    await settle()
    assert.equal(calls,before)
    t.mock.timers.tick(1)
    await settle()
    assert.equal(calls,before + 1)
    assert.equal(device.client.pending,1)
    assert.equal(device.client.status,'offline')
  }
  await device.client.setOnline(false)
  t.mock.timers.tick(60_000)
  await settle()
  assert.equal(calls,8)
  failing = false
  await device.client.setOnline(true)
  assert.equal(device.client.status,'synced')
  const savedAt = device.state.lastSync
  failing = true
  device.client.queue([active('phone',2)])
  await device.client.sync()
  t.mock.timers.tick(1000)
  await settle()
  assert.equal(calls,11)
  assert.equal(device.state.lastSync,savedAt)
  device.login.abort()
  t.mock.timers.tick(60_000)
  await settle()
  assert.equal(calls,11)
})

test('unverified pages and receipts retain the whole pending batch until a valid retry', async () => {
  const corrupt = [
    ack => { ack.version = 2 },
    ack => { ack.generation++ },
    ack => { ack.receipts.pop() },
    ack => { ack.receipts[1].eventId = 'wrong-id' },
    ack => { ack.receipts[1].receivedAt = NaN },
    ack => { ack.receipts[1].cursor = '01' },
    ack => { ack.receipts[1].cursor = '1' }, // Well-formed but points at the first event.
    (_, page) => { page.next++ },
    (_, page) => { page.events[1].learnerId = 'demo:Fern' },
    (_, page) => { page.events[1].language = 'zh' },
    (_, page) => { page.events[1].speech = 'private' },
    (_, page) => { page.events[1] = page.events[0] },
    (_, page) => { page.events = []; page.more = true; page.next = page.after }
  ]
  for (const damage of corrupt) {
    const server = new Replica()
    let broken = true
    const phone = connect(server,'phone',link=>({...link,
      async push(request) {
        const ack = await link.push(request)
        if (broken && damage.length===1) damage(ack)
        return ack
      },
      async pull(request) {
        const page = await link.pull(request)
        if (broken && damage.length===2) damage(null,page)
        return page
      }
    }))
    phone.client.queue([active('phone',1),active('phone',2)])
    await phone.client.sync()
    assert.equal(phone.client.status,'invalid',String(damage))
    assert.equal(phone.client.pending,2)
    assert.equal(phone.state.lastSync,undefined)
    if (damage.length===2) assert.equal(phone.state.confirmed.size,0)
    assert.equal(phone.read().activeMs,200)
    broken = false
    await phone.client.sync()
    assert.equal(phone.client.status,'synced')
    assert.equal(phone.client.pending,0)
    assert.equal(phone.read().activeMs,200)
    assert.equal(phone.read().history.length,2)
  }
})

test('another login cannot attach to a learner’s pending queue', () => {
  const server = new Replica()
  const river = connect(server,'phone')
  river.client.queue([active('phone',1)])
  river.login.abort()
  const login = new AbortController()
  const other = server.connect({...scope,learnerId:'demo:Fern'},'phone',login.signal)
  assert.throws(()=>new Device(river.state,other,login.signal),{issue:'invalid'})
  assert.equal(river.client.pending,1)
})

test('going offline during upload pauses remaining batches and verification until reconnect', async () => {
  const server = new Replica()
  let pushes = 0, pulls = 0
  const phone = connect(server,'phone',link=>({...link,
    async push(request) {
      const ack = await link.push(request)
      if (++pushes === 1) await phone.client.setOnline(false)
      return ack
    },
    async pull(request) {
      pulls++
      return link.pull(request)
    }
  }))
  const count = batchLimit + 1
  phone.client.queue(Array.from({length:count},(_,i)=>active('phone',i+1)))
  await phone.client.sync()
  assert.equal(pushes,1)
  assert.equal(pulls,0)
  assert.equal(phone.client.status,'queued')
  assert.equal(phone.client.pending,count)
  await phone.client.setOnline(true)
  assert.equal(phone.client.status,'synced')
  assert.equal(phone.client.pending,0)
  assert.equal(phone.read().activeMs,count*100)
})
