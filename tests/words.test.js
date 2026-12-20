const test = require('node:test')
const assert = require('node:assert/strict')
const {readFileSync} = require('node:fs')
const {join} = require('node:path')
const {playlist}=require('../web/shared/platform')
const {WordGuide:guide,GuideData,lessonMixes,recordings,audioLessons,lessonAudio,scenes,
  arrivals,Foundations,Ways} = require('./audio-data')
const {script} = require('../platform/player/script.ts')
const {japanese,english,host} = guide.parts
const plain = parts=>parts.map(p=>typeof p==='string' ? p : p.text).join('')
const tokens = parts=>Array.from(parts).filter(p=>typeof p!=='string')
const unlinked = parts=>parts.filter(p=>typeof p==='string').join('')
const project = script({parts:guide.parts, labels:{natural:'Natural',clear:'Clear',practice:'Sound it out'}, clock:String})
const transcript = (track,index,dialogue)=>project({track,index,dialogue,line:0,word:-1,mark:-1,finished:false}).transcript
const modes = ['natural','clear','practice']
const tracks = lessonMixes({scene:'practice',examples:'guided'})

test('every recorded Japanese line and bilingual response keeps its exact text and its own clock', () => {
  for (const scene of modes) for (const examples of [...modes,'guided']) {
    const all = lessonMixes({scene,examples})
    let jaCount = 0, enCount = 0
    for (const t of all) for (const [i,c] of t.cues.entries()) {
      if (!c.model && !c.translation) {
        assert.equal(c.wordTimes,undefined)
        continue
      }
      if (c.model) {
        jaCount++
        const parts = japanese(c.model)
        assert.equal(plain(parts),c.text)
        assert.equal(tokens(parts).length,c.wordTimes.length)
      } else {
        enCount++
        assert.equal(t.cues[i-1].model,c.translation)
        const parts = english(c.translation)
        assert.equal(plain(parts),c.text)
        assert.deepEqual([...c.slots],tokens(parts).map(part=>part.slot))
        assert.equal(c.slots.length,c.wordTimes.length)
      }
      const span = (t.cues[i+1]?.at ?? t.duration) - c.at
      let previous = 0
      for (const [start,end] of c.wordTimes) {
        assert.ok(previous<=start && start<end && end<=span,t.file+' '+c.text)
        previous = end
      }
      const ticks = [...new Set([...c.wordTimes.flat(), ...(c.marks||[])])].sort((a,b)=>a-b)
      assert.deepEqual([...c.boundaries],ticks)
    }
    assert.equal(jaCount,32)
    assert.equal(enCount,6)
  }
})

test('names change position in English and implied words have no false Japanese link',()=>{
  const replies = tracks[2].cues.filter(c=>c.translation)
  const order = id=>[...replies.find(c=>c.translation===id).slots]
  assert.deepEqual(order('renName'),[1,0])
  assert.deepEqual(order('emiName'),[1,0])
  assert.deepEqual(order('question'),[-1,-2,1])
  const question = tokens(english('question'))
  assert.deepEqual(question.filter(p=>p.model).map(p=>[p.role,p.text]),[['noun','name']])
  assert.ok(tokens(japanese('question')).some(p=>p.role==='particle' && p.text==='は'))
  assert.ok(tokens(english('thanks')).some(p=>p.model && p.text==='Thank you'))
})

test('one jump per transcript cue with paired glosses and linked Japanese mentions',()=>{
  for (const [index,track] of tracks.entries()) {
    const rows = transcript(track,index)
    const jumps = rows.flatMap(row=>row.translation ? [row.index,row.translation.index] : [row.index])
    assert.deepEqual(Array.from(jumps),Array.from(track.cues.keys()))
    if (index===2) {
      const bilingual = rows.filter(row=>row.gloss)
      assert.equal(bilingual.length,6)
      assert.ok(bilingual.every(row=>row.translation))
    }
    if (index===5 || index===6) {
      const term = index===5 ? 'san' : 'desu'
      assert.ok(rows.some(row=>row.words?.some(part=>part.model===term)),term)
    }
    for (const row of rows) {
      const mentions = track.cues[row.index].mentions
      if (mentions) assert.deepEqual(tokens(row.words).map(p=>p.model),[...mentions])
    }
  }
})

