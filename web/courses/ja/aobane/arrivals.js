// Follow the authored order within a module, regardless of runtime array slots.
function arrivalMenu(session) { arrivalUI.menu(session) }
function enterPractice(session) {
  cleanup()
  page = 'learn'
  selected = courseMap.byId.get(session.moduleId).track
  db.current = db.tracks[selected]
  lessonLink()
  db.arrivals ??= {}
  nav()
}
function activityAction(item, compact = false) {
  const station = item.kind === 'arrival'
  const practise = () => station ? openArrival(item.index) : start(item.index)
  const audio = [...audioLessons.values()].find(lesson => lesson.practice === item.key)
  if (audio) {
    const progress = station ? db.arrivals?.[item.key] : db.sessions[item.index]
    const started = station ? progress?.inProgress : progress?.step
    if (started || (savedLesson(audio.id)?.finished && !progress?.done)) {
      return {label:(started ? 'Resume' : 'Practise')+' · '+item.title, open:practise}
    }
    return {label:'Listen · '+item.title, open:()=>openLesson(true,audio.id)}
  }
  const label = item.key === 'B01' ? 'Try the bus scene' : compact ? 'Next session' : 'Next · ' + item.title
  return {label, open:practise}
}
function followingActivity(session, compact = false) {
  const {module} = courseMap.byId.get(session.moduleId)
  const ids = module.episodes.flatMap(episode => episode.sessions)
  const next = CourseReader.sessions.get(ids[ids.indexOf(session.sessionId) + 1])
  return next && activityAction(next,compact)
}
function nextActivity(session, compact = false) {
  return followingActivity(session,compact) ?? {label:'All lessons', open:()=>go('learn')}
}
let activeSequence
function openArrival(i) {
  const s=arrivals[i]
  if (s?.kind==='sequence') {
    if (!SessionPackages.has(s.sessionId)) return loadSession(s.sessionId,()=>openArrival(i))
    activeSequence?.stop()
    activeSequence=sequenceFor(s)
    return activeSequence.open()
  }
  arrivalUI.open(i)
}
function stopArrival() { arrivalUI.stop(); activeSequence?.stop() }

