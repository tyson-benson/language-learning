import test from 'node:test'
import assert from 'node:assert/strict'
import {emptyWords,notebook} from '../platform/sync/words.ts'

const scope = {version:1,language:'ja',courseId:'ja-aobane',generation:1}
const key = 'learning.account.words.v1.ja:notes:["ja","こんにちは","phrase","こんにちは","@hello"]'
const value = notes=>JSON.stringify({notes,tags:[],archivedAt:0})
const row = (notes,revision)=>({key,value:value(notes),revision})
const open = (state=emptyWords())=>notebook(state,scope,()=>{},()=>{})
const page = (after,items,conflicts=[])=>({...scope,after,next:items.at(-1)?.revision??after,more:false,items,conflicts})

test('a later edit can follow an in-flight save without a spurious conflict',()=>{
  const book = open()
  book.storage.setItem(key,value('first'))
  const sent = book.request()
  book.storage.setItem(key,value('second'))
  assert.ok(book.accept(sent,page(0,[row('first',1)])))
  assert.deepEqual(book.request().changes,[{key,value:value('second'),base:1}])
  assert.equal(book.accept(book.request(),page(1,[row('second',2)])),false)
  assert.equal(book.pending,0)
  assert.equal(book.storage.getItem(key),value('second'))
})

test('two devices editing a note preserve both choices offline and rebase only the chosen draft',()=>{
  for (const mine of [true,false]) {
    const state = emptyWords()
    const book = open(state)
    book.accept(book.request(),page(0,[row('initial',1)]))
    book.storage.setItem(key,value('local'))
    const remote = row('remote',2)
    assert.equal(book.accept(book.request(),page(1,[remote],[remote])),false)
    const restart = open(structuredClone(state))
    assert.deepEqual(restart.storage.conflicts(),[{key,local:value('local'),remote:value('remote')}])
    assert.equal(restart.pending,1)
    assert.deepEqual(restart.request().changes,[])
    assert.throws(()=>restart.storage.setItem(key,value('overwrite')))
    restart.storage.resolve(key,mine)
    assert.equal(restart.storage.getItem(key),value(mine?'local':'remote'))
    assert.deepEqual(restart.request().changes,mine?[{key,value:value('local'),base:2}]:[])
  }
})

test('lost notebook responses retry idempotently and foreign pages cannot replace private work',()=>{
  const state = emptyWords()
  const book = open(state)
  book.storage.setItem(key,value('mine'))
  const sent = book.request()
  assert.throws(()=>book.accept(sent,{...page(0,[row('other',1)]),generation:2}))
  assert.throws(()=>book.accept(sent,{...page(0,[row('other',1)]),language:'zh'}))
  assert.throws(()=>book.storage.setItem(key.replace('account','guest'),value('other')))
  assert.equal(state.after,0)
  const retry = open(structuredClone(state))
  assert.deepEqual(retry.request(),sent)
  assert.equal(retry.accept(sent,page(0,[row('mine',1)])),false)
  assert.equal(retry.pending,0)
  assert.equal(retry.storage.length,1)
})

test('a draft reverted before sync is acknowledged even when SQL has no new revision',()=>{
  const book = open()
  book.accept(book.request(),page(0,[row('original',1)]))
  book.storage.setItem(key,value('temporary'))
  book.storage.setItem(key,value('original'))
  assert.equal(book.accept(book.request(),page(1,[])),false)
  assert.equal(book.pending,0)
  book.storage.setItem(key,value('changed'))
  const sent = book.request()
  assert.throws(()=>book.accept(sent,page(1,[])))
  assert.deepEqual(book.request(),sent)
})
