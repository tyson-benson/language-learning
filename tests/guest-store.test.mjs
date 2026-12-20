import test from 'node:test'
import assert from 'node:assert/strict'
import { IDBFactory } from 'fake-indexeddb'
import Learning from '../web/shared/platform.js'
import { openGuestStore, parseGuestBackup } from '../platform/guest-store.ts'
import { replayLearning } from '../platform/learning-events.ts'

const course = { id: 'ja-aobane', language: 'ja', legacyKey: 'aobane.story.v1', revision: 'rev-2' }
const sessionId = 'B01-E01-S009'
const fresh = () => ({
  current: 0, sessions: [{}], cards: {}, history: 0, arrivals: {}, audioLessons: {},
  progressIds: { version: 2, tracks: ['core'], scenes: {0: 'B01-E03-S001'}, cards: {},
    arrivals: {'B01-09': sessionId}, audio: {'badge-mix-up': sessionId} }
})

function fixture() {
  const data = new Map()
  const storage = {
    getItem: key => data.get(key) ?? null,
    setItem: (key, raw) => data.set(key, raw),
    removeItem: key => data.delete(key)
  }
  Object.defineProperty(globalThis, 'localStorage', { configurable: true, value: storage })
  globalThis.indexedDB = new IDBFactory()
  const store = Learning.progress(course, () => storage)
  const request = op => new Promise((resolve, reject) => {
    op.onsuccess = () => resolve(op.result)
    op.onerror = () => reject(op.error)
  })
  async function inspect() {
    const db = await request(indexedDB.open(store.key + '.guest'))
    try {
      const tx = db.transaction(['progress', 'outbox'])
      const [raw, events] = await Promise.all([request(tx.objectStore('progress').get('current')),
        request(tx.objectStore('outbox').getAll())])
      return { raw, events }
    } finally { db.close() }
  }
  return { storage, key: store.key, inspect, open: () => openGuestStore(store, course) }
}

test('legacy grades and bookmarks survive migration, reload and export with no backfilled events', async () => {
  const { storage, key, open, inspect } = fixture()
  const old = { current: 0, sessions: [{ done: true }], cards: { '0-0': {stage: 2, at: 4096} },
    history: 9, meetRen: {index: 2, position: .32} }
  storage.setItem(course.legacyKey, JSON.stringify(old))
  const store = await open()
  const state = store.load(fresh)
  state.progressIds.cards['0-0'] = ['B01-E03-S001', 'R001']
  assert.equal(store.save(state), true)
  await store.flush()
  assert.equal(store.health, 'mirrored')
  assert.equal(storage.getItem(course.legacyKey), JSON.stringify(old))
  assert.deepEqual(await inspect(), { raw: storage.getItem(key), events: [] })
  const text = await store.backup()
  assert.deepEqual(parseGuestBackup(text, course), state)
  assert.throws(() => parseGuestBackup(text, { ...course, id: 'ja-other' }))
  assert.throws(() => parseGuestBackup(text.replace('"stage":2', '"stage":-1'), course))
  await store.close()
  const again = await open()
  assert.equal(again.health, 'mirrored')
  assert.deepEqual(again.load(fresh).cards, old.cards)
  await again.close()
})

test('new audio, practice and completion events commit with matching, immutable ID-indexed snapshots', async () => {
  const { open, inspect, storage, key } = fixture()
  const store = await open()
  const state = store.load(fresh)
  store.save(state)
  state.audioLessons['badge-mix-up'] = { chapterId:'C02', cueId:'Q001', position:2.03, cueOffset:.25, delivery:'clear' }
  state.arrivals['B01-09'] = { inProgress:true, step:0, attempt:{stepId:'A009',rounds:[{turn:1}]} }
  store.save(state)
  store.save(state)
  state.arrivals['B01-09'] = { done:true }
  store.save(state)
  state.history = 88
  await store.flush()
  const { raw, events } = await inspect()
  assert.equal(raw, storage.getItem(key))
  assert.equal(JSON.parse(raw).history, 0)
  assert.equal(events.length, 3)
  const result = replayLearning(events, events[0], Date.now())
  assert.equal(result.audio.get(sessionId).offsetMs, 250)
  assert.equal(result.history.find(e => e.type === 'practice').turnId, 'T002')
  assert.ok(result.completed.has(sessionId))
  assert.deepEqual(result.history.map(e => e.sequence), [1,2,3])
  await store.close()
})

