const test = require('node:test')
const assert = require('node:assert/strict')
const { readFileSync } = require('node:fs')
const { join } = require('node:path')
const vm = require('node:vm')

// Run the actual classic scripts in catalogue order. Stub browser I/O only.
// Audio completion is explicit so a test can navigate away mid-utterance.
function openCourse(storage = new Map(), hash = '', search = '', requests) {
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
    Audio, document: { getElementById: element, createElement:name=>name==='script'?{}:element(name),
      head:{append:script=>requests.push(script)},
      documentElement:element('html'), body:{append(){}} },
    localStorage: { getItem: k => storage.get(k), setItem: (k, v) => storage.set(k, v) },
    location: { hash,search }, URLSearchParams, history: { replaceState() {} },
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
  load('shared/progress-ids.js')
  run(`const course = Learning.select(catalog, 'ja-aobane')
       const progressStore = Learning.progress(course)`)
  const course = run('course')
  assert.equal(course.id, 'ja-aobane')
  for (const filename of course.scripts) {
    if (!requests && filename==='app.js') require('./load-packages.cjs')(context,course)
    load(course.root + filename)
  }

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
  return { run, load, click, answer, finishAudio, element, get player(){ return player }, api: context, db: run('db') }
}

test('study time distinguishes playable lessons, planned work and a released overrun',()=>{
  const {api,element,run} = openCourse(new Map(),'#core')
  const html = ()=>element('app').innerHTML
  assert.match(html(),/About 7 min for audio and practice/)
  api.arrivalMenu()
  for (const item of run('arrivals'))
    assert.ok(html().includes('About '+run('studyTimes').sessions[item.id]))
  api.go('curriculum',0)
  const times = run('studyTimes')
  assert.ok(html().includes('About '+times.levels['core-Beginner'].time))
  times.tracks.core={complete:true,time:'1,733 h'}
  assert.equal(api.trackTime({id:'core'}),'about 1,733 h')
  assert.ok(html().includes(api.timeGuide(times.modules.B01,20)))
  assert.ok(html().includes(api.timeGuide(times.episodes['B01-E01'],4)))
  assert.equal(api.timeGuide({complete:false,time:'35 min'},4),'4 h planned · About 35 min available')
  assert.equal(api.timeGuide(undefined,4),'4 h planned')
  assert.equal(api.timeGuide({complete:true,time:'5 h 30 min'},4),'About 5 h 30 min')
  assert.doesNotMatch(html(),/undefined|NaN/)
})

