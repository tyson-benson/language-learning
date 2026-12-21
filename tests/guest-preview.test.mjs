import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import test from 'node:test'
import vm from 'node:vm'
import {readCourse} from '../tools/course-reader.cjs'
import ProgressIds from '../web/shared/progress-ids.js'
import {openGuestStore} from '../platform/guest-store.ts'
import {previewGuest} from '../platform/learner/guest-preview.ts'

const course = {id:'ja-aobane', language:'ja'}
const content = readCourse(course.id)
const legacySlots = vm.runInNewContext(readFileSync(
  new URL('../web/courses/ja/aobane/legacy-slots.js', import.meta.url), 'utf8') + '\nlegacySlots')
const progressIds = ProgressIds.create({...content, aliases:content.courseMap.aliases, legacySlots})
const context = {
  content, progressIds,
  fresh: () => ({current:0, tracks:[0,3,6,9], sessions:Array.from(content.scenes,()=>({})), cards:{}}),
  loadSession: async () => {}
}
const saved = {
  ...context.fresh(), history:7, cards:{'0-0':{stage:1,at:12345}},
  arrivals:{'B01-01':{done:true}}, meetRen:{index:1,position:2}
}
const session = () => new AbortController().signal
const source = (recovery,health='mirrored') => ({
  ...context, store:{recovery:async()=>recovery, health}
})

test('verified local guest save yields four counts without touching storage or exposing a snapshot',async t=>{
  const key = 'language-learning.'+course.id+'.v1'
  const snapshot = JSON.stringify(progressIds.snapshot(saved))
  const disk = new Map([[key,snapshot],['language-learning.guest.profile.v1','private']])
  const before = [...disk]
  const storage = {
    getItem:k=>disk.get(k) ?? null,
    setItem:(k,v)=>disk.set(k,v),
    removeItem:k=>disk.delete(k)
  }
  const prior = Object.getOwnPropertyDescriptor(globalThis,'localStorage')
  Object.defineProperty(globalThis,'localStorage',{value:storage,configurable:true})
  t.after(()=>prior ? Object.defineProperty(globalThis,'localStorage',prior) : delete globalThis.localStorage)
  const store = await openGuestStore({key},course)
  t.after(()=>store.close())
  const expected = {status:'ready',counts:{completed:1,cards:1,reviews:7,bookmarks:1}}
  assert.deepEqual(await previewGuest({...context,store},session()),expected)
  assert.deepEqual(await previewGuest(source({current:saved}),session()),expected)
  assert.deepEqual([...disk],before)
})

test('empty, damaged, conflicting and unsupported saves never offer partial totals or restore actions',async()=>{
  assert.deepEqual(await previewGuest(source({}),session()),{status:'empty'})
  const copy = {state:saved,apply:()=>assert.fail('Must not apply a restore')}
  for (const recovery of [{current:saved,local:copy},{current:saved,mirror:copy},{damaged:true},
    {current:{...saved,history:-1}}]) {
    assert.deepEqual(await previewGuest(source(recovery),session()),{status:'conflict'})
  }
  const unknown = {...saved,arrivals:{'unrecognised-session':{done:true}}}
  assert.deepEqual(await previewGuest(source({current:unknown}),session()),{status:'unavailable'})
})

test('unreadable storage, missing packages and changed browser copies cannot expose stale counts',async()=>{
  const blocked = async()=>{throw Error('private data')}
  assert.deepEqual(await previewGuest({...context,store:{recovery:blocked}},session()),{status:'unavailable'})
  const scope = source({current:saved})
  assert.deepEqual(await previewGuest({...scope,loadSession:blocked},session()),{status:'unavailable'})
  scope.loadSession = async()=>{scope.store.health='conflict'}
  assert.deepEqual(await previewGuest(scope,session()),{status:'conflict'})
})

test('session expiry before opening or during verification discards the preview and skips further loads',async()=>{
  const expired = AbortSignal.abort()
  let reads = 0
  const store = {recovery:async()=>{reads++;return {current:saved}}}
  assert.equal(await previewGuest({...context,store},expired),undefined)
  assert.equal(reads,0)

  const controller = new AbortController()
  const current = {...saved,audioLessons:{'badge-mix-up':{index:0,position:2}}}
  let loads = 0
  const scope = source({current})
  scope.loadSession = async()=>{loads++;controller.abort()}
  assert.equal(await previewGuest(scope,controller.signal),undefined)
  assert.equal(loads,1)
})

test('the optional lesson link comes only from the verified save and current track catalogue',async()=>{
  const id = 'B01-E01-S001', title = 'Meet Ren'
  const track = {id:'core',lessons:[{id,title,other:'omit'}]}
  const current = {...saved,lastSession:{core:id}}
  const ready = await previewGuest(source({current}),session(),track)
  assert.equal(ready.status,'ready')
  assert.deepEqual(ready.lesson,{id,title})
  assert.equal((await previewGuest(source({current}),session())).lesson,undefined)
  assert.equal((await previewGuest(source({current}),session(),{...track,id:'love'})).lesson,undefined)
  assert.equal((await previewGuest(source({current}),session(),{...track,lessons:[]})).lesson,undefined)
  assert.deepEqual(await previewGuest(source({current,damaged:true}),session(),track),{status:'conflict'})
  assert.deepEqual(await previewGuest(source({current:{...saved,lastSession:{core:'unknown'}}}),session(),track),
    {status:'unavailable'})
})
