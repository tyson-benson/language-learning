import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {runInNewContext} from 'node:vm'
import course from './audio-data.js'
import {capture} from '../platform/dictionary/capture.ts'
import {prefix} from '../platform/dictionary/contract.ts'
import {readWords, annotate, includesWord, wordExport} from '../platform/dictionary/notebook.ts'
import {resolveCourseLink} from '../platform/aobane/routes.ts'

const guide = readFileSync(new URL('../web/courses/ja/aobane/word-guide.js',import.meta.url),'utf8')
function memory() {
  const rows = new Map()
  return {
    get length() { return rows.size },
    key(index) { return [...rows.keys()][index] ?? null },
    getItem(key) { return rows.get(key) ?? null },
    setItem(key,value) { rows.set(key,value) }
  }
}

// Use the published course's actual guide, alias table, tracks and session titles.
function adapter(key, practice, study=false, words) {
  const session = course.sessions.get(course.courseMap.aliases['session:'+key])
  const selected = course.courseMap.byId.get(session.moduleId).track
  const {tracks,GuideData} = course
  return runInNewContext(guide+';WordGuide.mount({},{practice})',{
    db:{lastSession:{[tracks[selected].id]:session.id}},tracks,selected,GuideData,
    course:{id:'ja-aobane',language:'ja'}, CourseReader:course, practice,
    studioView:{openWordGuide:(_,api)=>api,saveWord:words && ((language,entry)=>capture(words,language,entry))},progressStore:{study,words}
  })
}

function example(key,model,slot,savedAt,practice=false) {
  const view = adapter(key,practice)
  return {word:view.entry(model,slot),source:view.dictionary.source(model,slot),savedAt}
}

test('the guide requires an explicit save operation from the current reader',()=>{
  assert.equal(adapter('B01-01',false,true).dictionary,undefined)
  assert.equal(adapter('B01-01',true,true).dictionary,undefined)
  const book = Object.assign(memory(),{accountWords:true})
  for (const practice of [false,true]) {
    const view = adapter('B01-01',practice,true,book)
    const {dictionary} = view
    assert.equal(dictionary.account,true)
    assert.equal(dictionary.source('intro-0',0).session,'B01-E01-S001')
    dictionary.save(dictionary.language,{word:view.entry('intro-0',0),source:dictionary.source('intro-0',0),savedAt:42})
  }
  const result = readWords(book,'ja')
  assert.equal(result.damaged,false)
  assert.equal(result.words[0].encounters.length,2)
  assert.equal(adapter('B01-01',false).dictionary.language,'ja')
  assert.equal(adapter('B01-01',true).dictionary.source('intro-0',0).example,'こんにちは。レンです。')
})

test('one phrase keeps its core and specialist examples, notes and pronunciation across offline saves',()=>{
  const storage = memory()
  const core = example('B01-01','thanks',0,10)
  const snow = example('SB02','SB02-last',8,20,true)
  capture(storage,'ja',core)
  const [saved] = readWords(storage,'ja').words
  annotate(storage,'ja',saved,' A thank-you at work ','phrases, snow、phrases',false)
  capture(storage,'ja',snow)
  capture(storage,'ja',snow)
  const {words,damaged} = readWords(storage,'ja')
  assert.equal(damaged,false)
  assert.equal(words.length,1)
  const [word] = words
  assert.equal(word.senseId,saved.senseId)
  assert.deepEqual(word.encounters.map(e=>e.source.track),['Snow partnerships','Aobane'])
  assert.deepEqual(word.personal.tags,['phrases','snow'])
  assert.equal(word.personal.notes,'A thank-you at work')
  for (const query of ['ありがとう','Arigato','thanks','phrase','snow','at work','Aobane','明日','meet ren'])
    assert.ok(includesWord(word,query),query)
  assert.equal(includesWord(word,'orange'),false)
  assert.equal(word.word.roman,'arigatō')
  assert.ok(word.word.note)
  assert.ok(word.word.usage)
  assert.equal(readWords(storage,'zh').words.length,0)
  capture(storage,'zh',core)
  assert.notEqual(readWords(storage,'zh').words[0].senseId,word.senseId)
  assert.equal(readWords(storage,'zh').words[0].personal.notes,'')
})

