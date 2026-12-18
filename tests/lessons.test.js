const test = require('node:test')
const assert = require('node:assert/strict')
const { readFileSync } = require('node:fs')
const { join } = require('node:path')
const vm = require('node:vm')

// Run the actual classic scripts in catalogue order. Stub browser I/O only.
// Audio completion is explicit so a test can navigate away mid-utterance.
function openCourse(storage = new Map()) {
  const elements = new Map()
  function element(id) {
    if (!elements.has(id)) elements.set(id, {
      textContent:'', style: { setProperty() {} }, children: [], classList: { add() {}, remove() {} },
      showModal() { this.open=true }, close() { this.open=false },
      addEventListener(type, fn) { this[type] = fn },
      querySelector(selector) { return element(selector) },
      querySelectorAll() { return [] },
      setAttribute(k,v) { this[k] = String(v) },
      removeAttribute(k) { delete this[k] },
      getBoundingClientRect() { return { top:0 } },
      focus() {}, scrollIntoView() {}, pause() {}, insertAdjacentHTML() {}
    })
    return elements.get(id)
  }

  let player
  class Audio {
    constructor() { player = this }
    play() { this.playing = true }
    pause() { this.playing = false }
    hasAttribute(key) { return key in this }
    removeAttribute(key) { delete this[key] }
    load() {}
  }
  const context = vm.createContext({
    Audio, document: { getElementById: element, createElement:element,
      documentElement:element('html'), body:{append(){}} },
    localStorage: { getItem: k => storage.get(k), setItem: (k, v) => storage.set(k, v) },
    location: { hash: '' }, history: { replaceState() {} },
    addEventListener() {}, scrollTo() {}, clearTimeout() {}, setTimeout() {}
  })
  context.window = context
  const run = source => vm.runInContext(source, context)
  function load(file) {
    const source = readFileSync(join(__dirname, '..', 'web', file), 'utf8')
    vm.runInContext(source, context, { filename: file })
  }
  load('catalog.js')
  load('shared/platform.js')
  run(`const course = Learning.select(catalog, 'ja-aobane')
       const progressStore = Learning.progress(course)`)
  const course = run('course')
  assert.equal(course.id, 'ja-aobane')
  for (const filename of course.scripts) load(course.root + filename)

  function finishAudio(clip) {
    assert.ok(clip, 'a recording must be assigned')
    assert.ok(player.playing, 'the lesson started playback')
    assert.equal(player.src, course.root + 'audio/' + clip + '.mp3')
    player.playing = false
    player.onended()
  }
  function click(ar, attrs = {}) {
    const button = { dataset: { ar, ...attrs } }
    element('.arrival').click({ target: { closest: () => button } })
  }
  function answer(question, retry = false) {
    const buttons = element('answers').children = question.opts.map(() => ({ classList: { add() {} } }))
    if (retry) context.choose((question.correct + 1) % buttons.length)
    context.choose(question.correct)
    assert.ok(buttons.every(b => b.disabled))
  }
  return { run, click, answer, finishAudio, element, get player(){ return player }, api: context, db: run('db') }
}

test('all eight station sessions reach review, including five shuffled vowels', () => {
  const storage = new Map()
  const { api, click, db, run, finishAudio } = openCourse(storage)
  const sessions = run('arrivals')
  assert.equal(sessions.length, 8)
  api.arrivalMenu()
  for (const [i, lesson] of sessions.entries()) {
    api.openArrival(i)
    const entry = db.arrivals[lesson.id]
    click('next')
    if (!i) click('choose', { option: (lesson.read.answer + 1) % lesson.read.options.length })
    click('choose', { option: lesson.read.answer })
    assert.equal(entry.read, i ? 'First try' : 'Retried')
    click('next')
    const order = entry.attempt.order
    if (lesson.id === 'B01-02') assert.deepEqual([...order].sort(), [0, 1, 2, 3, 4])
    for (const line of order || [lesson.listen.line]) {
      assert.equal(entry.step, 2)
      click('hear', { line })
      finishAudio(lesson.lines[line].clip)
      click('choose', { option: order ? line : lesson.listen.answer })
      click('next')
    }
    assert.equal(entry.listen, 'First try')
    assert.equal(entry.step, 3)
    if (lesson.id === 'B01-07') {
      click('badge', { badge: 2 })
      click('swap')
    }
    click('model')
    click('hear', { line: lesson.speak.model })
    finishAudio(lesson.lines[lesson.speak.model].clip)
    click('supported')
    assert.equal(entry.spoke, 'supported')
    assert.equal(api.arrivalStats().done, i + 1)
  }
  const reloaded = openCourse(storage)
  assert.equal(reloaded.api.arrivalStats().done, 8)
  const cards = reloaded.api.cardsFor(0).map(reloaded.api.cardContent)
  assert.ok(cards.length > 0)
  assert.equal(new Set(cards.map(c => c.text)).size, cards.length)
  for (const card of cards) {
    reloaded.api.playCard(card)
    reloaded.finishAudio(card.clip)
  }
})

