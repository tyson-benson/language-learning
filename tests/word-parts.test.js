const test = require('node:test')
const assert = require('node:assert/strict')
const {WordGuide,GuideData} = require('./audio-data')
const {parts} = WordGuide
const plain = items => items.map(item=>typeof item==='string' ? item : item.text+(item.suffix ?? '')).join('')

test('Japanese parts preserve the exact line, dictionary slots and practice punctuation',()=>{
  for (const [id,line] of GuideData.lines) {
    const words = parts.japanese(id,true,true)
    assert.equal(plain(words),line.text,id)
    const tokens = words.filter(part=>typeof part!=='string')
    assert.equal(tokens.length,line.ja.length,id)
    for (const [slot,part] of tokens.entries()) {
      assert.equal(part.slot,slot)
      assert.equal(part.model,id)
      assert.equal(part.text,line.ja[slot].text)
      assert.equal(part.lang,'ja')
      assert.equal(part.label,part.text+' · '+WordGuide.roles[part.role]+' · Word guide')
      if (part.ruby) assert.equal(part.ruby.map(group=>group.base).join(''),part.text)
    }
  }
  const phrase = parts.japanese('FB02-phrase',true,true)
  assert.deepEqual(Array.from(phrase[2].ruby,group=>[group.base,group.reading]),[['見','み'],['ました',undefined]])
  assert.equal(phrase.at(-1).suffix,'。')
  assert.equal(parts.japanese('FB02-phrase').at(-1),'。')
})

test('English parts preserve translation order, unlinked context and scene-specific glosses',()=>{
  const linked = id => Array.from(parts.english(id).filter(item=>typeof item!=='string'),item=>[item.slot,item.model])
  assert.deepEqual(linked('renName'),[[1,'renName'],[0,'renName']])
  assert.deepEqual(linked('question'),[[-1,undefined],[-2,undefined],[1,'question']])
  assert.equal(plain(parts.english('B01-last','LB01')),'Thank you very much.')
  assert.notEqual(plain(parts.english('B01-last')),'Thank you very much.')
})

test('host parts keep raw text and repeated mentions, and the HTML renderer escapes only once',()=>{
  const cue = {text:'A & B < です > です',mentions:['desu','desu']}
  const words = parts.host(cue)
  assert.equal(plain(words),cue.text)
  assert.equal(words[1].model,'desu')
  assert.equal(words[3].model,'desu')
  assert.match(WordGuide.host(cue),/^A &amp; B &lt; <button/)
})
