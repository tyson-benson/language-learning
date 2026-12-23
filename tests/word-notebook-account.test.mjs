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

for (const account of [true,false]) {
  test((account?'account':'guest')+' keeps older gloss-based notes through revised or retired sources',()=>{
    const storage = book(account)
    const original = {...example,
      word:{...example.word,text:'明日',kana:'あした',roman:'ashita',role:'noun',meaning:'Tomorrow'},
      source:{...example.source,model:'retired',example:'明日です。',translation:'Tomorrow.'}}
    capture(storage,'ja',original)
    const id = JSON.stringify(['ja','明日','noun','あした','Tomorrow'])
    const oldKey = prefix('ja',storage)+'notes:'+id
    storage.setItem(oldKey,JSON.stringify({notes:'Before the train',tags:['time'],archivedAt:43}))
    const before = new Map(storage.rows)
    const [old] = view(storage)
    assert.equal(old.archived,true)
    assert.equal(old.annotationId,id)
    assert.notEqual(old.senseId,id)
    assert.deepEqual(storage.rows,before)

    const revised = {...original,word:{...original.word,meaning:'The next day'},savedAt:44}
    capture(storage,'ja',revised)
    const later = {...revised,source:{...revised.source,course:'ja-harbour',model:'morning',
      title:'At the station',example:'明日、駅で。',translation:'Tomorrow at the station.'},savedAt:45}
    capture(storage,'ja',later)
    const restored = book(account,new Map(storage.rows))
    const [entry] = view(restored)
    assert.equal(view(restored).length,1)
    assert.equal(entry.senseId,old.senseId)
    assert.equal(entry.archived,false)
    assert.equal(entry.personal.notes,'Before the train')
    assert.deepEqual(entry.personal.tags,['time'])
    assert.deepEqual(entry.encounters.map(e=>e.source.example),['明日、駅で。','明日です。'])
    assert.deepEqual(entry.alternateReadings,['あす','みょうにち'])
    assert.ok(includesWord(entry,'あす train'))
    const exported = JSON.parse(wordExport([entry],'ja',new URL('https://example.org/')))
    assert.deepEqual(exported.words[0].alternateReadings,entry.alternateReadings)
    annotate(restored,'ja',entry,'Earlier on weekdays','time',false)
    assert.equal(JSON.parse(restored.getItem(oldKey)).notes,'Earlier on weekdays')
    assert.equal(restored.getItem(prefix('ja',restored)+'notes:'+entry.senseId),null)
    assert.throws(()=>annotate(restored,'ja',entry,'stale','',false),/another tab/)
  })
}

test('two old annotations for one editorial sense stay independently editable and exportable',()=>{
  const storage = book()
  const keys = []
  for (const meaning of ['Excuse me','I am sorry']) {
    capture(storage,'ja',{...example,word:{...example.word,text:'すみません',kana:'すみません',meaning}})
    const id = JSON.stringify(['ja','すみません','phrase','すみません',meaning])
    const key = prefix('ja',storage)+'notes:'+id
    keys.push(key)
    storage.setItem(key,JSON.stringify({notes:meaning,tags:[],archivedAt:0}))
  }
  const [first,other] = view(storage)
  assert.equal(view(storage).length,2)
  assert.equal(first.separate,true)
  assert.equal(first.senseId,other.senseId)
  assert.notEqual(first.annotationId,other.annotationId)
  assert.equal(first.register,'Polite')
  assert.ok(includesWord(first,'polite'))
  const data = JSON.parse(wordExport(view(storage),'ja',new URL('https://example.org/')))
  assert.deepEqual(data.words.map(w=>w.notes),['Excuse me','I am sorry'])
  assert.equal(data.words[0].register,'Polite')
  annotate(storage,'ja',first,'At a counter','',true)
  assert.equal(JSON.parse(storage.getItem(keys[0])).notes,'At a counter')
  assert.equal(JSON.parse(storage.getItem(keys[1])).notes,'I am sorry')
  assert.equal(view(storage)[1].archived,false)
})

test('unlisted terms keep their v1 sense, language and pronunciation boundaries',()=>{
  const storage = book()
  for (const [kana,meaning] of [['はし','chopsticks'],['はし','edge'],['ハシ','edge']])
    capture(storage,'ja',{...example,word:{...example.word,text:'はし',role:'noun',kana,meaning}})
  assert.equal(view(storage).length,3)
  const [item] = view(storage)
  assert.equal(item.senseId,JSON.stringify(['ja','はし','noun','はし','chopsticks']))
  assert.equal(item.annotationId,item.senseId)
  assert.equal(item.register,undefined)
  annotate(storage,'ja',item,'Restaurant','food',false)
  assert.deepEqual(view(storage).map(item=>item.personal.notes),['Restaurant','',''])
})

test('a historical note that matches two meanings stays available once under its old key',()=>{
  const storage = book()
  const word = {...example.word,role:'particle',text:'に',kana:'に',meaning:'At'}
  for (const slot of [1,6]) {
    capture(storage,'ja',{...example,word,source:{...example.source,model:'LI05-listen',slot}})
  }
  const id = JSON.stringify(['ja','に','particle','に','At'])
  storage.setItem(prefix('ja',storage)+'notes:'+id,JSON.stringify({notes:'An earlier note',tags:[],archivedAt:0}))
  const words = view(storage)
  assert.equal(words.length,3)
  assert.equal(new Set(words.map(w=>w.annotationId)).size,3)
  assert.equal(words.filter(w=>w.personal.notes).length,1)
  assert.equal(words.find(w=>w.earlier)?.annotationId,id)
})