test('examples cover the other word classes and agree with the original cast recordings',()=>{
  const ids = Array.from(audioLessons.get('meet-ren').samples)
  assert.deepEqual(ids.map(id=>plain(japanese(id))),[recordings.viewer.text,recordings['FB01-last'].text])
  const samples = ids.flatMap(id=>[...tokens(japanese(id)),...tokens(english(id))])
  const dialogue = transcript(tracks[2],2).flatMap(row=>[...tokens(row.words ?? []),...tokens(row.gloss ?? [])])
  const roles = [...samples,...dialogue].filter(p=>p.model).map(p=>p.role)
  assert.deepEqual([...new Set(roles)].sort(),['adjective','adverb','grammar','name','noun','particle','phrase','pronoun','verb'])
  assert.ok(samples.some(p=>p.role==='adjective' && p.text==='like'))
})

test('seeking, silent gaps, a line loop and switching takes all update the active word',()=>{
  const media = {currentTime:0,pause(){},play(){},removeAttribute(){},load(){}}
  let state
  const deck = playlist(tracks,'',s=>state=s,{index:7},media)
  const at = (line,t)=>deck.seek(state.track.cues[line].at + t,false)
  try {
    at(3,.05)
    assert.equal(state.word,-1)
    at(3,.30)
    assert.equal(state.word,1)
    assert.equal(state.mark,1)
    deck.changeRepeat('line')
    at(3,.90)
    assert.equal(state.word,2)
    assert.equal(state.mark,4)
    at(4,.8)
    assert.equal(state.word,-1,'pause after Emi')
    at(5,1.1)
    assert.equal(state.word,-1,'pause before gozaimasu')
    at(5,1.4)
    assert.equal(state.word,1)
    deck.replaceTracks(lessonMixes({scene:'natural',examples:'guided'}))
    assert.equal(state.repeat,'line')
    assert.equal(state.line,5)
    assert.equal(state.word,-1)
    at(3,.18)
    assert.equal(state.word,1,'already on 名前 in the faster take')
    assert.equal(state.mark,-1)
    deck.play()
    media.currentTime = state.track.cues[4].at
    media.ontimeupdate()
    assert.equal(state.line,3)
    assert.equal(state.word,-1)
  } finally { deck.close() }
})

const {createHash} = require('node:crypto')
const fingerprints = require('../courses/ja/aobane/shared/word-recordings.json')
const root = join(__dirname,'../web/courses/ja/aobane')
const hashOf = path => createHash('sha256').update(readFileSync(join(root,path))).digest('hex').slice(0,12)
const {lines} = GuideData
function checkTimes(cuts, slots, duration, id) {
  assert.equal(cuts.length,slots,id)
  let last = 0
  for(const [a,b] of cuts) {
    assert.ok(a>=last && a<b && b<=duration+.001,id+' '+a+'–'+b+' / '+duration)
    last = b
  }
}

