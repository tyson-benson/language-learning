const test = require('node:test')
const assert = require('node:assert/strict')
const {readFileSync} = require('node:fs')
const {join} = require('node:path')
const vm = require('node:vm')
const {playlist} = require('../web/shared/platform')

const source = ['recordings','meet-ren','word-guide','podcast'].map(name =>
  readFileSync(join(__dirname,'../web/courses/ja/aobane',name+'.js'),'utf8')).join('\n')
const {WordGuide: guide, lessonMixes, recordings} = vm.runInNewContext(
  source+';({WordGuide, lessonMixes, recordings})', {icon:()=>''})
const plain = html=>html.replace(/<[^>]+>/g,'')
const modes = ['natural','clear','practice']
const tracks = lessonMixes({scene:'practice',examples:'guided'})

test('every recorded Japanese line and bilingual response keeps its exact text and its own clock', () => {
  for (const scene of modes) for (const examples of [...modes,'guided']) {
    const all = lessonMixes({scene,examples})
    let japanese = 0, english = 0
    for (const t of all) for (const [i,c] of t.cues.entries()) {
      if (!c.model && !c.translation) {
        assert.equal(c.wordTimes,undefined)
        continue
      }
      if (c.model) {
        japanese++
        const html = guide.japanese(c.model)
        assert.equal(plain(html),c.text)
        assert.equal(html.match(/data-slot=/g).length,c.wordTimes.length)
      } else {
        english++
        assert.equal(t.cues[i-1].model,c.translation)
        const html = guide.english(c.translation)
        assert.equal(plain(html),c.text)
        assert.deepEqual([...c.slots],Array.from(html.matchAll(/data-slot="(-?\d+)"/g),m=>+m[1]))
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
    assert.equal(japanese,32)
    assert.equal(english,6)
  }
})

test('names change position in English and implied words have no false Japanese link',()=>{
  const replies = tracks[2].cues.filter(c=>c.translation)
  const order = id=>[...replies.find(c=>c.translation===id).slots]
  assert.deepEqual(order('renName'),[1,0])
  assert.deepEqual(order('emiName'),[1,0])
  assert.deepEqual(order('question'),[-1,-2,1])
  const question = guide.english('question')
  assert.match(question,/data-role="noun"[^>]*>name<\/button>/)
  assert.doesNotMatch(question,/data-role="(particle|grammar)"/)
  assert.match(guide.japanese('question'),/data-role="particle"[^>]*>は<\/button>/)
  assert.match(guide.english('thanks'),/>Thank you<\/button>/)
})

test('one jump per transcript cue with no nested controls or duplicate English glosses',()=>{
  for (const t of tracks) {
    const html = guide.transcript(t,String)
    assert.deepEqual(Array.from(html.matchAll(/data-cue="(\d+)"/g),m=>+m[1]),Array.from(t.cues.keys()))
    assert.doesNotMatch(html,/<button\b(?:(?!<\/button>)[\s\S])*<button\b/)
    if (t===tracks[2]) {
      assert.equal((html.match(/class="wg-en"/g)||[]).length,6)
      assert.doesNotMatch(html,/wg-extra/)
    }
  }
  assert.match(guide.transcript(tracks[5],String),/data-model="san"/)
  assert.match(guide.transcript(tracks[6],String),/data-model="desu"/)
})

test('examples cover the other word classes and agree with the original cast recordings',()=>{
  const html = guide.panels()
  const samples = Array.from(html.matchAll(/class="wg-ja" lang="ja">(.+?)<\/div>/gs),m=>plain(m[1]))
  assert.deepEqual(samples,[recordings.viewer.text, recordings['FB01-last'].text])
  const buttons = html + guide.transcript(tracks[2],String)
  const roles = Array.from(buttons.matchAll(/data-role="(\w+)" aria-label/g),m=>m[1])
  assert.deepEqual([...new Set(roles)].sort(),['adjective','adverb','grammar','name','noun','particle','phrase','pronoun','verb'])
  assert.match(html,/data-role="adjective"[^>]*>like<\/button>/)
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