test('interrupted station audio cannot unlock a new attempt, transcript support is logged', () => {
  const storage = new Map()
  const first = openCourse(storage)
  first.api.openArrival(0)
  first.click('next')
  first.click('choose', { option: first.run('arrivals[0].read.answer') })
  first.click('next')
  first.click('hear', { line: 0 })
  const lateEnd = first.player.onended
  first.api.go('learn')
  lateEnd()
  assert.equal(first.player.playing, false)
  assert.ok(!first.db.arrivals['B01-01'].attempt.listen[0].heard)

  const next = openCourse(storage)
  assert.equal(next.api.arrivalStats().inProgress, true)
  next.api.openArrival(0)
  const session = next.db.arrivals['B01-01']
  assert.equal(session.step, 2)
  const option = next.run('arrivals[0].listen.answer')
  next.click('choose', { option })
  assert.equal(session.listen, undefined)
  next.click('text')
  next.click('choose', { option })
  assert.equal(session.listen, 'Transcript used')
})

test('15 pilots play the assigned lines on first visits and all alternate replies on replay', () => {
  const { api, run, answer, finishAudio, player, db, element } = openCourse()
  const scenes = run('scenes')
  assert.equal(scenes.length, 15)
  for (const [i, scene] of scenes.entries()) {
    const slots = run('lessonAudio')[scene.ref]
    for (const branch of scene.alt ? ['', 'alt.'] : ['']) {
      api.start(i)
      api.speakSlot('phrase', true)
      assert.ok(player.playbackRate < 1)
      finishAudio(slots.phrase)
      api.move(1)
      answer(scene.read, true)
      api.move(2)
      api.listen(false)
      assert.equal(player.playbackRate, 1)
      finishAudio(slots.listen)
      answer(scene.listen)
      api.move(3)
      api.showModel()
      api.speakSlot('answer')
      finishAudio(slots.answer)
      api.nextTurn()
      finishAudio(slots[branch + 'reply'])
      const turn = branch ? scene.alt : scene
      assert.ok(element('reply').innerHTML.includes(turn.reply))
      api.compare()
      api.speakSlot('last')
      finishAudio(slots[branch + 'last'])
      assert.ok(element('compare').innerHTML.includes(turn.last))
      api.rateSpeech('supported')
      const entry = db.sessions[i]
      assert.ok(entry.done)
      assert.equal(entry.read, 'Retried')
      assert.equal(entry.listen, 'First try')
      assert.equal(entry.visits, branch ? 2 : 1)
    }
  }
  for (let track = 0; track < 4; track++) {
    api.chooseTrack(track)
    api.go('progress')
    assert.equal(api.practiceLog().filter(row => row.session.done).length, track ? 4 : 3)
    assert.ok(api.due(track).length > 0)
  }
  for (const id of api.due()) {
    const card = api.cardContent(id)
    api.playCard(card)
    finishAudio(card.clip)
  }
})

test('review requires a reveal and a rating persists after reloading', () => {
  const storage = new Map()
  const { api, run, db } = openCourse(storage)
  api.start(0)
  api.move(4)
  api.go('review')
  const id = run('activeCard')
  const count = api.due().length
  api.grade(2)
  assert.equal(db.history, 0)
  run('revealed = true; review()')
  api.grade(2)
  const reloaded = openCourse(storage)
  assert.equal(reloaded.db.history, 1)
  assert.equal(reloaded.db.cards[id].stage, 1)
  assert.equal(reloaded.api.due().length, count - 1)
  assert.ok(!reloaded.api.due().includes(id))
})

