import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Replica} from '../platform/sync/replica.ts'
import {batchLimit, SyncError} from '../platform/sync/protocol.ts'

const course = {language:'ja', courseId:'ja-aobane'}
const scope = {...course, learnerId:'river'}
const phone = '104-523'
const first = {...course, version:1, generation:1, after:0}
const page = {...first, limit:batchLimit}
const sessionId = 'B01-E01-S009'
const event = (n, extra = {}) => ({...course, version:1, deviceId:phone, eventId:phone + ':' + n,
  revision:'first', sessionId, occurredAt:n * 100, sequence:n, type:'active', durationMs:300, ...extra})
const baseline = () => ({key:'guest:' + phone + ':0', completed:[sessionId], reviewCount:4,
  cards:[{sessionId,cardId:'R01',stage:2,dueAt:100}]})
const fails = issue => error => error instanceof SyncError && error.issue === issue &&
  !error.message.includes('private')

test('an uncertain write gets the original receipts and late evidence gets the next cursor', async () => {
  let now = 700
  const server = new Replica(() => now)
  const link = server.connect(scope, phone, new AbortController().signal)
  const sent = event(4)
  const ack = await link.push({...first, events:[sent, sent]})
  assert.deepEqual(ack.receipts, Array(2).fill({eventId:sent.eventId, cursor:'1', receivedAt:700}))
  sent.durationMs = 1000
  ack.receipts[0].receivedAt = 0
  now = 800
  const retry = Object.fromEntries(Object.entries(event(4)).reverse())
  assert.equal((await link.push({...first, events:[retry]})).receipts[0].receivedAt, 700)

  await assert.rejects(link.push({...first, events:[retry,event(1)]}), fails('stale'))
  const receipt = await link.push({...first, after:1, events:[retry,event(1)]})
  assert.deepEqual(receipt.receipts.map(item => item.cursor), ['1','2'])
  const a = await link.pull({...page, limit:1})
  assert.deepEqual(a.events, [event(4)])
  assert.equal(a.more,true)
  assert.equal(a.next,1)
  a.events[0].durationMs = 5
  const b = await link.pull({...page, after:a.next})
  assert.deepEqual(b.events, [event(1)])
  assert.equal(b.more,false)
  assert.equal(b.next,2)
  assert.deepEqual((await link.pull(page)).events,[event(4),event(1)])
  assert.deepEqual((await link.pull({...page, after:2})).events,[])
  await assert.rejects(link.pull({...page, after:3}), fails('stale'))
})

test('two simultaneous uploads retry only the stale writer and commit conflicts atomically', async () => {
  const server = new Replica()
  const channel = () => server.connect(scope, phone, new AbortController().signal)
  const left = channel(), right = channel()
  const race = await Promise.allSettled([left.push({...first,events:[event(1)]}),right.push({...first,events:[event(2)]})])
  assert.equal(race[0].status,'fulfilled')
  assert.ok(fails('stale')(race[1].reason))
  for (const events of [[event(2),event(1,{durationMs:1})], [event(2),event(2,{durationMs:1})]]) {
    await assert.rejects(right.push({...first, after:1, events, seed:baseline()}), fails('conflict'))
  }
  const before = await right.pull(page)
  assert.equal(before.seed,undefined)
  assert.deepEqual(before.events,[event(1)])
  await right.push({...first, after:before.next, events:[event(2)]})
  assert.deepEqual((await left.pull(page)).events,[event(1),event(2)])
})