test('an old tab or a stale copy cannot overwrite a newer revision or undo an explicit reset', async () => {
  const { storage, key, open, inspect } = fixture()
  const first = await open(), second = await open()
  const state = fresh()
  first.save(state)
  await first.flush()
  const early = storage.getItem(key)
  state.sessions[0].done = true
  first.save(state)
  await first.flush()
  assert.equal(second.save(fresh()), false)
  assert.equal(second.health, 'conflict')
  assert.equal(second.reset(fresh()), false)
  const latest = storage.getItem(key)
  storage.setItem(key, early)
  const stale = await open()
  assert.equal(stale.health, 'conflict')
  assert.equal(stale.save(fresh()), false)
  await assert.rejects(stale.backup())
  assert.equal((await inspect()).raw, latest)
  storage.setItem(key, latest)
  assert.equal(first.reset(fresh()), true)
  await first.flush()
  const result = await inspect()
  assert.deepEqual(result.events, [])
  assert.equal(JSON.parse(result.raw).sessions[0].done, undefined)
  assert.equal(stale.save(state), false)
  await Promise.all([first.close(), second.close(), stale.close()])
})

test('clearing the primary save cannot restore old progress from the mirror or legacy key', async () => {
  const { storage, key, open } = fixture()
  const previous = await open()
  previous.save({ ...fresh(), history: 9 })
  await previous.close()
  storage.removeItem(key)
  storage.setItem(course.legacyKey, JSON.stringify({ ...fresh(), history: 3 }))
  const store = await open()
  assert.equal(store.health, 'conflict')
  assert.equal(store.load(fresh).history, 0)
  assert.equal(store.save(fresh()), false)
  assert.equal(storage.getItem(key), null)
  await store.close()
})

test('corrupt JSON, unknown versions and ambiguous IDs leave the existing save untouched', async () => {
  for (const raw of ['{', '{}', '{"__proto__":{}}', JSON.stringify({ ...fresh(), progressIds:{version:99} }),
    JSON.stringify({...fresh(), progressIds:{...fresh().progressIds, cards:{a:['s','r'],b:['s','r']}}})]) {
    const { storage, key, open } = fixture()
    storage.setItem(key, raw)
    const store = await open()
    assert.equal(store.health, 'invalid')
    assert.deepEqual(store.load(fresh), fresh())
    assert.equal(store.save(fresh()), false)
    assert.equal(storage.getItem(key), raw)
    await store.close()
  }
})

test('IndexedDB failure retains synchronous local saves while quota failures remain visible', async () => {
  const { open, storage, key } = fixture()
  globalThis.indexedDB = undefined
  const store = await open()
  assert.equal(store.health, 'local-only')
  assert.equal(store.save(fresh()), true)
  assert.equal(parseGuestBackup(await store.backup(), course).history, 0)
  const good = storage.getItem(key)
  storage.setItem = () => { throw Error('Quota') }
  assert.equal(store.save({ ...fresh(), history: 10 }), false)
  assert.equal(store.health, 'unavailable')
  assert.equal(storage.getItem(key), good)
  await store.close()
  storage.getItem = () => { throw Error('Blocked') }
  const denied = await open()
  assert.equal(denied.health, 'unavailable')
  assert.equal(denied.save(fresh()), false)
  await denied.close()
})

test('reopening catches up an interrupted mirror without guessing events or reviving pre-reset evidence', async () => {
  const { open, inspect, key, storage } = fixture()
  const initial = await open()
  initial.save(fresh())
  const before = fresh()
  before.sessions[0].done = true
  initial.save(before)
  await initial.close()
  assert.equal((await inspect()).events.length, 1)
  const db = indexedDB
  globalThis.indexedDB = undefined
  const offline = await open()
  assert.equal(offline.reset(fresh()), true)
  await offline.close()
  globalThis.indexedDB = db
  const restored = await open()
  assert.equal(restored.load(fresh).sessions[0].done, undefined)
  restored.save(restored.load(fresh))
  await restored.flush()
  assert.deepEqual(await inspect(), { raw: storage.getItem(key), events: [] })
  await restored.close()
})

