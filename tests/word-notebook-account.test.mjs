import {test} from 'node:test'
import assert from 'node:assert/strict'
import {capture} from '../platform/dictionary/capture.ts'
import {prefix} from '../platform/dictionary/contract.ts'
import {readWords, annotate, includesWord, conflicts, wordExport} from '../platform/dictionary/notebook.ts'

function book(accountWords=true, rows=new Map()) {
  return {
    accountWords,rows,
    get length() { return rows.size },
    key(index) { return [...rows.keys()][index] ?? null },
    getItem(key) { return rows.get(key) ?? null },
    setItem(key,value) { rows.set(key,value) }
  }
}
const example = {
  word:{text:'こんにちは',kana:'こんにちは',roman:'konnichiwa',meaning:'Hello · Good afternoon',
    role:'phrase',label:'Expression',note:'Write は.',usage:'A daytime greeting.'},
  source:{kind:'transcript',course:'ja-aobane',track:'Aobane',session:'B01-E01-S001',
    lesson:'B01-E01-S001',title:'Meet Ren',model:'emiHello',slot:0,example:'こんにちは。',translation:'Hello.'},
  savedAt:42
}
const view = storage => readWords(storage,'ja').words

test('account examples cross courses and keep their notes when the greeting gloss changes',()=>{
  const storage = book()
  capture(storage,'ja',example)
  const [word] = view(storage)
  annotate(storage,'ja',word,' Listen again ','intro、greeting, intro',false)
  const revision = {...example,word:{...example.word,meaning:'Hello'},savedAt:43}
  capture(storage,'ja',revision)
  capture(storage,'ja',{...revision,source:{...revision.source,course:'ja-harbour',title:'Arrival'},savedAt:44})
  const second = book(true,new Map(storage.rows))
  const [copy] = view(second)
  assert.equal(view(second).length,1)
  assert.equal(copy.encounters.length,2)
  assert.equal(copy.senseId,word.senseId)
  assert.equal(copy.personal.notes,'Listen again')
  assert.deepEqual(copy.personal.tags,['intro','greeting'])
  assert.ok(includesWord(copy,'intro Arrival'))
  assert.ok([...storage.rows.keys()].every(k=>k.startsWith('learning.account.words.v1.ja:')))
  assert.equal(readWords(second,'zh').words.length,0)
  assert.equal(view(book(false,storage.rows)).length,0)
  assert.equal(view(book()).length,0)
  annotate(second,'ja',copy,'My greeting','revision',true)
  assert.equal(view(second)[0].archived,true)
  assert.throws(()=>annotate(second,'ja',copy,'stale','',false),/another tab/)
  const json = wordExport(view(second),'ja',new URL('https://example.org/?code=secret'))
  assert.doesNotMatch(json,/secret|revision":|learning.account/)
  assert.equal(JSON.parse(json).words[0].notes,'My greeting')
  annotate(second,'ja',view(second)[0],'My greeting','revision',false)
  assert.equal(view(second)[0].archived,false)
})

test('separate meanings, readings and topics never inherit another sense’s notes',()=>{
  const storage = book()
  const sense = {...example,word:{...example.word,role:'particle',text:'に',kana:'に',meaning:'Result'}}
  capture(storage,'ja',sense)
  const [saved] = view(storage)
  annotate(storage,'ja',saved,'Keep separate','',false)
  capture(storage,'ja',{...sense,word:{...sense.word,meaning:'Time'}})
  capture(storage,'ja',{...sense,word:{...sense.word,kana:'ニ'}})
  const source = {kind:'reference',course:'ja-aobane',reference:'colours',track:'Foundations',
    title:'Colours',example:'黄色',translation:'Yellow'}
  capture(storage,'ja',{word:{...example.word,text:'黄色',role:'reference'},source,savedAt:43})
  assert.equal(view(storage).length,4)
  assert.equal(view(storage).filter(w=>w.personal.notes).length,1)
  assert.equal(view(storage)[0].encounters[0].source.reference,'colours')
})

test('account storage rejects oversized edits and filters invalid sources without affecting other examples',()=>{
  const storage = book()
  capture(storage,'ja',example)
  const [item] = view(storage)
  for (const [note,tags] of [['x'.repeat(2001),''],['','x'.repeat(41)],['',Array.from({length:21},(_,i)=>i).join(',')]])
    assert.throws(()=>annotate(storage,'ja',item,note,tags,false),RangeError)
  assert.throws(()=>capture(storage,'ja',{...example,word:{...example.word,note:'x'.repeat(8192)}}),/too large/)
  for (const bad of [{model:'../other'},{slot:-1},{slot:4096},{session:'file:///secret'},{lesson:'?code=hidden'}])
    assert.throws(()=>capture(storage,'ja',{...example,source:{...example.source,...bad}}),/Invalid source/)
  storage.setItem(prefix('ja',storage)+'example:["wrong"]',JSON.stringify(example))
  const {words,damaged} = readWords(storage,'ja')
  assert.equal(damaged,true)
  assert.equal(words.length,1)
  assert.deepEqual(words[0].encounters,[example])
  assert.equal(words[0].personal.notes,'')
})

test('conflicts expose both versions of the current language only',()=>{
  const storage = book()
  capture(storage,'ja',example)
  const [item] = view(storage)
  const key = prefix('ja',storage)+'notes:'+item.senseId
  const local = JSON.stringify({notes:'first',tags:['travel'],archivedAt:0})
  const remote = JSON.stringify({notes:'later',tags:['train'],archivedAt:55})
  storage.conflicts = ()=>[{key,local,remote},{key:key.replace('.ja:','.fr:'),local,remote}]
  const [collision] = conflicts(storage,'ja')
  assert.equal(conflicts(storage,'ja').length,1)
  assert.equal(collision.text,'こんにちは')
  assert.equal(collision.local.notes,'first')
  assert.deepEqual(collision.remote.tags,['train'])
  assert.equal(collision.remote.archivedAt,55)
  assert.equal(conflicts({...storage,accountWords:false},'ja').length,0)
})

test('incomplete examples never block the account upload queue',()=>{
  const storage = book()
  for (const invalid of [
    {...example,word:{...example.word,note:undefined}},
    {...example,source:{...example.source,translation:null}},
    {...example,savedAt:0}
  ]) assert.throws(()=>capture(storage,'ja',invalid))
  assert.equal(storage.length,0)
})