test('two meanings of に and other readings retain separate identities and independent archive state',()=>{
  const storage = memory()
  capture(storage,'ja',example('SB02','SB02-last',5,1,true))
  capture(storage,'ja',example('SI03','SI03-answer',5,2,true))
  const [result,time] = readWords(storage,'ja').words
  assert.equal(result.word.text,'に')
  assert.equal(result.readingId,time.readingId)
  assert.notEqual(result.senseId,time.senseId)
  annotate(storage,'ja',result,'Result of change','grammar',true)
  const [archived,other] = readWords(storage,'ja').words
  assert.equal(archived.archived,true)
  assert.equal(other.archived,false)
  assert.equal(other.personal.notes,'')
  assert.throws(()=>annotate(storage,'ja',result,'stale note','',false),/another tab/)
  annotate(storage,'ja',archived,archived.personal.notes,'grammar',false)
  assert.equal(readWords(storage,'ja').words[0].archived,false)
  const alternate = example('B01-01','thanks',0,5)
  capture(storage,'ja',alternate)
  capture(storage,'ja',{...alternate,word:{...alternate.word,kana:'アリガトウ'}})
  const [a,b] = readWords(storage,'ja').words
  assert.equal(a.lexemeId,b.lexemeId)
  assert.notEqual(a.readingId,b.readingId)
})

test('export carries private notes and working return links without unrelated browser data',()=>{
  const storage = memory()
  storage.setItem('session','should never appear')
  capture(storage,'ja',example('B01-01','emiHello',0,1))
  capture(storage,'ja',example('B01-01','intro-0',0,2,true))
  const [saved] = readWords(storage,'ja').words
  annotate(storage,'ja',saved,'a personal note','test',true)
  const json = wordExport(readWords(storage,'ja').words,'ja',new URL('https://example.org/?code=secret#private'))
  assert.doesNotMatch(json,/should never appear|secret|private|revision/)
  const data = JSON.parse(json)
  assert.equal(data.words.length,1)
  const [word] = data.words
  assert.equal(word.archived,true)
  assert.equal(word.notes,'a personal note')
  assert.equal(word.encounters.length,2)
  for (const {url,source} of word.encounters) {
    assert.equal(new URL(url).searchParams.get('course'),'ja-aobane')
    const route = resolveCourseLink(new URL(url).search,course)
    if (source.kind==='practice') {
      assert.equal(route.kind,'arrival')
      assert.equal(course.arrivals[route.index].sessionId,source.session)
    } else {
      assert.equal(route.kind,'audio')
      assert.equal(route.id,'meet-ren')
    }
  }
  const offline = wordExport([saved],'ja',new URL('file:///private/folder/course.html'))
  assert.doesNotMatch(offline,/private|file:/)
})

test('an unreadable encounter is left intact and a failed write cannot claim success',()=>{
  const storage = memory()
  const item = example('B01-01','emiHello',0,1)
  capture(storage,'ja',item)
  const broken = prefix('ja')+'example:broken'
  storage.setItem(broken,'{')
  assert.equal(readWords(storage,'ja').damaged,true)
  assert.equal(readWords(storage,'ja').words.length,1)
  assert.equal(storage.getItem(broken),'{')
  assert.throws(()=>capture({setItem(){throw Error('quota')}},'ja',item),/quota/)
})