test('Meet Ren opens with the audio lesson, remembers a chapter and returns to the right practice step', () => {
  const storage = new Map()
  const first = openCourse(storage)
  const seconds = Math.round(first.run('meetRen.reduce((total,t) => total + t.duration, 0)'))
  assert.ok(first.element('app').innerHTML.includes(`Play lesson · ${Math.floor(seconds/60)}:${String(seconds%60).padStart(2,'0')}`))
  first.api.startStation(0)
  const action = data => first.element('.pod').click({target:{closest:()=>({dataset:data})}})
  assert.match(first.player.src,/01-welcome\.mp3\?v=[a-f0-9]{12}$/)
  assert.ok(first.player.playing)
  action({chapter:'2'})
  action({cue:'3'})
  const position = first.player.currentTime
  assert.ok(position > 0)
  action({control:'toggle'})
  assert.equal(first.player.playing,false)
  assert.equal(first.api.arrivalStats().done,0)
  assert.equal(first.db.arrivals['B01-01'],undefined)
  const again = openCourse(storage)
  again.api.openLesson()
  assert.match(again.player.src,/03-meaning\.mp3\?v=[a-f0-9]{12}$/)
  assert.equal(again.player.currentTime,position)
  action({control:'half'})
  assert.match(first.player.src,/08-replay\.mp3\?v=[a-f0-9]{12}$/)
  assert.equal(first.player.playbackRate,.5)
  action({control:'full'})
  assert.equal(first.player.playbackRate,1)
  action({control:'practice'})
  assert.equal(first.player.playing,false)
  first.click('next')
  first.api.openLesson(true)
  action({control:'practice'})
  assert.equal(first.db.arrivals['B01-01'].step,1)
  assert.equal(first.api.arrivalStats().done,0)
})

test('following a topic and related links preserves the exact podcast, loop and speed', () => {
  const studio = openCourse()
  const {run, element, db} = studio
  studio.api.openLesson()
  const pod = run('lessonDeck')
  pod.load(4)
  pod.speed(.5)
  pod.seek(11.448)
  pod.changeRepeat('line')
  const shelf = run('Shelf')
  const topic = element('pod-topics')
  assert.match(topic.innerHTML,/Names and です/)
  const player = studio.player
  shelf.open('desu',topic)
  assert.ok(!player.playing && !pod.playing)
  assert.match(element('fd-body').innerHTML,/Names and です/)
  shelf.open('negatives',element('fd-body'))
  assert.match(element('fd-body').innerHTML,/Saying no/)
  assert.equal(db.meetRen.position,11.448)
  shelf.dismiss()
  assert.ok(player.playing && pod.playing)
  assert.equal(player.currentTime,11.448)
  assert.equal(player.playbackRate,.5)
  assert.equal(element('[data-control="line"]').textContent,'Stop loop')
  assert.equal(run('lessonDeck'),pod)
  pod.pause()
  shelf.open('kana',topic)
  assert.match(element('fd-body').innerHTML,/Hiragana · Basic/)
  shelf.dismiss()
  assert.ok(!player.playing && !pod.playing)
  assert.deepEqual(Object.keys(db.cards),[])
  assert.equal(db.foundationPractice,undefined)
  pod.close()
})

test('a shelf visit preserves a quiz attempt, including the selected answer', () => {
  const {api, run, element, db} = openCourse()
  api.start(0)
  api.move(1)
  const q = run('scenes[0].read')
  const opts = element('answers').children = q.opts.map(()=>({ classList:{add(){}} }))
  const wrong = (q.correct+1)%opts.length
  api.choose(wrong)
  const before = JSON.stringify(db.sessions[0])
  const shelf = run('Shelf')
  shelf.open('kana',element('sound'))
  shelf.dismiss()
  assert.ok(opts[wrong].disabled)
  assert.equal(JSON.stringify(db.sessions[0]),before)
  assert.equal(run('step'),1)
  api.choose(q.correct)
  assert.ok(opts.every(o=>o.disabled))
})

test('shared review keeps homographs, skips duplicates and persists separate skill ratings', () => {
  const storage = new Map()
  const {run,api,element,db} = openCourse(storage)
  const f = run('Foundations')
  const term = id => f.sheets.get(id).rows.find(r=>r[0]==='一日')
  for(const id of ['duration','dates','duration']) f.addCard(id,term(id))
  assert.equal(api.due(4).length,2)
  assert.equal(api.due(0).length,0)
  api.go('review')
  run('filter=4; revealed=true; review()')
  assert.match(element('app').innerHTML,/いちにち/)
  api.grade(2)
  run('revealed=true; review()')
  assert.match(element('app').innerHTML,/ついたち/)
  api.grade(2)
  assert.match(element('app').innerHTML,/Explore Foundations/)
  assert.equal(db.foundationPractice,undefined)
  f.rate('dates',term('dates'),0,true)
  f.rate('dates',term('dates'),1,false)
  const after = openCourse(storage)
  assert.equal(after.api.due(4).length,0)
  assert.equal(after.api.cardsFor(4).length,2)
  const scores = after.run('Foundations')
  assert.equal(scores.results('dates',0).recalled,1)
  assert.equal(scores.results('dates',1).recalled,0)
  assert.equal(scores.results('dates',1).count,1)
  assert.equal(scores.results('dates',2).count,0)
  assert.equal(scores.results('duration',0).count,0)
})