const arrivalUI = (() => {
  const stages = ['Discover', 'Read', 'Listen', 'Speak']
  const speaking = { independent: 'On my own', supported: 'With help', later: 'Saved for later' }
  const number = i => String(i + 1).padStart(2, '0')
  const describe = (line, index) => ({...line, index, speaker: cast[line.speaker]?.name || line.speaker})
  const shuffle = values => {
    const a = values.slice()
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1))
      const picked = a[j]
      a[j] = a[i]
      a[i] = picked
    }
    return a
  }

  // State is stored by lesson ID. Transient playback and microphone state stay in this tab.
  let index, s, d, active = false, epoch = 0
  const is = n => s.id === 'B01-' + number(n - 1)
  function activities(session) {
    const episode = courseMap.episodes.get(session?.episodeId ?? 'B01-E01')
    return episode.sessions.map(id => CourseReader.sessions.get(id))
  }
  function progress(item) {
    return item.kind === 'arrival' ? db.arrivals?.[item.key] : db.sessions[item.index]
  }
  function stats(items = activities()) {
    const records = items.map(progress)
    const pending = records.findIndex(r => r?.inProgress)
    const fresh = records.findIndex(r => !r?.done)
    return {
      done: records.filter(r => r?.done).length,
      total: records.length,
      next: Math.max(pending >= 0 ? pending : fresh, 0),
      inProgress: pending >= 0
    }
  }
  function stop() {
    epoch++
    if (active && is(6)) setStationNoise(false)
    active = false
  }
  function menu(session) {
    const items = activities(session)
    const {episodeId, moduleId} = items[0]
    const episode = courseMap.episodes.get(episodeId)
    const {module, band} = courseMap.byId.get(moduleId)
    enterPractice(items[0])
    const p = stats(items)
    const action = p.inProgress ? 'Resume' : p.done === p.total ? 'Replay' : 'Start'
    const sessions = items.map((item, i) => {
      const r = progress(item)
      const goal = item.kind === 'arrival' ? arrivals[item.index].goal : scenes[item.index].about
      return {
        id:item.key, number:number(i), title:item.title, goal, time:studyTimes.sessions[item.key],
        done:!!r?.done, badge:r?.inProgress ? 'Resume' : r?.done ? 'Replay' : 'Start'
      }
    })
    renderPractice('arrival', {
      kind:'menu', done:p.done, next:p.next, action, sessions,
      heading:levels[band]+' · '+moduleId+' · Episode '+(module.episodes.indexOf(episode)+1),
      title:episode.title, intro:episodeId === 'B01-E01'
        ? 'Before you catch the bus to Aobane, meet the people at the station. Learn to greet them, read their badges and give your name.'
        : episode.task,
      leave:()=>go('learn'), start:i=>activityAction(items[i]).open()
    }, ()=>save(), ()=>menu(session))
  }
  function open(i) {
    if (!arrivals[i]) return menu()
    enterPractice(arrivals[i])
    index = i
    s = arrivals[i]
    rememberSession(s.sessionId)
    d = db.arrivals[s.id] ??= {}
    if (!d.inProgress) {
      d.attempt = { read: [], listen: [], round: 0 }
      if (is(2)) d.attempt.order = shuffle(s.lines.map((_, i) => i))
      d.inProgress = true
      d.step = 0
    }
    render()
  }
  function activity(pos) {
    if (pos === 0) return {
      kind:'discover', goal:s.goal, lines:s.lines.map(describe), pattern:s.pattern ?? [], coach:s.coach
    }
    if (pos === 1 || pos === 2) return quizData()
    if (pos === 3) return {
      kind:'speak', prompt:s.speak.prompt, check:s.speak.check, coach:is(8) ? s.coach : undefined,
      models:(s.speak.models ?? (is(8) ? [3, s.speak.model] : [s.speak.model])).map(i => describe(s.lines[i], i)),
      vowels:s.lines.map(l => l.ja).join('　')
    }
    return {
      kind:'complete', deferred:d.spoke === 'later',
      scores:[['Reading', d.read], ['Listening', d.listen], ['Speaking', speaking[d.spoke]]],
      next:nextActivity(s).label
    }
  }
  function render(choice,event) {
    // A retry replaces the question but can reuse its preloaded recording.
    cleanup({retainClips:choice!==undefined})
    active = true
    const done = !d.inProgress
    const pos = done ? stages.length : d.step
    const waysKey = pos === 0 || done ? Ways.arrivalsKeys[index] : undefined
    const topics = Foundations.arrivals[index]
    function warm() {
      if (pos === 0) lessonPlayer.warm(s.lines.map(line => line.clip))
      if (pos === 2) lessonPlayer.warm([s.lines[currentQuestion().line].clip])
      if (pos === 3) lessonPlayer.warm([s.lines[s.speak.model].clip, ...s.lines.map(line => line.clip)])
    }
    const ids = courseMap.episodes.get(s.episodeId).sessions
    const audio = stationLesson(index)
    const task = activity(pos)
    save(event)
    renderPractice('arrival', {
      kind:'session', id:s.id, title:s.title, position:s.moduleId+' · '+number(ids.indexOf(s.sessionId))+' / '+number(ids.length - 1),
      audioLabel:audio ? lessonLabel(audio.id) : undefined, stages, step:pos, activity:task,
      links:practiceReferences(topics, waysKey), menu:()=>menu(s), listen:()=>openLesson(true,audio.id), review:()=>go('review'), act, choice
    }, warm, ()=>render(choice))
  }

  function currentQuestion() {
    const a = d.attempt
    if (d.step === 1) return { ...s.read, state: a.read[0] ??= {} }
    const state = a.listen[a.round] ??= {}
    if (!a.order) return { ...s.listen, state }
    const line = a.order[a.round]
    return {
      state, line, prompt: s.listen.prompt, options: s.lines.map(l => l.ja), answer: line,
      why: line === s.listen.line ? s.listen.why : 'Say ' + s.lines[line].ja + ' in one beat, then listen again to compare.'
    }
  }
  function quizData() {
    const q = currentQuestion(), r = q.state
    const listening = d.step === 2
    const progress = listening && is(2) ? ` · Vowel ${d.attempt.round + 1} of ${s.lines.length}` : ''
    const locked = listening && !r.text && !r.done && !r.heard
    const options = q.options.map((label, i) => {
      const wrong = !!r.misses?.includes(i), right = !!r.done && i === q.answer
      const ja = /[ぁ-ヿ一-鿿]/.test(label) && !/[a-z]/i.test(label)
      return {label, ja, wrong, right, disabled:wrong || !!r.done}
    })
    const retry = listening ? 'Listen again and try another answer.' : 'Look closely at the writing and try again.'
    return {
      kind:'quiz', label:(listening ? 'Listening' : 'Reading') + progress, prompt:q.prompt, options,
      audio:listening ? describe(s.lines[q.line], q.line) : undefined, revealed:!!(r.text || r.done), locked,
      feedback:r.done ? q.why : r.misses?.length ? retry : '',
      next:!r.done ? '' : !listening ? 'Try listening' : hasRound() ? 'Next vowel' : 'Practise speaking'
    }
  }
  function hasRound() {
    const a = d.attempt
    return d.step === 2 && a.order && a.round + 1 < a.order.length
  }
  // A shuffled vowel keeps its own turn ID across attempts.
  function listeningTurn() {
    return d.step===2 && d.attempt.order ? 'T'+String(currentQuestion().line+1).padStart(3,'0') : undefined
  }
  function unlock(feedback,event) {
    const r = currentQuestion().state
    if (r.done) return
    feedback.unlock(!!r.text)
    save(event)
  }
  function chooseOption(i) {
    const q = currentQuestion(), r = q.state
    if (r.done || r.misses?.includes(i) || !q.options[i] || (d.step === 2 && !r.heard && !r.text)) return
    if (i !== q.answer) (r.misses ??= []).push(i)
    else {
      r.done = true
      const attempts = d.step === 1 ? d.attempt.read : d.attempt.listen
      const label = attempts.some(x => x.text) ? 'Transcript used'
        : attempts.some(x => x.misses?.length) ? 'Retried' : 'First try'
      if (!hasRound()) d[d.step === 1 ? 'read' : 'listen'] = label
    }
    const outcome = !r.done ? 'miss' : r.text || r.misses?.length ? 'supported' : 'independent'
    render(i,practiceAttempt(s,d.step===1?'read':'listen',outcome,listeningTurn()))
  }

  function hear(i, feedback, action) {
    const token = ++epoch
    const target = d.step === 2 ? currentQuestion().state : null
    if (is(6)) setStationNoise(action === 'noise')
    playRecorded(s.lines[i].clip, action === 'slow', () => {
      if (token !== epoch || !active) return
      if (is(6)) setStationNoise(false)
      if (target && !target.done) {
        target.heard = true
        unlock(feedback)
      }
    })
  }
  function tap(i, feedback) {
    const length = s.pattern.length
    const next = feedback.beatCount() % length
    if (i !== next) return feedback.showBeats(next, 'Next, tap ' + s.pattern[next] + '.')
    const end = i === length - 1
    feedback.showBeats(i + 1, end ? 'Now say it again without the tiles.' : (i + 1) + ' of ' + length)
    if (is(3) && (i === 1 || i === 3)) hear(i === 1 ? 0 : 1, feedback)
    else if (!is(3) && end) hear(s.patternLine ?? s.speak.model, feedback)
  }
  function act(command, feedback) {
    if (!active) return
    const action = command.kind
    switch (action) {
      case 'prev': d.step--; break
      case 'next':
        if (hasRound()) d.attempt.round++
        else d.step++
        break
      case 'continue':
        return nextActivity(s).open()
      case 'hear':
      case 'slow':
      case 'noise': return hear(command.line, feedback, action)
      case 'tap': return tap(command.index, feedback)
      case 'text':
        if (d.step!==2 || currentQuestion().state.text) return
        currentQuestion().state.text = true
        return unlock(feedback,practiceHelp(s,'listen','transcript',listeningTurn()))
      case 'choose': return chooseOption(command.index)
      case 'print': {
        const i = command.index
        return feedback.showName(i, s.pattern[i] + ' · ' + s.pattern[i + 1])
      }
      case 'shuffle':
        return feedback.showVowels(shuffle(s.lines.map(l => l.ja)).join('　'))
      case 'badge':
        return feedback.showMatch(command.index === 2
          ? 'That’s Emi’s badge. Swap roles now.' : 'Listen for the two beats in the name and try again.')
      case 'swap': return feedback.swapRoles()
      case 'record': return recordClip()
      case 'model':
        if (!d.attempt.model) {
          d.attempt.model = true
          save(practiceHelp(s,'speak','example'))
        }
        return feedback.showModel()
      case 'independent':
      case 'supported':
      case 'later':
        if (!d.inProgress || d.step !== 3) return
        d.spoke = action
        d.done = true
        d.inProgress = false
        d.step = 0
        d.visits = (d.visits || 0) + 1
        addArrivalCards(index)
        nav()
        return render(undefined,practiceAttempt(s,'speak',action))
      default: return
    }
    render()
  }
  return { menu, open, stats, stop }
})()
