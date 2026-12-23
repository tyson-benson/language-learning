const test = require('node:test')
const assert = require('node:assert/strict')
const { readFileSync } = require('node:fs')
const { join } = require('node:path')
const vm = require('node:vm')

const { curriculum, filterArcs, moduleDetails } = require('../platform/curriculum/model.ts')
const studioHarness = require('./studio-harness.cjs')
const plain = words => words.map(word=>typeof word==='string' ? word : word.text).join('')

// Execute the deployed scripts in catalogue order. Stub browser I/O only.
// Audio completion is explicit so a test can navigate away mid-utterance.
function openCourse(storage = new Map(), hash = '', search = '', requests, read = file=>readFileSync(join(__dirname, '..', 'web', file), 'utf8')) {
  const {ui, LearningShell} = studioHarness()
  const elements = new Map()
  function element(id) {
    if (!elements.has(id)) elements.set(id, {
      textContent:'', classList:{toggle(){}},
      addEventListener() {}, querySelector:element, focus() {}, pause() {}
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
    LearningShell, Audio, document: { getElementById: element, createElement:name=>name==='script'?{}:element(name),
      head:{append:script=>requests.push(script)},
      documentElement:element('html'), body:{append(){}} },
    localStorage: { getItem: k => storage.get(k), setItem: (k, v) => storage.set(k, v) },
    location: { hash,search }, URLSearchParams, history: { replaceState() {} },
    addEventListener() {}, scrollTo() {}, clearTimeout() {}, setTimeout() {}
  })
  context.window = context
  const run = source => vm.runInContext(source, context)
  function load(file) {
    const source = read(file)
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
    if (!requests && filename==='app.js') require('./load-packages.cjs')(context,course,read)
    load(course.root + filename)
  }

  run('startLearningCourse()')

  function finishAudio(clip) {
    assert.ok(clip, 'a recording must be assigned')
    assert.ok(player.playing, 'the lesson started playback')
    assert.equal(player.src, course.root + 'audio/' + clip + '.mp3')
    player.playing = false
    player.onended()
  }
  function station(kind, index) {
    const {api} = ui.practice
    const action = kind==='hear' ? {kind,line:index} : {kind,index}
    api.act(action,{
      unlock(revealed) { ui.revealed = revealed },
      showMatch(message) { assert.match(message,/Swap roles/) },
      swapRoles() {}, showModel() {}
    })
  }
  function answer(question, retry = false) {
    const {activity,choose} = ui.practice.api
    assert.deepEqual(activity.question.opts,question.opts)
    if (retry) assert.equal(choose((question.correct + 1) % question.opts.length).correct,false)
    assert.equal(choose(question.correct).correct,true)
  }
  return {
    run, load, station, answer, finishAudio, ui, get player(){ return player },
    arrivalStats:run('arrivalUI.stats'), api:context, db:run('db')
  }
}

// Capture the same ID-indexed snapshot and action batch the guest store receives.
function observations(app) {
  const {capture} = require('../platform/guest-events.ts')
  const store = app.run('progressStore'), course = app.run('course')
  const persist = store.save
  let before = structuredClone(app.run('progressIds.snapshot(db)'))
  const stamp = {id:'test',revision:0,sequence:0}
  const events = []
  store.save = (state,actions)=>{
    const snapshot = structuredClone(state)
    events.push(...capture(before,snapshot,stamp,course,actions))
    before = snapshot
    return persist(state)
  }
  return events
}

test('practice saves only observed answers and help, including a shuffled vowel and a deferred reply',()=>{
  const app=openCourse()
  const {api,ui,run,station}=app
  const events=observations(app)
  api.openArrival(1)
  station('next')
  const question=run('arrivals[1].read')
  const wrong=(question.answer+1)%question.options.length
  station('choose',wrong)
  station('choose',wrong)
  station('choose',question.answer)
  station('next')
  const line=app.db.arrivals['B01-02'].attempt.order[0]
  station('text')
  station('text')
  station('choose',line)
  const turn='T'+String(line+1).padStart(3,'0')
  assert.deepEqual(events.map(e=>[e.activityId,e.source??e.outcome,e.turnId]),[
    ['read','miss',undefined],['read','supported',undefined],['listen','transcript',turn],['listen','supported',turn]
  ])
  assert.ok(events.every(e=>e.sessionId==='B01-E01-S002'))

  api.start(0)
  ui.practice.api.move(2)
  app.answer(run('scenes[0].listen'))
  ui.practice.api.move(3)
  ui.practice.api.markModel()
  ui.practice.api.rate('later')
  assert.deepEqual(events.filter(e=>e.sessionId==='B01-E03-S001').map(e=>[e.type,e.outcome??e.source]),[
    ['attempt','ungraded'],['help','example'],['attempt','ungraded'],['complete',undefined]
  ])
})

test('resuming a second turn preserves help without repeating it or grading the next activity',()=>{
  const storage=new Map()
  const first=openDesk(storage)
  for (let i=0;i<7;i++) first.solve(i)
  const prior=observations(first)
  first.press('text')
  first.press('reply')
  assert.deepEqual(prior.map(e=>[e.type,e.activityId,e.turnId,e.source]),[
    ['help','A008','T001','transcript'],['practice','A008','T002',undefined]
  ])
  const again=openDesk(storage)
  const events=observations(again)
  again.press('text')
  again.press('hint')
  again.press('hint')
  again.press('check')
  again.press('independent')
  assert.deepEqual(events.map(e=>[e.type,e.activityId,e.turnId,e.source??e.outcome]),[
    ['help','A008','T002','transcript'],['help','A008','T002','hint'],
    ['attempt','A008','T002','supported'],['practice','A009','T001',undefined]
  ])
  assert.equal(events[2].skillId,'speak')
})

test('real review actions retain the scheduler result on session and named cards',()=>{
  const app=openCourse()
  const {api,db,ui}=app
  api.start(0)
  api.move(4)
  db.cards['fd:hiragana:あ']={stage:0,at:0}
  const events=observations(app)
  api.go('review')
  for (const [slot,grade] of [['0-0',2],['0-1',1],['0-2',0],['fd:hiragana:あ',2]]) {
    assert.equal(ui.page.api.card.id,slot)
    ui.page.api.reveal()
    ui.page.api.grade(grade)
    ui.page.api.grade(grade)
    const last=events.at(-1)
    assert.equal(last.type,'review')
    assert.equal(last.grade,grade)
    assert.deepEqual([last.stage,last.dueAt],[db.cards[slot].stage,db.cards[slot].at])
  }
  assert.equal(events.length,4)
  assert.deepEqual(events.slice(0,3).map(e=>e.cardId),['R001','R002','R003'])
  assert.equal(events[0].sessionId,'B01-E03-S001')
  assert.equal(events[3].sessionId,'reference')
  assert.match(events[3].cardId,/^fd:hiragana:[a-z0-9]+$/)
})

test('Foundation and Ways drills record each decision without adding review grades',()=>{
  const app=openCourse()
  const events=observations(app)
  const sheet=app.run('Foundations')
  const row=sheet.sheets.get('hiragana').rows.find(row=>row[0]==='あ')
  sheet.rate('hiragana',row,0,true)
  sheet.rate('hiragana',row,1,false)
  const ways=app.run('Ways')
  ways.rate('FB02-2',1,'say',true)
  ways.rate('FB02-2',0,'notice',false)
  assert.ok(events.every(e=>e.type==='attempt' && e.sessionId==='reference'))
  assert.deepEqual(events.map(e=>[e.skillId,e.outcome]),[
    ['read','independent'],['listen','miss'],['speak','independent'],['notice','miss']
  ])
  assert.match(events[0].activityId,/^fd:hiragana:[a-z0-9]+$/)
  assert.equal(events[0].activityId,events[1].activityId)
  assert.equal(events[2].activityId,'way:FB02-2:1')
  assert.equal(events[3].activityId,'way:FB02-2:0')
  assert.equal(app.db.history,0)
  assert.equal(app.api.cardsFor().length,0)
})

test('short deliberate transcript jumps are saved immediately and playback ticks are coalesced',()=>{
  const app=openCourse()
  app.api.openLesson(false,'badge-mix-up')
  const player=app.ui.player.api
  player.jump(1)
  const events=observations(app)
  player.playLine(0)
  player.playLine(1)
  const audio=app.player
  audio.currentTime+=.2
  audio.ontimeupdate()
  assert.deepEqual(events.map(e=>e.cueId),['Q001','Q002'])
  player.control('toggle')
  assert.equal(events.at(-1).offsetMs,200)
})

test('device status waits for pending writes and reports a conflict after flush',async()=>{
  const app=openCourse()
  const store=app.run('progressStore')
  store.health='opening'
  store.flush=async()=>{store.health='conflict'}
  app.api.save()
  assert.match(app.ui.status.saved,/Saving on this device/)
  await Promise.resolve()
  assert.match(app.ui.status.saved,/Conflicting saves/)
  store.health='local-only'
  app.api.refreshStatus()
  assert.match(app.ui.status.saved,/journal pending/)
})

test('practice follows the episode order and resumes a specialist station without a playlist', t=>{
  const {buildFixture,sessions,extras}=require('./session-fixture.cjs')
  const {read}=buildFixture(t,{station:true,extraBus:true})
  const storage=new Map()
  const open=()=>openCourse(storage,'','',undefined,read)
  const {run,ui,api}=open()
  const index=id=>run('CourseReader.sessions').get(id).index
  api.openArrival(index(sessions.second.id))
  ui.practice.api.menu()
  assert.equal(ui.practice.api.heading,'Beginner · B01 · Episode 2')
  assert.deepEqual(Array.from(ui.practice.api.sessions,s=>s.id).slice(-2),[sessions.second.id,sessions.scene.id])
  ui.practice.api.start(ui.practice.api.sessions.length-1)
  assert.equal(ui.practice.api.title,sessions.scene.title)
  ui.practice.api.move(1)
  assert.ok(ui.practice.api.choose(1-run('scenes[idx].read.correct')).message)
  ui.practice.api.move(4)
  assert.equal(ui.practice.api.activity.checkpoint,run("courseMap.byId.get('B01').module.checkpoint"))
  assert.ok(!run('db.sessions[0].done'))

  const id=extras.station.id
  api.openArrival(index(sessions.club.id))
  assert.equal(run('selected'),1)
  const episode=run("courseMap.episodes.get('FB01-E02')")
  if (episode.sessions[0]===id) ui.practice.api.continue()
  else api.openArrival(index(id))
  assert.equal(ui.practice.api.id,id)
  const total=String(episode.sessions.length).padStart(2,'0')
  assert.equal(ui.practice.api.position,'FB01 · '+total+' / '+total)
  assert.equal(ui.practice.api.audioLabel,undefined)
  ui.practice.api.menu()
  assert.equal(ui.practice.api.heading,'Beginner · FB01 · Episode 2')
  assert.equal(ui.practice.api.sessions.length,episode.sessions.length)
  ui.practice.api.start(episode.sessions.length-1)
  const item=run('arrivals')[index(id)]
  ui.practice.api.act({kind:'next'})
  const resumed=open()
  resumed.api.openArrival(index(id))
  assert.equal(resumed.ui.practice.api.step,1)
  resumed.station('choose',item.read.answer)
  resumed.station('next')
  resumed.station('text')
  resumed.station('choose',item.listen.answer)
  resumed.station('next')
  resumed.station('later')
  const later=run("courseMap.byId.get('FB01').module.episodes.slice(2).flatMap(ep=>ep.sessions)")
  assert.equal(resumed.ui.practice.api.activity.next,later.length ? 'Next · '+run('CourseReader.sessions').get(later[0]).title : 'All lessons')
  assert.ok(resumed.api.practiceLog().find(row=>row.ref===id).session.done)
  const cards=resumed.api.cardsFor(1).map(resumed.api.cardContent)
  assert.ok(cards.some(card=>card.ref===id&&card.level==='Beginner'))
  assert.ok(!resumed.api.cardsFor(0).map(resumed.api.cardContent).some(card=>card.ref===id))
})

test('study time distinguishes playable lessons, planned work and a released overrun',()=>{
  const {api,ui,run} = openCourse(new Map(),'#core')
  assert.equal(ui.dashboard().next.time,'7 min')
  api.arrivalMenu()
  const times = run('studyTimes')
  for (const item of ui.practice.api.sessions) assert.equal(item.time,times.sessions[item.id])
  api.go('curriculum',0)
  const data = ui.page.api
  const plan = curriculum(data)
  assert.ok(plan.available.includes('About '+times.levels['core-Beginner'].time))
  times.tracks.core={complete:true,time:'1,733 h'}
  assert.equal(api.trackTime({id:'core'}),'about 1,733 h')
  const item = plan.arcs[0].entries[0]
  assert.equal(item.time,'20 h planned · About '+times.modules.B01.time+' available')
  const estimate = value => moduleDetails({...data,times:{...times,episodes:{'B01-E01':value}}},item.module).episodes[0].heading
  assert.equal(estimate(times.episodes['B01-E01']),'Episode 1 · 4 h planned · About '+times.episodes['B01-E01'].time+' available')
  assert.equal(estimate({complete:false,time:'35 min'}),'Episode 1 · 4 h planned · About 35 min available')
  assert.equal(estimate(undefined),'Episode 1 · 4 h planned')
  assert.equal(estimate({complete:true,time:'5 h 30 min'}),'Episode 1 · About 5 h 30 min')
})

test('the first eight station sessions reach review, including five shuffled vowels', () => {
  const storage = new Map()
  const { api, station, db, run, finishAudio, arrivalStats } = openCourse(storage)
  const sessions = run('arrivals.slice(0,8)')
  assert.equal(sessions.length, 8)
  api.arrivalMenu()
  for (const [i, lesson] of sessions.entries()) {
    api.openArrival(i)
    const entry = db.arrivals[lesson.id]
    station('next')
    if (!i) station('choose', (lesson.read.answer + 1) % lesson.read.options.length)
    station('choose', lesson.read.answer)
    assert.equal(entry.read, i ? 'First try' : 'Retried')
    station('next')
    const order = entry.attempt.order
    if (lesson.id === 'B01-02') assert.deepEqual([...order].sort(), [0, 1, 2, 3, 4])
    for (const line of order || [lesson.listen.line]) {
      assert.equal(entry.step, 2)
      station('hear', line)
      finishAudio(lesson.lines[line].clip)
      station('choose', order ? line : lesson.listen.answer)
      station('next')
    }
    assert.equal(entry.listen, 'First try')
    assert.equal(entry.step, 3)
    if (lesson.id === 'B01-07') {
      station('badge', 2)
      station('swap')
    }
    station('model')
    station('hear', lesson.speak.model)
    finishAudio(lesson.lines[lesson.speak.model].clip)
    station('supported')
    assert.equal(entry.spoke, 'supported')
    assert.equal(arrivalStats().done, i + 1)
  }
  const reloaded = openCourse(storage)
  assert.equal(reloaded.arrivalStats().done, 8)
  const cards = reloaded.api.cardsFor(0).map(reloaded.api.cardContent)
  assert.ok(cards.length > 0)
  assert.equal(new Set(cards.map(c => c.text)).size, cards.length)
  for (const card of cards) {
    reloaded.api.playCard(card)
    reloaded.finishAudio(card.clip)
  }
})

test('multi-part speaking examples preserve the authored beat line and model order',()=>{
  const {api,db,ui,run,station,finishAudio} = openCourse()
  for (const [index,session] of run('arrivals').entries()) {
    if (!session.speak?.models) continue
    api.openArrival(index)
    let beats = 0
    const feedback = {beatCount:()=>beats,showBeats:count=>{beats=count}}
    for (const i of session.pattern.keys()) ui.practice.api.act({kind:'tap',index:i},feedback)
    assert.equal(beats,session.pattern.length)
    const line = session.lines[session.patternLine ?? session.speak.model]
    assert.equal(line.reading.replace(/[。、？]/g,''),session.pattern.join(''))
    finishAudio(line.clip)
    station('next')
    station('choose',session.read.answer)
    station('next')
    station('hear',session.listen.line)
    finishAudio(session.lines[session.listen.line].clip)
    station('choose',session.listen.answer)
    station('next')
    station('model')
    const examples = ui.practice.api.activity.models
    assert.deepEqual(Array.from(examples,line=>line.index),[...session.speak.models])
    for (const {index,clip} of examples) {
      station('hear',index)
      finishAudio(clip)
    }
    station('supported')
    assert.equal(db.arrivals[session.id].done,true)
    assert.deepEqual(structuredClone(ui.practice.api.activity.scores),[
      ['Reading','First try'],['Listening','First try'],['Speaking','With help']
    ])
  }
})

test('interrupted station audio cannot unlock a new attempt, transcript support is logged', () => {
  const storage = new Map()
  const first = openCourse(storage)
  first.api.openArrival(0)
  first.station('next')
  first.station('choose', first.run('arrivals[0].read.answer'))
  first.station('next')
  first.station('hear', 0)
  const lateEnd = first.player.onended
  first.api.go('learn')
  lateEnd()
  assert.equal(first.player.playing, false)
  assert.ok(!first.db.arrivals['B01-01'].attempt.listen[0].heard)

  const next = openCourse(storage)
  assert.equal(next.arrivalStats().inProgress, true)
  next.api.openArrival(0)
  const session = next.db.arrivals['B01-01']
  assert.equal(session.step, 2)
  const option = next.run('arrivals[0].listen.answer')
  next.station('choose', option)
  assert.equal(session.listen, undefined)
  next.station('text')
  assert.ok(next.ui.revealed)
  next.station('choose', option)
  assert.equal(session.listen, 'Transcript used')
})

test('all pilots play the assigned lines on first visits and all alternate replies on replay', () => {
  const { api, run, answer, finishAudio, player, db, ui } = openCourse()
  const scenes = run('scenes')
  for (const [i, scene] of scenes.entries()) {
    const slots = run('lessonAudio')[scene.ref]
    for (const branch of scene.alt ? ['', 'alt.'] : ['']) {
      api.start(i)
      ui.practice.api.play('phrase', true)
      assert.ok(player.playbackRate < 1)
      finishAudio(slots.phrase)
      ui.practice.api.move(1)
      answer(scene.read, true)
      ui.practice.api.move(2)
      ui.practice.api.listen(false)
      assert.equal(player.playbackRate, 1)
      finishAudio(slots.listen)
      answer(scene.listen)
      ui.practice.api.move(3)
      const {api:pilot, words} = ui.practice
      pilot.markModel()
      pilot.play('answer')
      finishAudio(slots.answer)
      const reply = pilot.turn(false)
      pilot.play('reply')
      finishAudio(slots[branch + 'reply'])
      const turn = branch ? scene.alt : scene
      assert.equal(reply.clip,slots[branch+'reply'])
      assert.equal(plain(words.parts.japanese(reply.clip)),turn.reply)
      pilot.play('last')
      finishAudio(slots[branch + 'last'])
      assert.equal(reply.example,slots[branch+'last'])
      assert.equal(plain(words.parts.japanese(reply.example)),turn.last)
      pilot.rate('supported')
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
    assert.equal(api.practiceLog().filter(row => row.session.done).length, scenes.filter(s=>s.trackId===run('tracks')[track].id).length)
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
  const { api, ui, db } = openCourse(storage)
  api.start(0)
  api.move(4)
  api.go('review')
  const id = ui.page.api.card.id
  const count = api.due().length
  ui.page.api.grade(2)
  assert.equal(db.history, 0)
  ui.page.api.reveal()
  ui.page.api.grade(2)
  const reloaded = openCourse(storage)
  assert.equal(reloaded.db.history, 1)
  assert.equal(reloaded.db.cards[id].stage, 1)
  assert.equal(reloaded.api.due().length, count - 1)
  assert.ok(!reloaded.api.due().includes(id))
})

test('review displays the same interval as the scheduler for older out-of-range cards', () => {
  const {api,db,ui}=openCourse()
  db.cards['0-0']={stage:8,at:1}
  db.cards['ex-FB01-0']={stage:1,at:2}
  api.go('review')
  ui.page.api.reveal()
  assert.equal(ui.page.api.card.interval,60)
  assert.deepEqual([...ui.page.api.filters].map(f=>f.due),[2,1,1,0,0,0])
  ui.page.api.grade(2)
  assert.equal(db.cards['0-0'].stage,5)
  assert.equal(ui.page.api.card.id,'ex-FB01-0')
})

test('Meet Ren opens with the audio lesson, remembers a chapter and returns to the right practice step', () => {
  const storage = new Map()
  const first = openCourse(storage)
  const seconds = Math.round(first.run('meetRen.reduce((total,t) => total + (t.versions?.guided?.duration ?? t.duration), 0)'))
  assert.equal(first.ui.dashboard().next.audio.duration,`${Math.floor(seconds/60)}:${String(seconds%60).padStart(2,'0')}`)
  first.api.startStation(0)
  const player = first.ui.player.api
  assert.match(first.player.src,/01-welcome\.mp3\?v=[a-f0-9]{12}$/)
  assert.ok(first.player.playing)
  player.jump(2)
  player.playLine(3)
  const position = first.player.currentTime
  assert.ok(position > 0)
  player.control('toggle')
  assert.equal(first.player.playing,false)
  assert.equal(first.arrivalStats().done,0)
  assert.equal(first.db.arrivals['B01-01'],undefined)
  const again = openCourse(storage)
  again.api.openLesson()
  assert.match(again.player.src,/03-meaning\.mp3\?v=[a-f0-9]{12}$/)
  assert.equal(again.player.currentTime,position)
  player.replayAs('practice')
  assert.match(first.player.src,/08-replay-practice\.mp3\?v=[a-f0-9]{12}$/)
  assert.equal(first.player.playbackRate,1)
  player.replayAs('natural')
  assert.match(first.player.src,/08-replay\.mp3\?v=[a-f0-9]{12}$/)
  assert.equal(first.player.playbackRate,1)
  player.control('practice')
  assert.equal(first.player.playing,false)
  first.station('next')
  first.api.openLesson(true)
  first.ui.player.api.control('practice')
  assert.equal(first.db.arrivals['B01-01'].step,1)
  assert.equal(first.arrivalStats().done,0)
})

test('Meet Ren hands off to Five vowels audio, then resumes the exact practice step independently',()=>{
  const storage = new Map()
  const app = openCourse(storage,'','?lesson=B01-01')
  const {ui,station,db,run} = app
  station('next')
  station('choose',run('arrivals[0].read.answer'))
  station('next')
  station('text')
  station('choose',run('arrivals[0].listen.answer'))
  station('next')
  station('independent')
  assert.equal(ui.practice.api.activity.next,'Listen · Five vowels')
  station('continue')
  assert.equal(ui.player.api.title,'Five vowels')
  assert.ok(app.player.playing)
  assert.equal(db.arrivals['B01-02'],undefined)
  ui.player.api.jump(1)
  ui.player.api.take('clear')
  ui.player.api.control('practice')
  assert.equal(ui.practice.api.id,'B01-02')
  station('next')
  const again = openCourse(storage)
  const next = again.run('nextActivity(arrivals[0])')
  assert.equal(next.label,'Resume · Five vowels')
  next.open()
  assert.equal(again.ui.practice.api.step,1)
  again.ui.practice.api.listen()
  assert.equal(again.ui.player.state.index,1)
  assert.equal(again.ui.player.state.mode,'clear')
  assert.equal(again.ui.player.api.practiceLabel,'Resume practice')
  assert.equal(again.arrivalStats().done,1)
})

test('every recorded B01 continuation starts with audio and hands off to its own exercise',()=>{
  const {run,ui,api} = openCourse()
  const sessions = run('CourseReader.sessions')
  const ids = run("courseMap.byId.get('B01').module.episodes.flatMap(e=>e.sessions)")
  const audio = new Map([...run('audioLessons').values()].map(lesson=>[lesson.practice,lesson]))
  for (let i=1;i<ids.length;i++) {
    const previous = sessions.get(ids[i-1])
    const target = sessions.get(ids[i])
    const lesson = audio.get(target.key)
    if (!lesson) continue
    let action
    if (previous.kind==='pilot') {
      api.start(previous.index)
      ui.practice.api.move(4)
      action=ui.practice.api.activity.next
    } else action=run('nextActivity(arrivals['+previous.index+'])')
    assert.equal(action.label,'Listen · '+target.title)
    action.open()
    assert.equal(ui.player.api.title,lesson.title)
    ui.player.api.control('practice')
    assert.equal(ui.practice.api.title,target.title)
    if (target.kind==='arrival') assert.equal(ui.practice.api.id,target.key)
    else {
      assert.equal(ui.practice.api.ref,target.moduleId)
      ui.practice.api.move(1)
      ui.practice.api.audio.open()
      assert.equal(ui.player.api.practiceLabel,'Resume practice')
      ui.player.api.control('practice')
      assert.equal(ui.practice.api.step,1)
    }
  }
})

test('a finished recording without a practice attempt leads directly to the associated activity',()=>{
  const app = openCourse()
  app.db.audioLessons={'five-vowels':{finished:true}}
  const next = app.run('nextActivity(arrivals[0])')
  assert.equal(next.label,'Practise · Five vowels')
  next.open()
  assert.equal(app.ui.practice.api.id,'B01-02')
  assert.equal(app.ui.practice.api.step,0)
  assert.equal(app.arrivalStats().done,0)
})

test('following a topic and related links preserves the exact podcast, loop and recording', () => {
  const studio = openCourse()
  const {run, ui, db} = studio
  studio.api.openLesson()
  const pod = run('lessonDeck')
  pod.load(4)
  assert.match(studio.player.src,/05-name-guided\.mp3/)
  pod.seek(11.448)
  pod.changeRepeat('line')
  const shelf = run('Shelf')
  const topic = ui.player.api.chapters[ui.player.state.index].topics.find(t=>t.id==='desu')
  assert.equal(topic.title,'Names and です')
  const player = studio.player
  ui.player.api.openShelf(topic.id)
  assert.ok(!player.playing && !pod.playing)
  assert.equal(ui.shelf.page.content.title,topic.title)
  ui.shelf.model.navigate('negatives')
  assert.equal(ui.shelf.page.content.title,'Saying no and not')
  assert.equal(db.meetRen.position,11.448)
  shelf.dismiss()
  assert.ok(player.playing && pod.playing)
  assert.equal(player.currentTime,11.448)
  assert.equal(player.playbackRate,1)
  assert.match(player.src,/05-name-guided\.mp3/)
  assert.equal(ui.player.state.repeat,'line')
  assert.equal(run('lessonDeck'),pod)
  pod.pause()
  shelf.open('kana')
  assert.equal(ui.shelf.page.content.label,'Hiragana · Basic')
  shelf.dismiss()
  assert.ok(!player.playing && !pod.playing)
  assert.deepEqual(Object.keys(db.cards),[])
  assert.equal(db.foundationPractice,undefined)
  pod.close()
})

test('a shelf visit preserves a quiz attempt, including the selected answer', () => {
  const {api, run, ui, db} = openCourse()
  api.start(0)
  ui.practice.api.move(1)
  const q = run('scenes[0].read')
  const wrong = (q.correct+1)%q.opts.length
  const lesson = ui.practice
  assert.equal(lesson.api.choose(wrong).correct,false)
  const before = JSON.stringify(db.sessions[0])
  const shelf = run('Shelf')
  shelf.open('kana')
  shelf.dismiss()
  assert.equal(ui.practice,lesson)
  assert.equal(JSON.stringify(db.sessions[0]),before)
  assert.equal(lesson.api.step,1)
  assert.equal(lesson.api.choose(q.correct).correct,true)
  assert.equal(db.sessions[0].read,'Retried')
})

test('shared review keeps homographs, skips duplicates and persists separate skill ratings', () => {
  const storage = new Map()
  const {run,api,ui,db} = openCourse(storage)
  const f = run('Foundations')
  const term = id => f.sheets.get(id).rows.find(r=>r[0]==='一日')
  for(const id of ['duration','dates','duration']) f.addCard(id,term(id))
  assert.equal(api.due(4).length,2)
  assert.equal(api.due(0).length,0)
  api.go('review')
  ui.page.api.selectFilter(4)
  ui.page.api.reveal()
  assert.equal(ui.page.api.card.reading,'いちにち')
  ui.page.api.grade(2)
  ui.page.api.reveal()
  assert.equal(ui.page.api.card.reading,'ついたち')
  ui.page.api.grade(2)
  assert.ok(ui.page.api.foundations)
  assert.equal(ui.page.api.card,undefined)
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

test('cast links select the episode, module or Love chapter without marking it complete', () => {
  const {api,ui,db,run}=openCourse()
  const {module}=run('courseMap.paths[1][2].items[0]')
  const episode=module.episodes[1]
  api.openOutline(module.id,episode.id)
  assert.equal(ui.page.name,'curriculum')
  assert.equal(ui.page.api.track.id,'fandom')
  assert.equal(ui.page.api.level,2)
  assert.equal(ui.page.api.outline.moduleId,module.id)
  assert.equal(ui.page.api.outline.episodeId,episode.id)
  ui.page.api.selectLevel(1)
  assert.equal(ui.page.api.outline,undefined)
  api.openOutline('B01',episode.id)
  assert.equal(ui.page.api.track.id,'fandom')
  api.openOutline('B01')
  assert.equal(ui.page.api.track.id,'core')
  assert.equal(ui.page.api.level,0)
  assert.equal(ui.page.api.outline.moduleId,'B01')
  assert.equal(ui.page.api.outline.episodeId,undefined)
  api.readChapter(0)
  assert.equal(ui.studio.progress.currentTrack(),'love')
  assert.equal(ui.reader.slot,0)
  assert.equal(Object.keys(db.readChapters).length,0)
})

test('curriculum links, filters and sample lessons follow the chosen track and level', () => {
  const {api,ui,run}=openCourse(new Map(),'#core/advanced')
  const plan = ()=>curriculum(ui.page.api)
  const sections = choice=>filterArcs(plan(),choice)
  const items = choice=>sections(choice).arcs.flatMap(arc=>arc.entries)
  const episodes = choice=>items(choice).flatMap(item=>moduleDetails(ui.page.api,item.module).episodes)
  const tasks = ()=>episodes('').filter(e=>e.heading.startsWith('Independent task'))
  assert.equal(ui.page.name,'curriculum')
  assert.equal(plan().overview,'1,700 planned hours · 70 modules · 350 episodes')
  assert.match(plan().duration,/1,000 hours · 40 modules · 200 episodes/)
  assert.equal(items('').length,40)
  assert.equal(tasks().filter(e=>e.heading.includes('5 h')).length,40)
  assert.equal(run('scenes')[ui.page.api.sample].ref,'A07')
  assert.equal(sections('arc-5').count,5)
  assert.match(items('arc-5').map(i=>i.module.title).join(' '),/The spare key.*Who closes the café.*Bread before sunrise/)
  assert.ok(episodes('arc-5').some(e=>e.activities.some(a=>a.id==='A07-E04-S001')))
  assert.equal(sections('Health, ageing and wellbeing').count,3)
  assert.equal(items('').filter(i=>i.module.checkpoint).length,40)
  ui.page.api.selectLevel(1)
  assert.match(plan().duration,/500 hours · 20 modules · 100 episodes/)
  assert.ok(episodes('').some(e=>e.activities.some(a=>a.id==='I05-E02-S001')))
  ui.page.api.selectLevel(0)
  assert.match(plan().duration,/200 hours · 10 modules · 50 episodes/)
  assert.equal(tasks().filter(e=>e.heading.includes('4 h')).length,10)
  const station=episodes('').find(e=>e.id==='B01-E01')
  const arrivals=run('arrivals').filter(a=>a.episodeId===station.id)
  assert.ok(arrivals.length >= 9)
  assert.equal(station.stationCount,arrivals.length===station.sessions.length ? arrivals.length : 0)
  for (let track=1;track<=3;track++) {
    api.chooseTrack(track)
    for(let band=0;band<3;band++){
      ui.page.api.selectLevel(band)
      const count=track===2 ? [10,12,20][band] : [10,16,24][band]
      const hours=track===2 ? [4,5,5][band] : [2,2.5,2.5][band]
      assert.ok(plan().overview.includes(track===2 ? '42 modules · 210 episodes' : '50 modules · 250 episodes'))
      assert.equal(items('').length,count)
      assert.equal(tasks().filter(e=>e.heading.includes(' · '+hours+' h')).length,count)
      assert.ok(plan().themes.length)
      if(band) assert.equal(plan().path.moduleHours,hours*5)
      assert.ok(sections('arc-0').count<count)
      const sample=run('scenes')[ui.page.api.sample]
      assert.equal(sample.trackId,ui.page.api.track.id)
      assert.equal(sample.levelIndex,band)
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
  for(const ref of ['B01','I05','I20','A40','FB10','SI06','LA07']) api.addExample(ref,0)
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
  const {api,db,run,ui}=openCourse(storage,'#love/intermediate')
  const chapters=run('chapters')
  const chapterId=()=>chapters[db.lastChapter].id
  const slot=id=>chapters.findIndex(c=>c.id===id)
  const list = filterArcs(curriculum(ui.page.api),'Shared memories')
  assert.equal(list.count,2)
  assert.ok(list.arcs.some(arc=>arc.entries.some(entry=>entry.chapter===slot('LI11'))))
  api.openChapter(10)
  assert.equal(chapterId(),'LI01')
  api.markRead(10)
  assert.equal(chapterId(),'LI11')
  assert.match(ui.reader.heading,/Intermediate · Scene 12/)
  assert.equal(ui.reader.previous,10)
  ui.reader.save(0)
  const key='line-'+db.lastChapter+'-0'
  const reloaded=openCourse(storage)
  assert.equal(reloaded.api.nextChapter(),slot('LI11'))
  assert.equal(reloaded.api.cardContent(key).ref,'LI11')
  api.markRead(db.lastChapter)
  assert.equal(chapterId(),'LI02')
  api.openChapter(slot('LA24'))
  api.markRead(db.lastChapter)
  assert.equal(chapterId(),'LA10')
  assert.match(ui.reader.heading,/Advanced · Scene 50/)
  assert.equal(ui.reader.nextLabel,'Finish scene')
  ui.reader.next()
  assert.equal(ui.page.name,'learn')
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
  const {run,api,ui}=openCourse()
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
  assert.equal(ui.reader.links.way.id,'ways:story-LB06')
  ui.reader.chooseRole('Ren')
  assert.equal(ui.reader.links.way,undefined)
  assert.ok(ui.reader.lines.some(line=>line.mine))
  assert.ok(ui.reader.lines.every(line=>!line.mine || !line.japanese))
  assert.equal(Ways.arrivalsKeys.length,arrivals.length)
  assert.equal(Ways.podcastKeys.length,meetRen.length)
  for(const k of [...Ways.arrivalsKeys,...Ways.podcastKeys]) assert.ok(Ways.entries.has(k))
})

test('compare, listen, change audience and resume without losing the pilot or confusing practice and review',()=>{
  const storage=new Map()
  const {api,run,ui,db,finishAudio}=openCourse(storage)
  const shelf=run('Shelf')
  api.start(run('scenes.findIndex(s=>s.ref==="FB02")'))
  const lesson=ui.practice
  assert.equal(lesson.api.activity.ways.way.id,'ways:FB02-2')
  lesson.api.activity.ways.open('ways:FB02-2')
  const panel=()=>ui.shelf.page.content.panel
  const act=(fd,id,i)=>ui.shelf.model.action({fd,id,i})
  assert.ok(panel().versions.some(v=>v.text==='何話まで見た？'))
  assert.ok(panel().versions.some(v=>v.text.includes('ご覧になりましたか')))
  assert.ok(panel().versions.some(v=>v.roman.includes('nanwa made mita')))
  act('way-hear',null,0)
  finishAudio('FB02-phrase')
  act('way-save',null,0)
  act('way-save',null,1)
  act('way-mode','say')
  assert.equal(panel().audience,'Close friend')
  assert.equal(panel().version,undefined)
  act('way-reveal')
  assert.equal(panel().version.text,'何話まで見た？')
  act('way-hit')
  act('way-mode','notice')
  assert.equal(panel().view,'notice')
  assert.equal(panel().detail,undefined)
  act('way-choose',null,1)
  act('way-mode','compare')
  shelf.open('speech-endings')
  assert.ok(ui.shelf.page.back)
  act('back-ways')
  assert.ok(panel().versions.some(v=>v.text==='何話まで見た？'))
  shelf.dismiss()
  assert.equal(ui.practice,lesson)
  assert.equal(db.history,0)
  const after=openCourse(storage)
  const stats=after.db.speechPractice['FB02-2']
  assert.equal(stats.say[1],true)
  assert.equal(Object.keys(stats.notice).length,1)
  assert.equal(after.api.due(1).length,2)
  assert.match(after.api.cardContent('ex-FB02-1').prompt,/New fan/)
  assert.match(after.api.cardContent('way:FB02-2:1').prompt,/Close friend/)
  after.api.go('progress')
  assert.ok(after.ui.page.api.ways.some(w=>w.say[1]))
})

test('a shared pilot opens beneath the comparison and a bad comparison key is ignored',()=>{
  const {ui}=openCourse(new Map(),'','?lesson=FB02&reference=ways:FB02-2')
  assert.ok(ui.shelf.page.content.panel.versions.some(v=>v.audience==='Close friend'))
  ui.shelf.model.close()
  assert.equal(ui.practice.api.title,'No spoilers, please')
  const other=openCourse(new Map(),'','?reference=ways:not-found')
  assert.equal(other.ui.shelf,undefined)
})

test('a comparison plays the cast first and closing the shelf cancels the remaining audience',()=>{
  const {api,run,finishAudio,ui}=openCourse()
  const utterances=[]
  api.SpeechSynthesisUtterance=class {constructor(text){this.text=text}}
  api.speechSynthesis={speak:u=>utterances.push(u),cancel(){},getVoices:()=>[{lang:'ja-JP'}]}
  const shelf=run('Shelf')
  shelf.open('ways:FB02-2')
  ui.shelf.model.action({fd:'way-all'})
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
  const {api, ui, db} = studio
  api.openLesson()
  const {take,playLine,jump,seek,control} = ui.player.api
  const caption = () => ui.player.frame.caption
  seek(12.5)
  control('toggle')
  const welcome = studio.player.src
  take('practice')
  assert.equal(studio.player.src,welcome)
  assert.equal(studio.player.currentTime,12.5)
  assert.equal(db.meetRen.scene,'practice')
  studio.player.onended()
  assert.match(studio.player.src,/02-station-practice\.mp3/)
  playLine(4)
  assert.equal(studio.player.currentTime,9.95)
  assert.match(caption().who,/Emi · Sound it out/)
  assert.ok(caption().beats.length)
  control('toggle')
  take('clear')
  assert.ok(!studio.player.playing)
  assert.equal(studio.player.currentTime,8.54)
  assert.equal(caption().beats.length,0)
  jump(4)
  assert.match(studio.player.src,/05-name-guided\.mp3/)
  playLine(2)
  assert.equal(caption().who,'Ren · Natural')
  playLine(4)
  assert.equal(caption().who,'Ren · Sound it out')
  playLine(5)
  seek(21.371)
  take('practice')
  assert.equal(studio.player.currentTime,21.801)
  assert.equal(caption().who,'Tom')
  assert.equal(caption().beats.length,0)
  control('toggle')
  const again = openCourse(storage)
  again.api.openLesson()
  assert.equal(again.player.currentTime,21.801)
  assert.match(again.player.src,/05-name-practice\.mp3/)
  assert.equal(again.player.playbackRate,1)
  again.ui.player.api.jump(7)
  assert.match(again.player.src,/08-replay-clear\.mp3/)
  assert.equal(again.db.meetRen.examples,'practice')
})

test('old bookmarks follow the same line on the new default timeline', () => {
  const studio = openCourse()
  studio.db.meetRen = {index:4, position:20.941}
  studio.api.openLesson()
  assert.match(studio.player.src,/05-name-guided\.mp3/)
  assert.equal(studio.player.currentTime,21.371)
  assert.equal(studio.ui.player.frame.caption.who,'Tom')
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
    const {player,guide} = app.ui
    const session = () => app.ui.dashboard().sessions.find(s=>s.id===ref+'-E01-S001')
    assert.equal(app.run('currentAudioLesson.id'),id)
    assert.ok(!app.player.playing)
    assert.equal(session().audio.title,player.api.title)
    assert.equal(player.frame.transcript.filter(row=>row.turn).length,turns)
    assert.ok(player.frame.caption.words.some(part=>part.model))
    if (ref==='FB01') guide.save({...guide.preferences,english:true,colours:'always'})
    assert.equal(app.db.wordGuide.english,true)
    assert.equal(app.db.wordGuide.colours,'always')
    player.api.playLine(2)
    assert.equal(app.db.audioLessons[id].index,2)
    assert.ok(app.player.playing)
    assert.ok(app.player.src.includes(app.run('currentAudioLesson.chapters[2].file')))
    player.api.control('toggle')
    player.api.control('back')
    assert.match(session().audio.position,/^Line 3/)
    assert.equal(app.ui.dashboard().next.id,session().id)
    app.ui.studio.navigate('curriculum')
    const data = app.ui.page.api
    const module = data.paths[0].items.find(item=>item.module.id===ref).module
    assert.ok(moduleDetails(data,module).episodes.some(episode=>episode.audio.some(audio=>audio.id===id)))
    const next = openCourse(storage,'','?lesson='+id)
    assert.equal(next.db.audioLessons[id].index,2)
    assert.equal(next.run('db.meetRen'),undefined)
    assert.ok(next.db.sessions.every(s=>!s.done))
    assert.equal(Object.keys(next.db.cards).length,0)
    next.ui.player.api.control('practice')
    assert.equal(next.ui.practice.api.ref,ref)
    assert.equal(next.ui.guide.preferences.colours,'always')
    assert.equal(next.ui.guide.preferences.english,true)
    assert.equal(next.ui.practice.api.activity.phrase,ref+'-phrase')
    next.ui.practice.api.move(2)
    assert.equal(next.ui.practice.api.activity.reply,ref+'-listen')
    assert.ok(!next.run('db.sessions[idx].attempt.text'))
    next.ui.practice.api.markTranscript()
    assert.ok(next.run('db.sessions[idx].attempt.text'))
  }
})

function openDesk(storage) {
  const app = openCourse(storage)
  const steps = app.run("CourseReader.sequence(arrivals.find(s=>s.id==='B01-09')).steps")
  app.api.openArrival(app.run('arrivals.findIndex(s=>s.id==="B01-09")'))
  const entry = app.db.arrivals['B01-09']
  const screen = ()=>app.ui.practice.api.screen
  function press(kind,choice) {
    assert.equal(app.ui.practice.kind,'badge')
    app.ui.practice.api.act({kind,choice})
  }
  function solve(i) {
    const {clips,answer} = steps[i]
    if (clips) {
      press('play')
      clips.forEach(app.finishAudio)
      assert.equal(app.ui.completion,'Exchange complete.')
    }
    press('choose',answer)
    press('next')
  }
  return {...app,entry,steps,screen,press,solve}
}

test('each practice sequence tracks its own four skills, two-turn replies and final review',()=>{
  const app = openCourse()
  const {api,db,run,ui,finishAudio} = app
  const events = observations(app)
  const reader = run('CourseReader')
  const press = (kind,choice)=>ui.practice.api.act({kind,choice})
  const screen = ()=>ui.practice.api.screen
  for (const [index,row] of reader.arrivals.entries()) {
    if (row.kind!=='sequence') continue
    const {sessionId} = row
    const {steps,finishTitle,ending} = reader.sequence(row)
    const bus = sessionId==='B01-E05-S001'
    const expected = []
    const transitions = []
    api.openArrival(index)
    assert.equal(ui.practice.api.id,row.id)
    if (bus) {
      assert.equal(screen().stamp,'Route check')
      assert.equal(screen().stampIcon,'bus')
    }
    for (const step of steps) {
      const stage = step.options ? step.clips ? 1 : 0 : step.clips ? 2 : 3
      assert.equal(ui.practice.api.stage,stage)
      assert.equal(screen().title,step.title)
      expected.push([step.id,['read','listen','speak','recall'][stage],step.prompts?'T002':undefined,'independent'])
      if (step.clips) {
        assert.equal(screen().locked,true)
        press('play')
        finishAudio(step.clips[0])
        if (step.prompts) {
          press('reply')
          assert.equal(screen().prompt,step.prompts[1])
        }
        step.clips.slice(1).forEach(finishAudio)
        if (step.clips.length===1) assert.equal(ui.completion,'Reply complete.')
      }
      if (step.options) {
        press('choose',step.answer)
        if (screen().answer.next!=='Continue') transitions.push(screen().answer.next)
        press('next')
      } else {
        press('check')
        assert.deepEqual(Array.from(screen().examples,line=>line.clip),[...step.models])
        press('independent')
      }
    }
    if (bus) assert.deepEqual(transitions,['Listen at the bus stop','Speak to the driver'])
    if (sessionId==='B01-E01-S009') assert.deepEqual(transitions,['Check the tapes','Take a role'])
    assert.equal(screen().kind,'summary')
    assert.equal(screen().title,finishTitle)
    assert.equal(screen().ending,ending)
    assert.deepEqual(structuredClone(screen().scores),[
      ['Reading','First try'],['Listening','First try'],['Speaking','On my own'],['Recall','On my own']
    ])
    assert.equal(db.arrivals[row.id].done,true)
    assert.equal(db.arrivals[row.id].visits,1)
    const own = events.filter(e=>e.sessionId===sessionId)
    assert.deepEqual(own.filter(e=>e.type==='attempt').map(e=>[e.activityId,e.skillId,e.turnId,e.outcome]),expected)
    assert.equal(own.filter(e=>e.type==='complete').length,1)
    const reviewed = new Set(app.api.cardsFor().map(slot=>api.cardContent(slot).text))
    for (const card of row.cards) assert.ok(reviewed.has(row.lines[card.line].ja))
    const route = reader.courseMap.byId.get(row.moduleId).module.episodes.flatMap(e=>e.sessions)
    if (route.at(-1)===sessionId) {
      assert.equal(screen().next,'All lessons')
      ui.practice.api.continue()
      assert.equal(ui.practice,undefined)
      assert.equal(run('page'),'learn')
    }
  }
})

test('the badge desk resumes feedback, requires both voices and keeps assisted answers separate',()=>{
  const storage = new Map()
  const first = openDesk(storage)
  assert.deepEqual([...first.screen().slip],['First guest','れん','By the mic','エミ'])
  assert.equal(first.screen().answer,undefined)
  first.press('choose',2)
  const app = openDesk(storage)
  assert.match(app.screen().hint,/badge already on the desk/)
  assert.equal(app.screen().options[2].disabled,true)
  for (let i=0;i<3;i++) app.solve(i)
  assert.equal(app.entry.read,'Retried')
  const q = app.steps[3]
  assert.equal(app.screen().audio.transcript,undefined)
  assert.equal(app.screen().locked,true)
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
  assert.deepEqual(Array.from(resume.screen().audio.transcript,line=>line.clip),['intro-16','intro-17'])
  assert.equal(resume.screen().locked,false)
  resume.press('choose',q.answer)
  resume.press('next')
  for (let i=4;i<7;i++) resume.solve(i)
  assert.equal(resume.entry.listen,'Transcript used')
  assert.equal(resume.entry.step,7)
  resume.press('prev')
  assert.ok(resume.screen().answer.next)
  resume.press('next')
  assert.equal(resume.entry.step,7)
  assert.equal(resume.screen().audio.transcript,undefined)
  assert.equal(resume.screen().examples.length,0)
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
  const {entry,steps,press,finishAudio,screen} = app
  assert.equal(entry.attempt.rounds[7].turn,1)
  press('play')
  finishAudio('intro-11')
  assert.equal(app.ui.completion,'Your turn.')
  press('hint')
  assert.deepEqual(Array.from(screen().examples,line=>line.clip),['intro-7'])
  press('check')
  assert.equal(screen().checked,true)
  assert.equal(screen().supported,true)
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
      assert.deepEqual(Array.from(screen().examples,line=>line.clip),[...route.models])
      assert.equal(screen().supported,false)
    }
    press('independent')
  }
  assert.equal(entry.step,11)
  assert.equal(app.api.cardsFor(0).length,0)
  for (let i=11;i<15;i++) {
    assert.equal(screen().examples.length,0)
    press('check')
    assert.equal(screen().examples[0].clip,steps[i].models[0])
    press(i===13 ? 'later' : 'independent')
  }
  assert.equal(entry.spoke,'supported')
  assert.equal(entry.recall,'later')
  assert.equal(entry.inProgress,false)
  assert.equal(entry.done,true)
  assert.equal(entry.step,0)
  assert.equal(entry.visits,1)
  assert.equal(screen().kind,'summary')
  const following = app.run("courseMap.byId.get('B01').module.episodes.flatMap(ep=>ep.sessions)")
  const nextId = following[following.indexOf('B01-E01-S009')+1]
  const next = app.run('CourseReader.sessions').get(nextId)
  const recorded = [...app.run('audioLessons').values()].some(a=>a.practice===next.key)
  assert.equal(screen().next,recorded ? 'Listen · '+next.title : next.key==='B01' ? 'Try the bus scene' : 'Next session')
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
  assert.equal(repeat.arrivalStats().done,1)
})

test('session nine keeps its own transcript position, delivery, dictionary and practice attempt',()=>{
  const storage = new Map()
  const app = openCourse(storage)
  const session = app.ui.dashboard().sessions.find(s=>s.id==='B01-E01-S009')
  assert.equal(session.audio.title,'The badge mix-up')
  app.api.go('curriculum',0)
  const data = app.ui.page.api
  const station = moduleDetails(data,data.paths[0].items[0].module).episodes[0]
  assert.ok(station.audio.some(audio=>audio.id==='badge-mix-up'))
  app.api.startStation(8)
  const {api} = app.ui.player
  assert.match(app.player.src,/badge-mix-up\/01-guest-list\.mp3/)
  api.jump(2)
  api.playLine(3)
  api.take('practice')
  const at = app.run("currentAudioLesson.chapters[2].versions.practice.at[3]")
  assert.equal(app.player.currentTime,at)
  assert.equal(app.db.audioLessons['badge-mix-up'].delivery,'practice')
  const {caption} = app.ui.player.frame
  assert.match(plain(caption.words),/どなた/)
  assert.match(plain(caption.gloss),/Which person/)
  assert.match(caption.who,/Haru · Sound it out/)
  assert.ok(caption.beats.length)
  assert.equal(app.db.arrivals['B01-09'],undefined)
  assert.equal(app.db.meetRen,undefined)
  const after = openCourse(storage,'','?lesson=badge-mix-up')
  assert.equal(after.player.currentTime,at)
  assert.equal(after.player.playbackRate,1)
  assert.match(after.player.src,/03-pairs-practice\.mp3/)
  const player = after.ui.player
  player.api.jump(0)
  assert.equal(after.db.audioLessons['badge-mix-up'].delivery,'natural')
  player.api.jump(4)
  assert.equal(after.db.audioLessons['badge-mix-up'].delivery,'guided')
  assert.match(after.player.src,/05-question-guided\.mp3/)
  assert.ok(player.frame.transcript.some(row=>row.words?.some(part=>part.model==='donata')))
  player.api.replayAs('clear')
  assert.match(after.player.src,/08-voices-clear\.mp3/)
  player.api.control('practice')
  assert.match(after.ui.practice.api.screen.title,/Whose badge/)
  const resume = openCourse(storage)
  resume.api.startStation(8)
  assert.match(resume.ui.practice.api.screen.title,/Whose badge/)
  assert.equal(resume.arrivalStats().done,0)
})

test('episode order affects numbering but keeps each lesson, estimate, review and checkpoint together',()=>{
  const {api,run,db,ui} = openCourse()
  api.go('curriculum',0)
  const item = run("courseMap.byId.get('B01')")
  const [station,second,bus,fourth,checkpoint] = item.module.episodes
  item.module.episodes = [checkpoint,bus,station,second,fourth]
  db.cards['ex-B01-4'] = {stage:2,at:900}
  const times = run('studyTimes').episodes
  const [task,transport,arrival] = moduleDetails(ui.page.api,item.module).episodes
  assert.match(task.heading,/^Independent task/)
  assert.equal(task.id,'B01-E05')
  assert.ok(ui.page.api.saved(task.card))
  assert.equal(transport.heading,'Episode 2 · 4 h planned · About '+times['B01-E03'].time+' available')
  assert.ok(transport.activities.some(a=>a.id==='B01-E03-S001' && a.key==='B01'))
  assert.equal(transport.slot,2)
  assert.equal(transport.ways,'ways:B01-3')
  assert.equal(transport.card,'ex-B01-2')
  assert.ok(arrival.heading.includes('Episode 3 · 4 h planned · About '+times['B01-E01'].time+' available'))
  assert.ok(arrival.audio.some(a=>a.id==='badge-mix-up'))
  assert.equal(arrival.slot,0)
  ui.page.api.addExample('B01',arrival.slot)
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
  const expected={...old,sessions:Array.from({length:app.run('scenes.length')},(_,i)=>old.sessions[i] ?? {})}
  for (const field of Object.keys(old)) assert.deepEqual(data[field],expected[field])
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
  assert.match(app.ui.dashboard().next.audio.duration,/^\d+:\d\d$/)
  assert.throws(()=>app.run("SessionPackages.load('../other')"),/Unknown lesson/)
  const pending=app.api.openLesson(false,'badge-mix-up')
  const same=app.api.openArrival(8)
  assert.equal(scripts.length,1)
  assert.match(scripts[0].src,/packages\/B01-E01-S009\.js\?v=[a-f0-9]{12}$/)
  app.api.go('progress')
  const progress=app.ui.page
  assert.equal(progress.name,'progress')
  app.load(scripts[0].src.split('?')[0])
  scripts[0].onload()
  await Promise.all([pending,same])
  assert.equal(app.ui.page,progress)
  app.api.openArrival(8)
  assert.match(app.ui.practice.api.screen.title,/Whose badge/)
  assert.equal(scripts.length,1)
  assert.equal(app.run("SessionPackages.has('B01-E01-S001')"),false)
})

test('a failed session request can be retried and is shared with its practice',async()=>{
  const scripts=[]
  const app=openCourse(new Map(),'','',scripts)
  const pending=app.api.openLesson(false,'badge-mix-up')
  scripts[0].onerror()
  await pending
  assert.match(app.ui.failure.message,/lesson could not load/)
  const retry=app.ui.failure.retry()
  assert.equal(scripts.length,2)
  app.load(scripts[1].src.split('?')[0])
  scripts[1].onload()
  await retry
  assert.match(app.ui.player.api.title,/The badge mix-up/)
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
  for (const link of ['five-vowels','B01-E01-S002']) {
    const requests=[]
    const vowels=openCourse(new Map(),'','?lesson='+link,requests)
    assert.equal(requests.length,1)
    assert.match(requests[0].src,/packages\/B01-E01-S002\.js\?v=[a-f0-9]{12}$/)
    vowels.load(requests[0].src.split('?')[0])
    requests[0].onload()
    await new Promise(setImmediate)
    assert.equal(vowels.ui.player.api.title,'Five vowels')
    assert.equal(vowels.ui.player.api.chapters.length,8)
    assert.equal(vowels.db.arrivals['B01-02'],undefined)
  }
  assert.equal(openCourse(new Map(),'','?lesson=B01-02',[]).ui.practice.api.title,'Five vowels')
  assert.equal(openCourse(new Map(),'','?lesson=B01-03',[]).ui.practice.api.title,'Two beats')
  assert.match(openCourse(new Map(),'','?lesson=B01',[]).ui.practice.api.subtitle,/Find the right bus/)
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
  assert.match(app.ui.status.saved,/original progress preserved/)
})