test('saved examples replay the original clip at normal and slow speed without a lesson player',()=>{
  const played = []
  const stopped = []
  const api = runInNewContext(guide+';WordGuide.wordAudio()',{
    GuideData:course.GuideData,course:{root:'courses/ja/aobane/'},Learning:{mediaURL:path=>path},
    window:{},clearTimeout(){},setTimeout(){},
    Audio:class {
      constructor(url) { this.url = url }
      play() {
        this.onloadedmetadata()
        this.onplaying()
        played.push([this.url,this.currentTime,this.playbackRate])
      }
      pause() { stopped.push(this.url) }
    }
  })
  const done = []
  api.play('intro-0',0,error=>done.push(error))
  api.play('intro-0',-1,error=>done.push(error),true)
  api.close()
  assert.deepEqual(played.map(([, ,rate])=>rate),[1,.75])
  assert.equal(played[0][0],'courses/ja/aobane/audio/intro-0.mp3')
  assert.equal(played[0][1],course.WordGuide.clip('intro-0',0)[1])
  assert.equal(played[1][1],course.WordGuide.clip('intro-0',-1)[1])
  assert.equal(stopped.length,2)
  assert.deepEqual(done,[])
  api.play('removed-model',0,error=>done.push(error))
  assert.deepEqual(done,[true])
})

const shelfScript = readFileSync(new URL('../web/courses/ja/aobane/shelf.js',import.meta.url),'utf8')
function referencePage(study, saveWord) {
  let api, content, status
  const shelf = runInNewContext(shelfScript+';Shelf',{
    Foundations:{...course.Foundations,alreadySaved:()=>false,addCard:()=>assert.fail('Unexpected review save')},
    progressStore:{study,words:study && !!saveWord}, db:{hideRoman:true}, course:{id:'ja-aobane',language:'ja'},
    main:{},page:'learn',lessonDeck:null,currentAudioLesson:null,conversationCues:{},
    interruptStory(){},stopAudio(){},setStationNoise(){},
    studioView:{
      saveWord,
      openShelfDialog(model) {
        api = model
        return {
          ready:true,dialog:{open:true},select(){},focus(){},start(){},
          message(value) { status=value },
          update(data) { content=data.content }
        }
      }
    }
  })
  shelf.open('colours')
  api.action({fd:'view',id:'sheet'})
  const yellow = content.rows.find(row=>row.jp==='黄色')
  api.action({fd:'save-word',row:String(yellow.index)})
  return {content,status,yellow}
}

test('a Foundations entry retains its reading, topic and example without creating a review',()=>{
  const storage = memory()
  const save = (language,entry)=>capture(storage,language,entry)
  const {content,status,yellow} = referencePage(false,save)
  assert.equal(content.dictionary,true)
  assert.equal(yellow.roman,'')
  assert.match(status,/黄色 saved to My words/)
  referencePage(false,save)
  const {words,damaged} = readWords(storage,'ja')
  assert.equal(damaged,false)
  assert.equal(words.length,1)
  const [item] = words
  assert.equal(item.encounters.length,1)
  assert.equal(item.word.text,'黄色')
  assert.equal(item.word.kana,'きいろ')
  assert.ok(item.word.roman)
  assert.equal(item.word.meaning,'Yellow')
  assert.ok(includesWord(item,'foundations colours'))
  const data = JSON.parse(wordExport(words,'ja',new URL('https://example.org/')))
  const [{url,source}] = data.words[0].encounters
  assert.equal(source.example,course.sheets.get('colours').example[0])
  assert.equal(source.translation,course.sheets.get('colours').example[2])
  assert.equal(source.kind,'reference')
  assert.equal(new URL(url).searchParams.has('lesson'),false)
  assert.deepEqual(resolveCourseLink(new URL(url).search,course),{kind:'home',reference:'colours'})
})

test('Foundations writes only to the supplied reader and reports unavailable storage',()=>{
  const storage = Object.assign(memory(),{accountWords:true})
  const account = referencePage(true,(language,entry)=>capture(storage,language,entry))
  assert.equal(account.content.dictionary,true)
  assert.match(account.status,/黄色 added to My words/)
  assert.equal(readWords(storage,'ja').words[0].word.text,'黄色')
  assert.equal(readWords({...storage,accountWords:false},'ja').words.length,0)
  assert.equal(referencePage(true,undefined).content.dictionary,false)
  assert.equal(referencePage(false,undefined).content.dictionary,false)
  const blocked = referencePage(false,()=>{throw Error('quota')})
  assert.match(blocked.status,/Could not save/)
})