test('all guided recordings have intact text, a dictionary for each word and playable pronunciation cuts',()=>{
  const checked = new Set()
  function duration(path) {
    const [file,revision] = path.split('?v=')
    const fp = fingerprints[file]
    assert.ok(fp,'Run node infra/word-audio.cjs after verifying '+file)
    if (!checked.has(file)) {
      assert.equal(hashOf(file),fp.hash,'Check alignment against changed audio in '+file)
      checked.add(file)
    }
    if (revision) assert.equal(revision,fp.hash)
    return fp.ms
  }
  for(const [id,line] of lines) {
    const {audio,ja} = line
    const parts = japanese(id)
    assert.equal(plain(parts),line.text,id)
    assert.doesNotMatch(unlinked(parts),/[\p{L}\p{N}○]/u,id)
    assert.equal(ja.length,tokens(parts).length,id)
    checkTimes(audio.cuts,ja.length,duration(audio.file)-audio.offset*1000,id)
    for(const [i,w] of ja.entries()) {
      assert.ok(Object.hasOwn(guide.roles,w.role),id+' '+w.text)
      for (const field of ['text','meaning','kana','roman','usage','note'])
        assert.ok(w[field]?.trim(),id+' '+w.text+' '+field)
      const [file,from,to] = guide.clip(id,i)
      assert.ok(from>=0 && to>from && to*1000<=duration(file)+.001,id+' '+w.text)
    }
    if (line.clip) {
      assert.equal(line.clip,id)
      assert.ok(recordings[id])
      assert.deepEqual(line.cuts,audio.cuts)
      for (const [slot,[file]] of Object.entries(line.pronunciations||{})) {
        const source = recordings[file.replace(/^audio\//,'').replace(/\.mp3$/,'')]
        assert.equal(source.speaker,recordings[id].speaker,id)
        assert.ok(source.text.includes(ja[slot].text),id)
      }
    }
    if (!line.takes) continue // A single term embedded in English commentary.
    for (const en of [line.en,...Object.values(line.glosses||{})]) {
      assert.ok(en.some(p=>Array.isArray(p) && p[1]>=0),id+' missing translation links')
      for (const [text,i] of en.filter(Array.isArray))
        assert.ok(text.trim() && Number.isInteger(i) && i<ja.length,id+' '+text)
    }
  }
  assert.deepEqual([...checked].sort(),Object.keys(fingerprints).sort())
})

test('all station and pilot recordings use the guide, including listening and alternate responses',()=>{
  for(const {clip,ja,en} of arrivals.flatMap(s=>s.lines)) {
    assert.equal(plain(japanese(clip)),ja,clip)
    assert.equal(plain(english(clip)),en,clip)
  }
  for(const s of scenes) {
    const audio = lessonAudio[s.ref]
    assert.equal(plain(english(audio.phrase)),s.meaning,s.ref)
    assert.equal(s.ruby.replace(/<ruby>(.*?)<rt>.*?<\/rt><\/ruby>/gu,'$1'),s.phrase,s.ref)
    const readings = tokens(japanese(audio.phrase,true)).flatMap(token=>token.ruby ?? [])
      .filter(group=>group.reading).map(group=>[group.base,group.reading])
    assert.deepEqual(readings,Array.from(s.ruby.matchAll(/<ruby>(.*?)<rt>(.*?)<\/rt><\/ruby>/gu),m=>[m[1],m[2]]),s.ref)
    const expected = {phrase:s.phrase,listen:s.listen.jp,answer:s.answer,reply:s.reply,last:s.last}
    if (s.alt) Object.assign(expected,{'alt.reply':s.alt.reply,'alt.last':s.alt.last})
    for(const [key,text] of Object.entries(expected)) {
      const id = audio[key]
      assert.ok(lines.get(id)?.cuts,s.ref+' '+key+' '+id)
      assert.equal(plain(japanese(id)),text,id)
      assert.equal(plain(japanese(id,true)),text,id)
      if (key.endsWith('last'))
        assert.equal(plain(english(id,s.ref)),(key==='last'?s:s.alt).lastEn,id)
    }
  }
})

test('every audio lesson and delivery has timed Japanese, linked glosses and a valid practice destination',()=>{
  const {tracks:courseTracks} = require('./audio-data')
  for (const lesson of audioLessons.values()) {
    assert.match(lesson.id,/^[a-z][a-z0-9-]*$/)
    assert.ok(courseTracks.some(t=>t.id===lesson.track))
    assert.ok(scenes.some(s=>s.ref===lesson.practice) || arrivals.some(s=>s.id===lesson.practice))
    const checked = new Set()
    for (const scene of modes) for (const examples of [...modes,'guided']) {
      let guided = 0
      const mix = lessonMixes({scene,examples},lesson)
      for (const [index,t] of mix.entries()) {
        const file = lesson.path+t.file
        if (!checked.has(file)) {
          assert.equal(hashOf(file),t.audioRevision,file)
          checked.add(file)
        }
        if (lesson.short) {
          assert.equal(t.cues.length,1)
          assert.equal(t.cues[0].model+'.mp3',t.file)
          assert.ok(Math.abs(fingerprints[file].ms/1000-t.duration)<.05,file)
          const row = transcript(t,index,mix)[index]
          assert.equal(row.turn,true)
          assert.equal(row.index,index)
          assert.equal(row.text,t.cues[0].text)
        }
        assert.ok(lesson.topics[index]?.length && lesson.topics[index].every(id=>Foundations.sheets.has(id)),file)
        assert.ok(Ways.entries.has(lesson.ways[index]),file)
        for (const [i,c] of t.cues.entries()) {
          if (!c.pair) {
            const parts = host(c)
            assert.equal(plain(parts),c.text,file)
            assert.doesNotMatch(unlinked(parts),
              /[\p{Script=Hiragana}\p{Script=Katakana}\p{Script=Han}]/u,file+' '+c.text)
            continue
          }
          const line = lines.get(c.pair)
          if (c.translation) {
            assert.equal(t.cues[i-1].model,c.translation)
            assert.equal(plain(english(c.translation,t.cues[i-1].context)),c.text)
          } else {
            guided++
            assert.equal(c.text,line.text)
            assert.ok(c.reading)
          }
          checkTimes(c.wordTimes,c.translation ? c.slots.length : line.ja.length,
            (t.cues[i+1]?.at ?? t.duration)-c.at,file)
        }
      }
      assert.ok(guided,lesson.id)
    }
  }
})