test('a connection pins the authenticated learner, device, course and session', async () => {
  const server = new Replica()
  const session = new AbortController()
  const who = {...scope}
  const link = server.connect(who, phone, session.signal)
  who.learnerId = 'fern'
  const request = {...first, events:[event(1)]}
  for (const patch of [{version:2},{language:'zh'},{courseId:'ja-other'},{learnerId:'fern'},
    {after:0.5},{events:[]},{events:new Array(batchLimit+1).fill(event(1))},
    ...[{learnerId:'river'},{deviceId:'other'},{language:'zh'},{courseId:'ja-other'},
      {sequence:0},{speech:'private'},{durationMs:NaN}].map(change => ({events:[event(1),event(2,change)]}))]) {
    await assert.rejects(link.push({...request, ...patch}), fails('invalid'))
  }
  for (const patch of [{limit:0},{limit:batchLimit+1},{after:-1},{token:'private'}])
    await assert.rejects(link.pull({...page, ...patch}), fails('invalid'))
  assert.equal((await link.pull(page)).next,0)
  await link.push(request)
  const other = server.connect(who, phone, session.signal)
  assert.deepEqual((await other.pull(page)).events,[])
  await other.push({...first, events:[event(1,{durationMs:900})]})
  const courseId = 'ja-other'
  const adjacent = server.connect({...scope, courseId}, phone, session.signal)
  await assert.rejects(adjacent.push({...first, courseId, events:[event(1,{courseId})]}), fails('conflict'))
  await adjacent.push({...first,courseId,events:[event(2,{courseId})]})
  assert.deepEqual((await link.pull(page)).events,[event(1)])
  session.abort()
  await assert.rejects(link.pull(page), fails('expired'))
  await assert.rejects(link.push(request), fails('expired'))
})

test('a baseline can arrive after other history, but may only be imported once', async () => {
  const server = new Replica()
  const session = new AbortController().signal
  const read = server.connect(scope,'900',session)
  const write = server.connect(scope,phone,session)
  await read.push({...first,events:[event(8,{deviceId:'900'})]})
  const seed = baseline()
  const initial = {...first, after:1, seed, events:[]}
  for (const bad of [{learnerId:'river'},{key:'guest:900:0'},{key:'guest:'+phone+':-1'},
    {reviewCount:-1}, {completed:[sessionId,sessionId]}, {cards:[...seed.cards,...seed.cards]},
    {cards:[{...seed.cards[0],speech:'private'}]}, {completed:['invalid text']}])
    await assert.rejects(write.push({...initial,seed:{...seed,...bad}}),fails('invalid'))
  await assert.rejects(write.push({...initial,after:0}),fails('stale'))
  const ack = await write.push(initial)
  assert.deepEqual(ack.receipts,[])
  assert.equal(ack.seedKey,seed.key)
  assert.deepEqual(await write.push(initial),ack)
  seed.cards[0].dueAt = 1
  await assert.rejects(write.push(initial),fails('conflict'))
  await assert.rejects(read.push({...initial,seed:{...baseline(),key:'guest:900:0'}}),fails('conflict'))
  const last = await read.pull({...page,after:1})
  assert.deepEqual(last.seed,baseline())
  assert.equal(last.next,1)
  last.seed.completed.length = 0
  assert.deepEqual((await write.pull(page)).seed,baseline())
})

test('reset retires stale connections, guest devices and event IDs without deleting a second course', async () => {
  const server = new Replica()
  const session = new AbortController().signal
  const old = server.connect(scope,phone,session)
  const courseId = 'ja-other'
  const second = server.connect({...scope,courseId},phone,session)
  await second.push({...first,courseId,events:[event(2,{courseId})]})
  await old.push({...first,events:[event(1)],seed:baseline()})
  server.reset(scope)
  const generation = server.generation(scope)
  assert.equal(generation,2)
  const retry = {...first,generation,events:[],seed:baseline()}
  for (const link of [old, server.connect(scope,phone,session)]) {
    await assert.rejects(link.push(retry),fails('deleted'))
    await assert.rejects(link.pull(page),fails('deleted'))
  }
  const fresh = server.connect(scope,'new',session)
  await assert.rejects(fresh.pull(page),fails('deleted'))
  await assert.rejects(fresh.push({...first,generation,events:[event(1,{deviceId:'new'})]}),fails('deleted'))
  const empty = await fresh.pull({...page,generation})
  assert.equal(empty.seed,undefined)
  assert.equal(empty.next,0)
  await fresh.push({...first,generation,events:[event(3,{deviceId:'new'})]})
  assert.deepEqual((await second.pull({...page,courseId})).events,[event(2,{courseId})])
})
