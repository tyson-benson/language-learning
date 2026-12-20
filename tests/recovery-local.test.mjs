import test from 'node:test'
import assert from 'node:assert/strict'
import Learning from '../web/shared/platform.js'
import {openGuestStore,parseGuestBackup} from '../platform/guest-store.ts'

test('file recovery in a local-only browser remains scoped to the chosen course', async () => {
  const data = new Map()
  const storage = {
    getItem: key=>data.get(key) ?? null,
    setItem: (key,value)=>data.set(key,value),
    removeItem: key=>data.delete(key)
  }
  Object.defineProperty(globalThis,'localStorage',{configurable:true,value:storage})
  globalThis.indexedDB = undefined
  const open = course => openGuestStore(Learning.progress(course,()=>storage),course)
  const a = {language:'ja',id:'ja-aobane'}, b = {language:'zh',id:'zh-journey'}
  const fresh = () => ({current:0,sessions:[{}],cards:{},history:0})
  const ja = await open(a), zh = await open(b)
  ja.save({...fresh(),history:4})
  const original = {...fresh(),cards:{'0-0':{stage:3,at:4567}},history:2}
  zh.save(original)
  const file = await zh.backup()
  zh.save({...fresh(),history:5})
  const first = await zh.recovery()
  const japaneseBackup = await ja.backup()
  assert.throws(()=>first.file(japaneseBackup))
  const preview = first.file(file)
  assert.equal(zh.load(fresh).history,5)
  await preview.apply()
  await assert.rejects(preview.apply())
  const next = await open(b)
  assert.deepEqual(parseGuestBackup(await next.backup(),b),original)
  const undo = (await next.recovery()).undo
  assert.equal(undo.state.history,5)
  next.save({...fresh(),history:6})
  await assert.rejects(undo.apply())
  assert.equal(next.load(fresh).history,6)
  assert.equal(ja.load(fresh).history,4)
  await next.close()
  await ja.close()
})