test('same revision with different progress is ambiguous and both copies are protected', async () => {
  const { open, inspect, storage, key } = fixture()
  const initial = await open()
  initial.save(fresh())
  await initial.close()
  const disk = await inspect()
  const other = JSON.stringify({ ...JSON.parse(disk.raw), history: 90 })
  storage.setItem(key, other)
  const ambiguous = await open()
  assert.equal(ambiguous.health, 'conflict')
  assert.equal(ambiguous.save(fresh()), false)
  assert.deepEqual(await inspect(), disk)
  assert.equal(storage.getItem(key), other)
  await ambiguous.close()
})

test('rapid chapter checkpoints retain only the last unsent position per session', async () => {
  const { open, inspect } = fixture()
  const store = await open()
  const progress = fresh()
  store.save(progress)
  for (const position of [0, 3, 6, 9]) {
    progress.audioLessons['badge-mix-up'] = { chapterId:'C02', delivery:'natural', position }
    store.save(progress)
  }
  await store.close()
  const { events } = await inspect()
  assert.equal(events.length, 1)
  assert.equal(events[0].offsetMs, 9000)
  assert.equal(events[0].sequence, 4)
})

test('a damaged last-session reference cannot replace a valid backup', async () => {
  const { open, storage, key } = fixture()
  const guest = await open()
  guest.save({ ...fresh(), lastSession:{core:sessionId} })
  await guest.flush()
  const good = storage.getItem(key)
  assert.equal(guest.save({ ...fresh(), lastSession:'unknown' }),false)
  assert.equal(storage.getItem(key),good)
  await guest.close()
})

test('replacing a save is explicit, preserves grades and bookmarks and allows undo after reload', async () => {
  const {open,inspect,storage,key} = fixture()
  const store = await open()
  const before = fresh()
  store.save(before)
  before.sessions[0].done = true
  store.save(before)
  const options = await store.recovery()
  const first = await inspect()
  assert.equal(first.events.length,1)
  const next = {...fresh(), history:12, cards:{'0-0':{at:123456789,stage:4}},
    meetRen:{chapterId:'C02',cueId:'Q003',cueOffset:.12,position:3.2}}
  const file = JSON.stringify({version:1,language:'ja',courseId:course.id,exportedAt:12,state:next})
  assert.throws(() => options.file(file.replace('ja-aobane','ja-other')))
  const view = options.file(file)
  assert.deepEqual(view.state,next)
  assert.equal(storage.getItem(key),first.raw)
  assert.deepEqual(await inspect(),first)
  await view.apply()
  assert.equal(store.save(before),false)
  const reread = await open()
  assert.equal(reread.health,'mirrored')
  assert.deepEqual(parseGuestBackup(await reread.backup(),course),next)
  assert.deepEqual((await inspect()).events,[])
  const undo = (await reread.recovery()).undo
  assert.deepEqual(undo.state,before)
  await undo.apply()
  const original = await open()
  assert.deepEqual(parseGuestBackup(await original.backup(),course),before)
  original.reset(fresh())
  assert.equal((await original.recovery()).undo,undefined)
  assert.equal(storage.getItem(key+'.before-restore'),null)
  await original.close()
})

test('a broken or missing primary needs an explicit choice to recover the mirror',async () => {
  for (const bad of ['{broken',null]) {
    const {open,storage,key,inspect} = fixture()
    const store = await open()
    store.save({...fresh(),history:33})
    await store.close()
    if (bad) storage.setItem(key,bad)
    else storage.removeItem(key)
    const broken = await open()
    const view = (await broken.recovery()).mirror
    assert.equal(view.state.history,33)
    assert.equal(storage.getItem(key),bad)
    await view.apply()
    const next = await open()
    assert.equal(next.load(fresh).history,33)
    assert.equal((await inspect()).raw,storage.getItem(key))
    await next.close()
  }
})