test('the first eight station sessions reach review, including five shuffled vowels', () => {
  const storage = new Map()
  const { api, click, db, run, finishAudio } = openCourse(storage)
  const sessions = run('arrivals.slice(0,8)')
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
      assert.ok(element('reply').innerHTML.replace(/<[^>]+>/g,'').includes(turn.reply))
      assert.ok(element('reply').innerHTML.includes('data-word-clip="'+slots[branch+'reply']+'"'))
      api.compare()
      api.speakSlot('last')
      finishAudio(slots[branch + 'last'])
      assert.ok(element('compare').innerHTML.replace(/<[^>]+>/g,'').includes(turn.last))
      assert.ok(element('compare').innerHTML.includes('data-word-clip="'+slots[branch+'last']+'"'))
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

test('review displays the same interval as the scheduler for older out-of-range cards', () => {
  const {api,db,run,element}=openCourse()
  db.cards['0-0']={stage:8,at:1}
  db.cards['ex-FB01-0']={stage:1,at:2}
  api.go('review')
  run('revealed=true;review()')
  assert.match(element('app').innerHTML,/Good<small>60 days/)
  assert.deepEqual([...api.reviewSnapshot().filters].map(f=>f.due),[2,1,1,0,0,0])
  api.grade(2)
  assert.equal(db.cards['0-0'].stage,5)
  assert.equal(api.reviewSnapshot().card.id,'ex-FB01-0')
})

test('Meet Ren opens with the audio lesson, remembers a chapter and returns to the right practice step', () => {
  const storage = new Map()
  const first = openCourse(storage)
  const seconds = Math.round(first.run('meetRen.reduce((total,t) => total + (t.versions?.guided?.duration ?? t.duration), 0)'))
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
  action({replay:'practice'})
  assert.match(first.player.src,/08-replay-practice\.mp3\?v=[a-f0-9]{12}$/)
  assert.equal(first.player.playbackRate,1)
  action({replay:'natural'})
  assert.match(first.player.src,/08-replay\.mp3\?v=[a-f0-9]{12}$/)
  assert.equal(first.player.playbackRate,1)
  action({control:'practice'})
  assert.equal(first.player.playing,false)
  first.click('next')
  first.api.openLesson(true)
  action({control:'practice'})
  assert.equal(first.db.arrivals['B01-01'].step,1)
  assert.equal(first.api.arrivalStats().done,0)
})

test('following a topic and related links preserves the exact podcast, loop and recording', () => {
  const studio = openCourse()
  const {run, element, db} = studio
  studio.api.openLesson()
  const pod = run('lessonDeck')
  pod.load(4)
  assert.match(studio.player.src,/05-name-guided\.mp3/)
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
  assert.equal(player.playbackRate,1)
  assert.match(player.src,/05-name-guided\.mp3/)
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

test('curriculum links, filters and sample lessons follow the chosen track and level', () => {
  const {api,run,element}=openCourse(new Map(),'#core/advanced')
  const html=()=>element('app').innerHTML
  assert.equal(run('page'),'curriculum')
  assert.match(html(),/1,700 planned hours · 70 modules · 350 episodes/)
  assert.match(html(),/1,000 hours · 40 modules · 200 episodes/)
  assert.equal(html().match(/class="plan-module"/g).length,40)
  assert.equal(html().match(/Independent task · 5 h/g).length,40)
  assert.match(html(),/start\(2\).*Try sample lesson/)
  api.filterPlan('arc-5')
  const group=element('plan-list').innerHTML
  assert.match(group,/Showing 5 of 40 modules/)
  assert.match(group,/The spare key[\s\S]*Who closes the café[\s\S]*Bread before sunrise/)
  assert.match(group,/start\(2\).*Open voiced pilot/)
  api.filterPlan('Health, ageing and wellbeing')
  assert.match(element('plan-list').innerHTML,/Showing 3 of 40 modules/)
  api.filterPlan('')
  assert.equal(element('plan-list').innerHTML.match(/Independent checkpoint/g).length,40)
  api.go('curriculum',1)
  assert.match(html(),/500 hours · 20 modules · 100 episodes/)
  assert.match(html(),/start\(1\).*Open voiced pilot/)
  api.go('curriculum',0)
  assert.match(html(),/200 hours · 10 modules · 50 episodes/)
  assert.match(html(),/Independent task · 4 h/)
  assert.match(html(),/Open 9 beginner sessions/)
  for (let track=1;track<=3;track++) {
    api.chooseTrack(track)
    for(let band=0;band<3;band++){
      api.go('curriculum',band)
      const count=track===2 ? [10,12,20][band] : [10,16,24][band]
      const hours=track===2 ? [4,5,5][band] : [2,2.5,2.5][band]
      assert.ok(html().includes(track===2 ? '42 modules · 210 episodes' : '50 modules · 250 episodes'))
      assert.equal(html().match(/class="plan-module"/g).length,count)
      assert.equal(html().split('Independent task · '+hours+' h').length-1,count)
      assert.match(html(),/plan-filter/)
      if(band) assert.ok(html().includes('Inside a typical '+(hours*5)+'-hour module'))
      api.filterPlan('arc-0')
      assert.match(element('plan-list').innerHTML,/Show all/)
      assert.ok(html().includes('start('+(track*3+band)+')'))
    }
  }
})

test('new and legacy review keys resolve across all tracks after a reload', () => {
  const storage=new Map()
  const {api,run,db}=openCourse(storage)
  const chapters=run('chapters')
  for(const [n,ch] of chapters.entries()){
    api.openChapter(n)
    const c=api.getStoryCard(n,0)
    assert.equal(c.ref,ch.id)
    assert.equal(c.title,run('curriculum').find(m=>m.id===ch.id).title)
    assert.equal(c.level,({B:'Beginner',I:'Intermediate',A:'Advanced'})[ch.id[1]])
  }
  api.openChapter(29)
  db.cards['line-26-0']={at:123,stage:3}
  db.cards['ex-A07-3']={at:234,stage:4}
  for(const ref of ['B01','I05','I20','A40','FB10','SI06','LA07']) api.addExample(ref,0,{})
  const next=openCourse(storage)
  assert.equal(next.api.cardContent('ex-A07-3').text,'毎晩は難しくても、上演日だけは最終便を残せませんか。')
  assert.equal(next.db.cards['ex-A07-3'].stage,4)
  assert.equal(next.api.cardContent('line-26-0').ref,'LA07')
  assert.equal(next.api.cardContent('ex-I20-0').level,'Intermediate')
  assert.equal(next.api.cardContent('ex-A40-0').level,'Advanced')
  assert.deepEqual([0,1,2,3].map(t=>next.api.cardsFor(t).length),[5,1,1,2])
  assert.equal(next.db.lastChapter,29)
})


test('reader navigates additions in story order and resumes the original ending',()=>{
  const storage=new Map()
  const {api,db,run,element}=openCourse(storage,'#love/intermediate')
  const chapters=run('chapters')
  const chapterId=()=>chapters[db.lastChapter].id
  const slot=id=>chapters.findIndex(c=>c.id===id)
  api.filterPlan('Shared memories')
  const list=element('plan-list').innerHTML
  assert.match(list,/Showing 2 of 16 modules/)
  assert.ok(list.includes('openChapter('+slot('LI11')+')'))
  api.openChapter(10)
  assert.equal(chapterId(),'LI01')
  api.markRead(10)
  assert.equal(chapterId(),'LI11')
  assert.match(element('app').innerHTML,/Intermediate · Scene 12 /)
  assert.match(element('app').innerHTML,/openChapter\(10\)">Previous/)
  api.saveLine(0)
  const key='line-'+db.lastChapter+'-0'
  const reloaded=openCourse(storage)
  assert.equal(reloaded.api.nextChapter(),slot('LI11'))
  assert.equal(reloaded.api.cardContent(key).ref,'LI11')
  api.markRead(db.lastChapter)
  assert.equal(chapterId(),'LI02')
  api.openChapter(slot('LA24'))
  api.markRead(db.lastChapter)
  assert.equal(chapterId(),'LA10')
  assert.match(element('app').innerHTML,/Advanced · Scene 50 /)
  assert.match(element('app').innerHTML,/Finish scene/)
  api.markRead(db.lastChapter)
  assert.equal(run('page'),'learn')
  for(const c of chapters.slice(0,30))db.readChapters[c.id]=true
  assert.equal(api.nextChapter(),slot('LI12'))
})

test('every episode has an audience change, with stable source keys and readable beginner and pilot alternatives', () => {
  const {api,run}=openCourse()
  const {Ways,curriculum,scenes,recordings,Foundations}=run('({Ways,curriculum,scenes,recordings,Foundations})')
  let episodes=0
  for (const m of curriculum) m.episodes.forEach((episode,i)=>{
    const entry=Ways.entries.get(m.id+'-'+(i+1))
    assert.ok(entry, m.id)
    assert.equal(entry.options[0].text,episode.example)
    assert.equal(entry.gloss,episode.gloss)
    assert.equal(Ways.reviewKey(entry,0),'ex-'+m.id+'-'+i)
    episodes++
  })
  assert.equal(episodes,1060)
  const keys=new Set()
  for (const entry of Ways.entries.values()) {
    const {options,key,band,note}=entry
    assert.ok(note.trim() && options.length>=2,key)
    for (const field of ['style','audience','text']) assert.equal(new Set(options.map(o=>o[field])).size,options.length,key+' '+field)
    for (const id of Ways.related(entry)) assert.ok(Foundations.sheets.has(id),key+' '+id)
    options.forEach((opt,i)=>{
      const id=Ways.reviewKey(entry,i)
      assert.ok(!keys.has(id),id)
      keys.add(id)
      const card=api.cardContent(id)
      assert.ok(opt.audience.trim() && opt.text.trim() && Ways.labels[opt.style],key)
      assert.equal(card.text,opt.text,id)
      assert.ok(card.prompt.includes(opt.audience),id)
      assert.equal(card.style,Ways.labels[opt.style],id)
      if (opt.clip) assert.equal(recordings[opt.clip].text.replaceAll('レン','れん'),opt.text.replaceAll('レン','れん'),id)
      if (band===0 || scenes.some(s=>Ways.pilotKey(s)===key)) {
        assert.ok(opt.reading?.trim(),id)
        assert.doesNotMatch(Ways.roman(opt.reading),/[ぁ-ヺ一-龯]/u,id)
      }
    })
  }
  for (const s of scenes) {
    const entry=Ways.entries.get(Ways.pilotKey(s))
    assert.equal(entry.options[0].text,s.phrase)
    assert.equal(entry.options[0].clip,run('lessonAudio')[s.ref].phrase)
  }
  assert.equal(Ways.roman('こんにちは。わたし は おちゃ を のみます。'),'konnichiwa. watashi wa ocha o nomimasu.')
  assert.equal(Ways.roman('なんわ まで みた？'),'nanwa made mita?')
})

test('each story comparison follows a real line, the reader hides answers in role play, and every station chapter has a comparison',()=>{
  const {run,api,element}=openCourse()
  const {Ways,storyWays,chapters,arrivals,meetRen}=run('({Ways,storyWays,chapters,arrivals,meetRen})')
  assert.equal(Object.keys(storyWays).length,chapters.length)
  chapters.forEach((ch,i)=>{
    const entry=Ways.entries.get('story-'+ch.id)
    const line=storyWays[ch.id][0]
    assert.equal(ch.lines[line][1],entry.options[0].text)
    assert.equal(Ways.reviewKey(entry,0),'line-'+i+'-'+line)
  })
  const n=chapters.findIndex(c=>c.id==='LB06')
  api.openChapter(n)
  assert.match(element('app').innerHTML,/ways:story-LB06/)
  run("roleMode='Ren'")
  api.openChapter(n)
  assert.doesNotMatch(element('app').innerHTML,/ways:story-LB06/)
  assert.equal(Ways.arrivalsKeys.length,arrivals.length)
  assert.equal(Ways.podcastKeys.length,meetRen.length)
  for(const k of [...Ways.arrivalsKeys,...Ways.podcastKeys]) assert.ok(Ways.entries.has(k))
})

test('compare, listen, change audience and resume without losing the pilot or confusing practice and review',()=>{
  const storage=new Map()
  const {api,run,element,db,finishAudio}=openCourse(storage)
  const shelf=run('Shelf')
  api.start(run('scenes.findIndex(s=>s.ref==="FB02")'))
  const lesson=element('app').innerHTML
  assert.match(lesson,/ways:FB02-2/)
  shelf.open('ways:FB02-2',element('sound'))
  const body=element('fd-body')
  function act(fd,id,i) {
    const button={dataset:{fd,id,i:String(i)},setAttribute(){}}
    element('dialog').click({target:{closest:()=>button}})
  }
  assert.match(body.innerHTML,/何話まで見た？/)
  assert.match(body.innerHTML,/ご覧になりましたか/)
  assert.match(body.innerHTML,/nanwa made mita/)
  act('way-hear',null,0)
  finishAudio('FB02-phrase')
  act('way-save',null,0)
  act('way-save',null,1)
  act('way-mode','say')
  assert.match(body.innerHTML,/Close friend/)
  assert.doesNotMatch(body.innerHTML,/何話まで見た？/)
  act('way-reveal')
  assert.match(body.innerHTML,/何話まで見た？/)
  act('way-hit')
  act('way-mode','notice')
  assert.doesNotMatch(body.innerHTML,/Why it changes/)
  act('way-choose',null,1)
  act('way-mode','compare')
  shelf.open('speech-endings')
  assert.match(body.innerHTML,/Return to Ways to say it/)
  act('back-ways')
  assert.match(body.innerHTML,/何話まで見た？/)
  shelf.dismiss()
  assert.equal(element('app').innerHTML,lesson)
  assert.equal(db.history,0)
  const after=openCourse(storage)
  const stats=after.db.speechPractice['FB02-2']
  assert.equal(stats.say[1],true)
  assert.equal(Object.keys(stats.notice).length,1)
  assert.equal(after.api.due(1).length,2)
  assert.match(after.api.cardContent('ex-FB02-1').prompt,/New fan/)
  assert.match(after.api.cardContent('way:FB02-2:1').prompt,/Close friend/)
  after.api.go('progress')
  assert.match(after.element('app').innerHTML,/Said it independently/)
})

test('a shared pilot opens beneath the comparison and a bad comparison key is ignored',()=>{
  const {run,element}=openCourse(new Map(),'','?lesson=FB02&reference=ways:FB02-2')
  assert.match(element('fd-body').innerHTML,/Close friend/)
  run('Shelf.dismiss()')
  assert.match(element('app').innerHTML,/No spoilers, please/)
  const other=openCourse(new Map(),'','?reference=ways:not-found')
  assert.ok(!other.element('dialog').open)
})

test('a comparison plays the cast first and closing the shelf cancels the remaining audience',()=>{
  const {api,run,finishAudio,element}=openCourse()
  const utterances=[]
  api.SpeechSynthesisUtterance=class {constructor(text){this.text=text}}
  api.speechSynthesis={speak:u=>utterances.push(u),cancel(){},getVoices:()=>[{lang:'ja-JP'}]}
  const shelf=run('Shelf')
  shelf.open('ways:FB02-2',element('sound'))
  element('dialog').click({target:{closest:()=>({dataset:{fd:'way-all'}})}})
  finishAudio('FB02-phrase')
  assert.equal(utterances[0].text,'なんわまでみた？')
  assert.equal(utterances[0].lang,'ja-JP')
  shelf.dismiss()
  utterances[0].onend()
  assert.equal(utterances.length,1)
})
test('selecting dialogue takes preserves bookmarks and keeps teaching independent', () => {
  const storage = new Map()
  const studio = openCourse(storage)
  const {api, run, db, element} = studio
  api.openLesson()
  const action = dataset => element('.pod').click({target:{closest:()=>({dataset})}})
  const deck = run('lessonDeck')
  deck.seek(12.5,true)
  const welcome = studio.player.src
  action({take:'practice'})
  assert.equal(studio.player.src,welcome)
  assert.equal(studio.player.currentTime,12.5)
  assert.equal(db.meetRen.scene,'practice')
  studio.player.onended()
  assert.match(studio.player.src,/02-station-practice\.mp3/)
  action({cue:'4'})
  assert.equal(studio.player.currentTime,9.95)
  assert.match(element('pod-who').textContent,/Emi · Sound it out/)
  assert.ok(!element('pod-beats').hidden)
  deck.pause()
  action({take:'clear'})
  assert.ok(!studio.player.playing)
  assert.equal(studio.player.currentTime,8.54)
  assert.equal(element('pod-beats').hidden,true)
  action({chapter:'4'})
  assert.match(studio.player.src,/05-name-guided\.mp3/)
  action({cue:'2'})
  assert.equal(element('pod-who').textContent,'Ren · Natural')
  action({cue:'4'})
  assert.equal(element('pod-who').textContent,'Ren · Sound it out')
  action({cue:'5'})
  deck.seek(21.371)
  action({take:'practice'})
  assert.equal(studio.player.currentTime,21.801)
  assert.equal(element('pod-who').textContent,'Tom')
  assert.equal(element('pod-beats').hidden,true)
  deck.pause()
  const again = openCourse(storage)
  again.api.openLesson()
  assert.equal(again.player.currentTime,21.801)
  assert.match(again.player.src,/05-name-practice\.mp3/)
  assert.equal(again.player.playbackRate,1)
  again.run('lessonDeck.load(7)')
  assert.match(again.player.src,/08-replay-clear\.mp3/)
  assert.equal(again.db.meetRen.examples,'practice')
})

test('old bookmarks follow the same line on the new default timeline', () => {
  const studio = openCourse()
  studio.db.meetRen = {index:4, position:20.941}
  studio.api.openLesson()
  assert.match(studio.player.src,/05-name-guided\.mp3/)
  assert.equal(studio.player.currentTime,21.371)
  assert.equal(studio.element('pod-who').textContent,'Tom')
  const last = openCourse()
  last.db.meetRen = {index:6, position:41}
  last.api.openLesson()
  assert.match(last.player.src,/08-replay\.mp3/)
  assert.equal(last.db.meetRen.position,0)
})

test('audio links, bookmarks and word guide preferences work across tracks without scoring practice',()=>{
  const storage = new Map()
  for (const [id,ref,turns] of [['club-chat','FB01',4],['lodge-introductions','SB01',4],['window-seat','LB01',5]]) {
    const app = openCourse(storage,'','?lesson='+id)
    const click = dataset=>app.element('.pod').click({target:{closest:()=>({dataset})}})
    assert.equal(app.run('currentAudioLesson.id'),id)
    assert.ok(!app.player.playing)
    assert.ok(app.api.episodeLink(ref,0).includes(id))
    assert.equal(app.element('pod-lines').innerHTML.match(/data-turn=/g).length,turns)
    assert.match(app.element('pod-words').innerHTML,/wg-token/)
    if (ref==='FB01') {
      click({wg:'english'})
      app.element('wg-colours').change({target:{value:'always'}})
    }
    assert.equal(app.element('.pod')['data-english'],'true')
    assert.equal(app.element('.pod')['data-colours'],'always')
    click({turn:'2'})
    assert.equal(app.db.audioLessons[id].index,2)
    assert.ok(app.player.playing)
    assert.ok(app.player.src.includes(app.run('currentAudioLesson.chapters[2].file')))
    click({control:'toggle'})
    click({control:'back'})
    assert.ok(app.element('app').innerHTML.includes('Resume dialogue'))
    const next = openCourse(storage,'','?lesson='+id)
    assert.equal(next.db.audioLessons[id].index,2)
    assert.equal(next.run('db.meetRen'),undefined)
    assert.ok(next.db.sessions.every(s=>!s.done))
    assert.equal(Object.keys(next.db.cards).length,0)
    next.element('.pod').click({target:{closest:()=>({dataset:{control:'practice'}})}})
    assert.equal(next.run('scenes[idx].ref'),ref)
    assert.equal(next.element('.lesson')['data-colours'],'always')
    assert.ok(next.element('app').innerHTML.includes('data-word-clip="'+ref+'-phrase"'))
    next.api.move(2)
    assert.match(next.element('app').innerHTML,/id="transcript" class="sample" hidden/)
    assert.ok(!next.run('db.sessions[idx].attempt.text'))
    next.api.transcript()
    assert.ok(next.run('db.sessions[idx].attempt.text'))
    assert.equal(next.element('transcript').hidden,false)
  }
})

function openDesk(storage) {
  const app = openCourse(storage)
  const steps = app.run("sequenceFor(arrivals.find(s=>s.id==='B01-09')).steps")
  app.api.openArrival(app.run('arrivals.findIndex(s=>s.id==="B01-09")'))
  const entry = app.db.arrivals['B01-09']
  const html = ()=>app.element('app').innerHTML
  function press(bd,choice) {
    const b = {dataset:{bd,choice}}
    app.element('.badge-desk').click({target:{closest:()=>b}})
  }
  function solve(i) {
    const {clips,answer} = steps[i]
    if (clips) {
      press('play')
      clips.forEach(app.finishAudio)
    }
    press('choose',answer)
    press('next')
  }
  return {...app,entry,steps,html,press,solve}
}

test('the badge desk resumes feedback, requires both voices and keeps assisted answers separate',()=>{
  const storage = new Map()
  const first = openDesk(storage)
  assert.match(first.html(),/First guest[\s\S]*れん[\s\S]*By the mic[\s\S]*エミ/)
  first.press('choose',2)
  const app = openDesk(storage)
  assert.match(app.html(),/badge already on the desk/)
  for (let i=0;i<3;i++) app.solve(i)
  assert.equal(app.entry.read,'Retried')
  const q = app.steps[3]
  assert.doesNotMatch(app.html(),/data-word-clip/)
  app.press('play')
  app.finishAudio(q.clips[0])
  app.press('choose',q.answer)
  app.press('next')
  assert.equal(app.entry.step,3)
  const stale = app.player.onended
  app.api.go('learn')
  stale()
  assert.ok(!app.entry.attempt.rounds[3].heard)
  const resume = openDesk(storage)
  resume.press('text')
  assert.match(resume.html(),/data-word-clip="intro-16"/)
  assert.match(resume.html(),/data-word-clip="intro-17"/)
  resume.press('choose',q.answer)
  resume.press('next')
  for (let i=4;i<7;i++) resume.solve(i)
  assert.equal(resume.entry.listen,'Transcript used')
  assert.equal(resume.entry.step,7)
  resume.press('prev')
  assert.match(resume.html(),/data-bd="next"/)
  resume.press('next')
  assert.equal(resume.entry.step,7)
  assert.doesNotMatch(resume.html(),/data-word-clip/)
})

test('the radio handover resumes a half-finished exchange and records assistance, recall and review',()=>{
  const storage = new Map()
  const first = openDesk(storage)
  for (let i=0;i<7;i++) first.solve(i)
  assert.equal(first.entry.read,'First try')
  assert.equal(first.entry.listen,'First try')
  first.press('check')
  first.press('independent')
  assert.equal(first.entry.step,7)
  first.press('play')
  first.finishAudio('intro-0')
  first.press('reply')
  const app = openDesk(storage)
  const {entry,steps,press,finishAudio,html} = app
  assert.equal(entry.attempt.rounds[7].turn,1)
  press('play')
  finishAudio('intro-11')
  press('hint')
  assert.match(html(),/data-word-clip="intro-7"/)
  press('check')
  assert.doesNotMatch(html(),/data-bd="independent"/)
  press('supported')
  for (let i=8;i<=10;i++) {
    const q = steps[i]
    for (const route of [q, q.alternate].filter(Boolean)) {
      if (route!==q) press('swap')
      press('play')
      finishAudio(route.clips[0])
      press('reply')
      finishAudio(route.clips[1])
      press('check')
      for (const model of route.models) assert.ok(html().includes('data-word-clip="'+model+'"'))
    }
    press('independent')
  }
  assert.equal(entry.step,11)
  assert.equal(app.api.cardsFor(0).length,0)
  for (let i=11;i<15;i++) {
    assert.doesNotMatch(html(),/data-word-clip/)
    press('check')
    assert.ok(html().includes('data-word-clip="'+steps[i].models[0]+'"'))
    press(i===13 ? 'later' : 'independent')
  }
  assert.equal(entry.spoke,'supported')
  assert.equal(entry.recall,'later')
  assert.equal(entry.inProgress,false)
  assert.equal(entry.done,true)
  assert.equal(entry.step,0)
  assert.equal(entry.visits,1)
  assert.match(html(),/Try the bus scene/)
  const reloaded = openCourse(storage)
  const cards = reloaded.api.cardsFor(0).map(reloaded.api.cardContent)
  assert.ok(cards.length>0)
  assert.equal(new Set(cards.map(card=>card.text)).size,cards.length)
  for (const card of cards) {
    reloaded.api.playCard(card)
    reloaded.finishAudio(card.clip)
  }
  const repeat = openDesk(storage)
  assert.equal(repeat.entry.step,0)
  assert.equal(repeat.entry.inProgress,true)
  assert.deepEqual([...repeat.entry.attempt.rounds[0].misses],[])
  assert.equal(repeat.api.arrivalStats().done,1)
})

test('session nine keeps its own transcript position, delivery, dictionary and practice attempt',()=>{
  const storage = new Map()
  const app = openCourse(storage)
  assert.match(app.element('app').innerHTML,/The badge mix-up/)
  assert.match(app.api.episodeLink('B01',0),/badge-mix-up/)
  app.api.startStation(8)
  const action = dataset=>app.element('.pod').click({target:{closest:()=>({dataset})}})
  assert.match(app.player.src,/badge-mix-up\/01-guest-list\.mp3/)
  action({chapter:'2'})
  action({cue:'3'})
  action({take:'practice'})
  const at = app.run("currentAudioLesson.chapters[2].versions.practice.at[3]")
  assert.equal(app.player.currentTime,at)
  assert.equal(app.db.audioLessons['badge-mix-up'].delivery,'practice')
  assert.match(app.element('pod-words').innerHTML,/どなた/)
  assert.match(app.element('pod-gloss').innerHTML,/Which person/)
  assert.match(app.element('pod-who').textContent,/Haru · Sound it out/)
  assert.equal(app.element('pod-beats').hidden,false)
  assert.equal(app.db.arrivals['B01-09'],undefined)
  assert.equal(app.db.meetRen,undefined)
  const after = openCourse(storage,'','?lesson=badge-mix-up')
  assert.equal(after.player.currentTime,at)
  assert.equal(after.player.playbackRate,1)
  assert.match(after.player.src,/03-pairs-practice\.mp3/)
  const act = dataset=>after.element('.pod').click({target:{closest:()=>({dataset})}})
  act({chapter:'0'})
  assert.equal(after.db.audioLessons['badge-mix-up'].delivery,'natural')
  act({chapter:'4'})
  assert.equal(after.db.audioLessons['badge-mix-up'].delivery,'guided')
  assert.match(after.player.src,/05-question-guided\.mp3/)
  assert.match(after.element('pod-lines').innerHTML,/data-model="donata"/)
  act({replay:'clear'})
  assert.match(after.player.src,/08-voices-clear\.mp3/)
  act({control:'practice'})
  assert.match(after.element('app').innerHTML,/Whose badge/)
  const resume = openCourse(storage)
  resume.api.startStation(8)
  assert.match(resume.element('app').innerHTML,/Whose badge/)
  assert.equal(resume.api.arrivalStats().done,0)
})

test('episode order affects numbering but keeps each lesson, estimate, review and checkpoint together',()=>{
  const {api,run,db} = openCourse()
  const item = run("courseMap.byId.get('B01')")
  const [station,second,bus,fourth,checkpoint] = item.module.episodes
  item.module.episodes = [checkpoint,bus,station,second,fourth]
  db.cards['ex-B01-4'] = {stage:2,at:900}
  const times = run('studyTimes').episodes
  const [,task,busHtml,stationHtml] = api.moduleOutline(item).split('<div class="ep" ')
  assert.match(task,/data-episode="B01-E05"><strong><small>Independent task/)
  assert.match(task,/disabled>In review deck/)
  assert.ok(busHtml.includes('Episode 2 · '+api.timeGuide(times['B01-E03'],4)))
  assert.match(busHtml,/Open voiced pilot/)
  assert.match(busHtml,/playExample\('B01',2\)/)
  assert.match(busHtml,/ways:B01-3/)
  assert.match(busHtml,/data-review-id="ex-B01-2"/)
  assert.ok(stationHtml.includes('Episode 3 · '+api.timeGuide(times['B01-E01'],4)))
  assert.match(stationHtml,/badge-mix-up/)
  assert.match(stationHtml,/addExample\('B01',0,this\)/)
  api.addExample('B01',0,{})
  assert.ok(db.cards['ex-B01-0'])
  assert.equal(api.cardContent('ex-B01-0').text,station.example)
})

test('the v1 browser store migrates in place without losing grades, lesson history or bookmarks',()=>{
  const sessions=Array.from({length:15},()=>({}))
  sessions[13]={step:2,attempt:{heard:true},visits:3}
  const old={
    current:13,tracks:[0,3,13,9],sessions,
    arrivals:{'B01-09':{step:0,inProgress:true,attempt:{rounds:[{misses:[],turn:0}]}}},
    audioLessons:{'badge-mix-up':{index:1,position:0.5}},
    meetRen:{index:1,position:1.2,scene:'clear',examples:'guided'},
    lastChapter:26,readChapters:{LB01:true},history:9,
    cards:{
      'intro-8-1':{at:2000000000001,stage:3},'line-26-0':{at:2000000000002,stage:4},
      '13-0':{at:2000000000003,stage:5},'ex-A07-3':{at:2000000000004,stage:2},
      'way:FB02-2:1':{at:2000000000005,stage:1}
    }
  }
  const storage=new Map([['aobane.story.v1',JSON.stringify(old)]])
  const app=openCourse(storage)
  const saved=()=>JSON.parse(storage.get('language-learning.ja-aobane.v1'))
  assert.equal(storage.get('aobane.story.v1'),JSON.stringify(old))
  const data=saved()
  assert.equal(data.progressIds.version,2)
  assert.equal(data.progressIds.scenes[13],'SB01-E01-S001')
  assert.equal(data.progressIds.arrivals['B01-09'],'B01-E01-S009')
  assert.deepEqual(data.progressIds.cards['intro-8-1'],['B01-E01-S009','R002'])
  assert.equal(data.progressIds.reader,'LA07')
  for (const field of Object.keys(old)) assert.deepEqual(data[field],old[field])
  app.api.openLesson(false,'meet-ren')
  assert.equal(saved().meetRen.chapterId,'C02')
  app.api.openLesson(false,'badge-mix-up')
  assert.equal(saved().audioLessons['badge-mix-up'].chapterId,'C02')
  app.api.openArrival(8)
  assert.equal(saved().arrivals['B01-09'].attempt.stepId,'A001')
  const again=openCourse(storage)
  assert.equal(again.api.cardContent('13-0').ref,'SB01')
  assert.equal(again.api.cardContent('line-26-0').ref,'LA07')
  assert.deepEqual(saved().cards,old.cards)
  assert.equal(saved().history,old.history)
})

test('home displays duration without loading podcasts and a late response cannot navigate away',async()=>{
  const scripts=[]
  const app=openCourse(new Map(),'','',scripts)
  assert.equal(scripts.length,0)
  assert.match(app.element('app').innerHTML,/Play lesson · \d+:\d\d/)
  assert.throws(()=>app.run("SessionPackages.load('../other')"),/Unknown lesson/)
  const pending=app.api.openLesson(false,'badge-mix-up')
  const same=app.api.openArrival(8)
  assert.equal(scripts.length,1)
  assert.match(scripts[0].src,/packages\/B01-E01-S009\.js\?v=[a-f0-9]{12}$/)
  app.api.go('progress')
  const progress=app.element('app').innerHTML
  app.load(scripts[0].src.split('?')[0])
  scripts[0].onload()
  await Promise.all([pending,same])
  assert.equal(app.element('app').innerHTML,progress)
  app.api.openArrival(8)
  assert.match(app.element('app').innerHTML,/Whose badge/)
  assert.equal(scripts.length,1)
  assert.equal(app.run("SessionPackages.has('B01-E01-S001')"),false)
})

test('a failed session request can be retried and is shared with its practice',async()=>{
  const scripts=[]
  const app=openCourse(new Map(),'','',scripts)
  const pending=app.api.openLesson(false,'badge-mix-up')
  scripts[0].onerror()
  await pending
  assert.match(app.element('app').innerHTML,/Try again/)
  const retry=app.element('retry-session').onclick()
  assert.equal(scripts.length,2)
  app.load(scripts[1].src.split('?')[0])
  scripts[1].onload()
  await retry
  assert.match(app.element('app').innerHTML,/The badge mix-up/)
  assert.match(app.player.src,/01-guest-list/)
  app.api.openArrival(8)
  assert.equal(scripts.length,2)
})

test('canonical links open audio, a standalone exercise and a station session',async()=>{
  const scripts=[]
  const app=openCourse(new Map(),'','?lesson=B01-E01-S009',scripts)
  assert.equal(scripts.length,1)
  app.load(scripts[0].src.split('?')[0])
  scripts[0].onload()
  await new Promise(setImmediate)
  assert.match(app.player.src,/01-guest-list/)
  assert.match(openCourse(new Map(),'','?lesson=B01-E01-S002',[]).element('app').innerHTML,/Five vowels/)
  assert.match(openCourse(new Map(),'','?lesson=B01-E03-S001',[]).element('app').innerHTML,/Find the right bus/)
})

test('conflicting saved identities cannot replace the original browser store',()=>{
  const key='language-learning.ja-aobane.v1'
  const storage=new Map()
  openCourse(storage)
  const old=JSON.parse(storage.get(key))
  old.cards={'0-0':{stage:1,at:1},'0-1':{stage:5,at:2}}
  old.progressIds.cards={'0-0':['B01-E03-S001','R001'],'0-1':['B01-E03-S001','R001']}
  storage.set(key,JSON.stringify(old))
  const app=openCourse(storage)
  app.api.save()
  assert.equal(storage.get(key),JSON.stringify(old))
  assert.match(app.element('save').textContent,/original progress preserved/)
})
