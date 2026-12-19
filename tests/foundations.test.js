const test = require('node:test')
const assert = require('node:assert/strict')
const {readFileSync} = require('node:fs')
const {join} = require('node:path')
const vm = require('node:vm')

// Use the same script order as the course, omitting browser UI and playback.
const context = vm.createContext({})
function load(file) {
  vm.runInContext(readFileSync(join(__dirname, '../web', file), 'utf8'), context, {filename:file})
}
load('catalog.js')
const course = vm.runInContext("catalog.find(c => c.id === 'ja-aobane')", context)
for (const file of course.scripts) {
  if (!['shelf.js','audio.js','arrivals.js','podcast.js','app.js'].includes(file)) load(course.root + file)
}
require('./load-packages.cjs')(context,course)
const {Foundations: F, foundationSheets, foundationTopics, pilotTopics, curriculum, scenes, meetRen, arrivals, recordings} =
  vm.runInContext('({Foundations, foundationSheets, foundationTopics, pilotTopics, curriculum, scenes, meetRen, arrivals, recordings})', context)

test('every module, pilot, arrival session and audio chapter links to existing sheets', () => {
  const linked = new Set()
  function check(source, ids) {
    assert.ok(ids.length, source)
    assert.equal(new Set(ids).size, ids.length, source)
    for (const id of ids) {
      assert.ok(F.sheets.has(id), source + ' links to unknown sheet ' + id)
      linked.add(id)
    }
  }
  assert.equal(curriculum.length, 212)
  assert.equal(scenes.length, 15)
  assert.deepEqual(Object.keys(foundationTopics).sort(), Array.from(curriculum, m=>m.id).sort())
  assert.deepEqual(Object.keys(pilotTopics).sort(), Array.from(scenes, s=>s.ref).sort())
  for (const [key, ids] of Object.entries(foundationTopics)) check(key, ids)
  for (const [key, ids] of Object.entries(pilotTopics)) check('pilot ' + key, ids)
  assert.equal(F.arrivals.length, arrivals.length)
  assert.equal(F.podcast.length, meetRen.length)
  arrivals.forEach((session,i) => check(session.id, F.arrivals[i]))
  meetRen.forEach((chapter,i) => check(chapter.title, F.podcast[i]))
  for (const [id, ids] of Object.entries(F.related)) {
    assert.ok(F.sheets.has(id) && !ids.includes(id), id)
    check(id, ids)
  }
  for (const id of F.sheets.keys()) assert.ok(linked.has(id), 'Missing lesson or related link to ' + id)
})

test('each topic has unique terms, pronounceable readings and resolvable review prompts', () => {
  assert.equal(F.sheets.size, foundationSheets.length + F.kanaIds.length)
  assert.equal(new Set(foundationSheets.map(s=>s.group)).size, F.groups.length)
  for (const [id, sheet] of F.sheets) {
    assert.match(id, /^[a-z][a-z-]*$/)
    assert.ok(F.groups[sheet.group] && sheet.title.trim() && sheet.rows.length, id)
    const rows = [...sheet.rows]
    if (!F.kanaIds.includes(id)) {
      for (const field of ['intro','point','tip']) assert.ok(sheet[field].trim(), id + ' ' + field)
      assert.equal(new Set(rows.map(row=>row[2])).size, rows.length, id + ' duplicate meaning')
      rows.push(sheet.example)
    }
    const terms = new Set()
    for (const row of rows) {
      assert.ok(Array.isArray(row) && [3,4].includes(row.length), id)
      assert.ok(row.every(value => typeof value === 'string' && value.trim()), id)
      const [jp, reading] = row
      const label = id + ' ' + jp
      assert.ok(!terms.has(jp), label)
      terms.add(jp)
      assert.match(reading, /^[\p{Script=Hiragana}\p{Script=Katakana}ー、。！？「」・→… ]+$/u, label)
      assert.doesNotMatch(F.roman(row), /[\p{Script=Hiragana}\p{Script=Katakana}\p{Script=Han}]/u, label)
      const card = F.card('fd:' + id + ':' + jp)
      assert.equal(card.reading, reading, label)
      if (card.clip) assert.ok(recordings[card.clip], label)
    }
  }
})

test('greetings and particles use spoken readings while single kana retain their chart sound', () => {
  function row(id, jp) {
    return F.sheets.get(id).rows.find(r=>r[0] === jp)
  }
  assert.equal(F.roman(row('names','こんにちは')), 'konnichiwa')
  assert.equal(F.roman(row('particles','町へ行きます')), 'machi e ikimasu')
  assert.equal(F.roman(row('hiragana','は')), 'ha')
  assert.equal(F.voiceFor(row('hiragana','あ')).clip, 'intro-vowel-0')
  assert.equal(F.voiceFor(row('katakana','ア')).clip, 'intro-vowel-0')
})

test('the same spelling preserves its distinct reading and meaning in each topic', () => {
  const date = F.card('fd:dates:一日')
  const length = F.card('fd:duration:一日')
  assert.equal(date.voice, 'ついたち')
  assert.equal(length.voice, 'いちにち')
  assert.notEqual(date.prompt, length.prompt)
})

test('conversation lessons include listening cues, practice, connected scenes and searchable sound words',()=>{
  const {conversationCues,conversationLinks}=vm.runInContext('({conversationCues,conversationLinks})',context)
  const topics=['fillers','aizuchi','interjections','onomatopoeia','mimetics','feelings-sounds']
  for(const id of topics) {
    const guide=F.sheets.get(id)
    assert.ok(guide.rows.length>=5)
    const cue=conversationCues[id]
    assert.ok(cue.question && cue.detail)
    assert.ok(cue.clip?recordings[cue.clip]:cue.line && cue.reading)
    assert.ok(Object.values(conversationLinks).some(ids=>ids.includes(id)))
  }
  assert.ok(F.sheets.get('onomatopoeia').rows.some(r=>r[0]==='ざあざあ'))
  assert.ok(F.sheets.get('aizuchi').rows.some(r=>r[0]==='うん。'))
  assert.ok(pilotTopics.LI05.includes('aizuchi'))
  assert.ok(pilotTopics.FB02.includes('speech-endings'))
  for (const cue of Object.values(conversationCues)) if(cue.clip) assert.ok(recordings[cue.clip])
})