test('a concurrent edit or insufficient space invalidates replacement without losing the original',async () => {
  for (const failure of ['stale','quota','undo']) {
    const {open,storage,key,inspect} = fixture()
    const store = await open()
    store.save({...fresh(),history:1})
    const options = await store.recovery()
    const view = options.file(JSON.stringify({version:1,language:'ja',courseId:course.id,exportedAt:1,state:fresh()}))
    if (failure === 'stale') {
      const other = await open()
      other.save({...fresh(),history:3})
      await other.close()
    } else {
      const write = storage.setItem
      storage.setItem = (k,value) => {
        if (k === (failure === 'quota' ? key : key+'.before-restore')) throw Error('Quota')
        write(k,value)
      }
    }
    const original = await inspect()
    await assert.rejects(view.apply())
    assert.equal(storage.getItem(key),original.raw)
    assert.deepEqual(await inspect(),original)
    assert.equal(storage.getItem(key+'.before-restore'),null)
    await store.close()
  }
})

test('two conflicting valid copies require a choice and preserve the other for undo',async () => {
  const {open,storage,key} = fixture()
  const store = await open()
  store.save({...fresh(),history:15})
  await store.close()
  storage.setItem(key,JSON.stringify({...JSON.parse(storage.getItem(key)),history:8}))
  const conflict = await open()
  const options = await conflict.recovery()
  assert.equal(options.file,undefined)
  assert.equal(options.local.state.history,8)
  assert.equal(options.mirror.state.history,15)
  await options.local.apply()
  const restored = await open()
  assert.equal(restored.load(fresh).history,8)
  assert.equal((await restored.recovery()).undo.state.history,15)
  await restored.close()
})

test('a damaged IndexedDB copy can be repaired from an intact local save',async () => {
  const {open,key,inspect,storage} = fixture()
  const first = await open()
  first.save({...fresh(),history:8})
  await first.close()
  await new Promise((resolve,reject)=>{
    const request = indexedDB.open(key+'.guest')
    request.onsuccess = () => {
      const db = request.result
      const tx = db.transaction('progress','readwrite')
      tx.objectStore('progress').put('{broken','current')
      tx.oncomplete = () => {db.close(); resolve()}
      tx.onabort = reject
    }
    request.onerror = reject
  })
  const broken = await open()
  assert.equal(broken.health,'invalid')
  const result = await broken.recovery()
  assert.equal(result.mirror,undefined)
  assert.equal(result.local.state.history,8)
  assert.equal(result.local.hasUndo,false)
  await result.local.apply()
  assert.equal((await inspect()).raw,storage.getItem(key))
  const fixed = await open()
  assert.equal(fixed.health,'mirrored')
  assert.equal(fixed.load(fresh).history,8)
  await fixed.close()
})

test('a reset on another installation never hides a valid backup with a lower revision',async () => {
  const {open,key,storage} = fixture()
  const first = await open()
  first.save({...fresh(),history:31})
  await first.close()
  const stamp = {id:'another-device',revision:20,resetAt:20,sequence:0}
  storage.setItem(key,JSON.stringify({...fresh(),guestMirror:stamp}))
  const store = await open()
  const options = await store.recovery()
  assert.equal(options.mirror.state.history,31)
  assert.equal(options.local.state.history,0)
  await store.close()
})

test('course validation preserves the usable copy for undo even when the local record decodes',async () => {
  const {open,key,storage,inspect} = fixture()
  const first = await open()
  first.save({...fresh(),history:22})
  await first.close()
  const before = await inspect()
  const bad = JSON.stringify({...JSON.parse(before.raw),sessions:[{read:'invalid'}]})
  storage.setItem(key,bad)
  const store = await open()
  const options = await store.recovery(async data => !data.sessions[0].read)
  assert.equal(options.current,undefined)
  assert.equal(options.local,undefined)
  assert.equal(options.mirror.state.history,22)
  const file = options.file(JSON.stringify({version:1,language:'ja',courseId:course.id,exportedAt:1,state:fresh()}))
  assert.equal(file.hasUndo,true)
  assert.equal(storage.getItem(key),bad)
  assert.deepEqual(await inspect(),before)
  await file.apply()
  const restored = await open()
  assert.equal((await restored.recovery()).undo.state.history,22)
  await restored.close()
})

test('a concurrent edit during course validation cancels the preview',async () => {
  const {open,key,storage} = fixture()
  const first = await open()
  first.save(fresh())
  await first.close()
  storage.setItem(key,'{broken')
  const store = await open()
  const newer = JSON.stringify({...fresh(),history:4})
  await assert.rejects(store.recovery(async () => {
    storage.setItem(key,newer)
    return true
  }), /changed during verification/)
  assert.equal(storage.getItem(key),newer)
  await store.close()
})
