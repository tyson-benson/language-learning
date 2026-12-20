// B01 · A voice at the station. Audio, recording and reviews use the course services.
function arrivalMenu() { arrivalUI.menu() }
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
function arrivalStats() { return arrivalUI.stats() }

const arrivalUI = (() => {
  const stages = ['Discover', 'Read', 'Listen', 'Speak']
  const speaking = { independent: 'On my own', supported: 'With help', later: 'Saved for later' }
  const number = i => String(i + 1).padStart(2, '0')
  const safe = s => String(s ?? '').replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;')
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
  function stats() {
    const records = arrivals.map(x => db.arrivals?.[x.id])
    const pending = records.findIndex(r => r?.inProgress)
    const fresh = records.findIndex(r => !r?.done)
    return {
      done: records.filter(r => r?.done).length,
      total: arrivals.length,
      next: Math.max(pending >= 0 ? pending : fresh, 0),
      inProgress: pending >= 0
    }
  }
  function stop() {
    epoch++
    if (active && is(6)) setStationNoise(false)
    active = false
  }
  function enter() {
    cleanup()
    page = 'learn'
    selected = 0
    db.current = db.tracks[0]
    lessonLink()
    db.arrivals ??= {}
    nav()
  }
  function menu() {
    enter()
    const p = stats()
    const action = p.inProgress ? 'Resume' : p.done === p.total ? 'Replay' : 'Start'
    const sessions = arrivals.map((item, i) => {
      const r = db.arrivals[item.id]
      return {
        id:item.id, number:number(i), title:item.title, goal:item.goal, time:studyTimes.sessions[item.id],
        done:!!r?.done, badge:r?.inProgress ? 'Resume' : r?.done ? 'Replay' : 'Start'
      }
    })
    function ready() { save(); topPage() }
    if (studioView?.enabled && renderPractice('arrival', {
      kind:'menu', done:p.done, next:p.next, action, sessions, leave:()=>go('learn'), start:startStation
    }, save, menu)) return
    main.innerHTML = `<section class="narrow arrival">
      <div class="ar-top"><button class="link" onclick="go('learn')">All lessons</button>
        <span>${p.done} of ${p.total} complete</span></div>
      <div class="ar-board">
        <div class="label">${icon('train')} Beginner · B01 · Episode 1</div>
        <h1>A voice at the station</h1>
        <p>Before you catch the bus to Aobane, meet the people at the station. Learn to greet them, read their badges and give your name.</p>
        <button class="btn white" onclick="startStation(${p.next})">${icon('play')} ${action} ${number(p.next)} · ${safe(arrivals[p.next].title)}</button>
      </div>
      <ol class="ar-route">${sessions.map((item, i) =>
        `<li><button class="${item.done ? 'ar-finished' : ''}" onclick="startStation(${i})">
          <span class="ar-stop">${item.done ? icon('check') : item.number}</span>
          <span class="ar-stopname"><strong>${safe(item.title)}</strong>
            <span>${safe(item.goal)} About ${item.time}</span></span>
          <span class="ar-open">${item.badge} ${icon('chev')}</span></button></li>`
      ).join('')}</ol>
    </section>`
    ready()
  }
  function open(i) {
    if (!arrivals[i]) return menu()
    enter()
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
  function panel(title, body) {
    return `<h2>${safe(title)}</h2>${body}`
  }
  function primary(text, action = 'next') {
    return `<div class="actions"><button class="btn hot" data-ar="${action}">${safe(text)}</button></div>`
  }
  function activity(pos) {
    if (pos === 0) return {
      kind:'discover', goal:s.goal, lines:s.lines.map(describe), pattern:s.pattern ?? [], coach:s.coach
    }
    if (pos === 1 || pos === 2) return quizData()
    if (pos === 3) return {
      kind:'speak', prompt:s.speak.prompt, check:s.speak.check, coach:is(8) ? s.coach : undefined,
      models:(is(8) ? [3, s.speak.model] : [s.speak.model]).map(i => describe(s.lines[i], i)),
      vowels:s.lines.map(l => l.ja).join('　')
    }
    return {
      kind:'complete', deferred:d.spoke === 'later',
      scores:[['Reading', d.read], ['Listening', d.listen], ['Speaking', speaking[d.spoke]]],
      next:index === arrivals.length - 1 ? 'Try the bus scene' : 'Next · ' + arrivals[index + 1].title
    }
  }
  function render(choice) {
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
    if (studioView?.enabled && renderPractice('arrival', {
      kind:'session', id:s.id, title:s.title, position:number(index) + ' / ' + number(arrivals.length - 1),
      audioLabel:is(1) ? lessonLabel() : undefined, stages, step:pos, activity:activity(pos),
      links:practiceReferences(topics, waysKey), menu, listen:()=>openLesson(true), review:()=>go('review'), act, choice
    }, ()=>{warm(); save()}, ()=>render(choice))) return
    const body = done ? finish() : pos === 0 ? learn() : pos === 3 ? speak() : quiz()
    main.innerHTML = `<section class="narrow arrival" data-session="${s.id}">
      <div class="ar-top"><button class="link" onclick="arrivalMenu()">${icon('train')} All sessions</button><span>B01 · ${number(index)} / ${number(arrivals.length - 1)}</span></div>
      <h1>${safe(s.title)}</h1>
      ${is(1) ? '<button class="link pod-return" onclick="openLesson(true)">'+icon('audio')+' '+lessonLabel()+'</button>' : ''}
      <ol class="ar-rail" aria-label="Session progress">${stages.map((label, i) =>
        `<li ${i === pos ? 'aria-current="step"' : i < pos ? 'class="ar-finished"' : ''}>${label}</li>`).join('')}</ol>
      <div class="box lesson" id="ar-panel">${body}
        ${waysKey ? Ways.button(waysKey) : ''}
        ${Foundations.links(topics)}
      </div>
      ${!done && pos > 0 ? '<button class="link stack" data-ar="prev">Previous step</button>' : ''}
    </section>`
    const root = main.querySelector('.arrival')
    root.addEventListener('click', event => {
      const button = event.target.closest('button[data-ar]')
      if (!button || button.disabled) return
      const {ar,line,tile,option,index,badge} = button.dataset
      act({kind:ar,line:Number(line),index:Number(tile ?? option ?? index ?? badge)}, classicFeedback)
    })
    warm()
    if (pos===0 || pos===2 || pos===3) lessonGuide = WordGuide.practice(root.querySelector('.ar-guide') || root)
    save()
    topPage()
  }

  function words(line, roman = false) {
    return `<div class="wg-pair" data-word-clip="${line.clip}">
      <div class="jp" lang="ja">${WordGuide.japanese(line.clip, false, true)}</div>
      ${line.reading && line.reading !== line.ja ? `<div class="ar-reading" lang="ja">${safe(line.reading)}</div>` : ''}
      ${roman && line.roman ? `<div class="ar-roman">${safe(line.roman)}</div>` : ''}
      <p class="wg-en">${WordGuide.english(line.clip)}</p></div>`
  }
  function lineCard(i) {
    const line = describe(s.lines[i], i)
    return `<div class="ar-example">
      <div class="ar-speaker">${safe(line.speaker)}</div>${words(line, true)}
      <div class="ar-controls">
        <button class="btn" data-ar="hear" data-line="${i}">${icon('audio')} Listen</button>
        <button class="btn outline" data-ar="slow" data-line="${i}">Slow</button>
      </div></div>`
  }
  function vowelBank() {
    return `<div class="ar-vowels">${s.lines.map((line, i) =>
      `<div class="wg-pair" data-word-clip="${line.clip}">
        ${WordGuide.japanese(line.clip, false, true)}
        <button data-ar="hear" data-line="${i}" aria-label="Play ${safe(line.ja)}">${safe(line.roman)}${icon('audio')}</button>
      </div>`).join('')}</div>`
  }
  function beats() {
    if (!s.pattern?.length || is(2)) return ''
    if (is(5)) return `<div class="ar-beats">
        <p class="small">Read each name, then check the printed badge.</p>
        <div class="ar-beatline">${[0,2].map(i => `<button data-ar="print" data-index="${i}" lang="ja">${safe(s.pattern[i])}</button>`).join('')}</div>
        </div>`
    return `<div class="ar-beats"><p class="small">${is(3) ? 'Give each name two taps. You’ll hear the speaker after the second beat.' : 'Tap each tile as you say it.'}</p>
      <div class="ar-beatline${is(3) ? ' ar-pairs' : ''}">${s.pattern.map((tile, i) => `<button data-ar="tap" data-tile="${i}" lang="ja" aria-pressed="false">${safe(tile)}</button>`).join('')}</div>
      <div role="status" class="small" id="ar-beat-count"></div>
    </div>`
  }
  function learn() {
    if (is(8)) return panel('Meet Haru', `
      <p>Haru has just arrived. Hear his greeting and answer with your own name before opening the script.</p>
      <div class="ar-controls">${playButton(0, 'Hear the greeting')}</div>
      <details><summary>Check the greeting ${icon('chev')}</summary>${lineCard(0)}${WordGuide.controls()}</details>
      ${primary('Try reading')}`)
    const examples = is(2) ? vowelBank() : s.lines.map((_, i) => lineCard(i)).join('')
    return panel(s.goal, `
      ${is(2) ? '<p>Use the speaker to hear Ren. Tap a vowel for a pronunciation tip.</p>' : ''}
      ${examples}
      ${WordGuide.controls()}
      ${beats()}
      <div class="note">${safe(s.coach)}</div>
      ${primary('Try reading')}`)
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
  function playButton(i, text, action = 'hear') {
    return `<button class="btn outline" data-ar="${action}" data-line="${i}">${icon('audio')} ${safe(text)}</button>`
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
  function quiz() {
    const q = quizData(), line = q.audio?.index
    const listenTools = q.audio ? `
      ${is(6) ? '<p>Try the clean clip first. Then listen again at the bus stop.</p>' : ''}
      <div class="ar-controls">
        <button class="btn" data-ar="hear" data-line="${line}">${icon('audio')} ${is(6) ? 'Clean' : 'Play'}</button>
        ${is(6) ? playButton(line, 'At the station', 'noise') : ''}
        <button class="btn outline" data-ar="slow" data-line="${line}">Slow</button>
        <button class="link" data-ar="text" ${q.revealed ? 'hidden' : ''}>Show transcript</button>
      </div>
      <div class="sample" id="ar-transcript" ${q.revealed ? '' : 'hidden'}>${words(q.audio, true)}${WordGuide.controls()}</div>
      <p role="status" class="small" id="ar-unlock">${q.locked ? 'Listen to the clip or read the transcript to unlock the answers.' : ''}</p>` : ''
    const options = q.options.map(({label, ja, wrong, right, disabled}, i) =>
      `<button class="choice ${wrong ? 'wrong' : right ? 'right' : ''}" data-ar="choose" data-option="${i}" ${q.locked || disabled ? 'disabled' : ''}>
        <span class="letter">${right ? icon('check') : wrong ? icon('close') : 'ABCDE'[i]}</span>
        <span ${ja ? 'class="jp" lang="ja"' : ''}>${safe(label)}</span></button>`
    ).join('')
    const feedback = q.next
      ? `<div class="feedback yes">${icon('check')} ${safe(q.feedback)}</div>${primary(q.next)}`
      : q.feedback ? `<div class="feedback">${safe(q.feedback)}</div>` : ''
    return `<div class="ar-guide"><div class="label">${q.label}</div>` +
      panel(q.prompt, `${listenTools}<div id="ar-answers">${options}</div><div aria-live="polite" id="ar-feedback">${feedback}</div>`)+'</div>'
  }
  function hasRound() {
    const a = d.attempt
    return d.step === 2 && a.order && a.round + 1 < a.order.length
  }
  function unlock(feedback) {
    const r = currentQuestion().state
    if (r.done) return
    feedback.unlock(!!r.text)
    save()
  }
  function chooseOption(i) {
    const q = currentQuestion(), r = q.state
    if (r.done || (d.step === 2 && !r.heard && !r.text)) return
    if (i !== q.answer) (r.misses ??= []).push(i)
    else {
      r.done = true
      const attempts = d.step === 1 ? d.attempt.read : d.attempt.listen
      const label = attempts.some(x => x.text) ? 'Transcript used'
        : attempts.some(x => x.misses?.length) ? 'Retried' : 'First try'
      if (!hasRound()) d[d.step === 1 ? 'read' : 'listen'] = label
    }
    if (studioView?.enabled) return render(i)
    save()
    if (d.step===2) lessonGuide.close()
    $('ar-panel').innerHTML = quiz() + Foundations.links(Foundations.arrivals[index])
    if (d.step===2) lessonGuide = WordGuide.practice($('ar-panel').querySelector('.ar-guide'))
    focusFeedback()
  }
  function focusFeedback() {
    const r = currentQuestion().state
    const choices = [...$('ar-answers').querySelectorAll('button:not(:disabled)')]
    // Advance to the next available answer. After a miss at the end of a long
    // list, stay near the feedback instead of jumping back to the first choice.
    const focus = r.done ? $('ar-feedback').querySelector('button')
      : choices.find(button => +button.dataset.option > r.misses.at(-1)) || choices.at(-1)
    focus?.focus({ preventScroll: true })
    $('ar-feedback').scrollIntoView({ block: 'nearest' })
    focus?.scrollIntoView({ block: 'nearest' })
  }

  function rolePlay() {
    if (is(1)) return playButton(1, 'Hear Ren’s question')
    if (is(2)) return `<div class="ar-prompt" id="ar-mix" lang="ja">${s.lines.map(l => l.ja).join('　')}</div><button class="link" data-ar="shuffle">Shuffle vowels</button>`
    if (is(4)) return playButton(0, 'Emi greets you')
    if (is(5)) return playButton(1, 'Hear his answer')
    if (is(6)) return playButton(0, 'At the station', 'noise') + playButton(2, 'Hear the repeat')
    if (is(7)) return `<div class="ar-desk">
      <b>1 · You work at the desk</b>
      <p>Ask for a name. Listen and hand over a badge.</p>
      ${playButton(1, 'Hear the visitor')}
      <div class="ar-beatline">${['レン','ハル','エミ'].map((text, i) => `<button lang="ja" data-ar="badge" data-badge="${i}">${text}</button>`).join('')}</div>
      <p role="status" id="ar-match"></p>
      <button class="btn" data-ar="swap">Swap roles</button>
      <div id="ar-swap" hidden>
        <b>2 · You are the visitor</b>
        <p>Listen and answer with your name.</p>
        ${playButton(0, 'Hear the question')}
      </div></div>`
    if (is(8)) return `${playButton(0, 'Greeting')}${playButton(1, 'Question')}
      <div class="ar-recall"><b>One last sound</b>
        <p>What vowel starts Emi’s name? Say it first.</p>${playButton(4, 'Check the sound')}</div>`
    return ''
  }
  function speak() {
    const turn = rolePlay()
    return `<div class="label">Speaking · Your turn</div>` + panel('Say it aloud', `
      <p>${safe(s.speak.prompt)}</p>
      ${turn ? `<div class="ar-controls">${turn}</div>` : ''}
      <div class="ar-controls">
        <button id="record" class="btn outline" data-ar="record">${icon('mic')} Record myself</button>
        <button class="link" data-ar="model">Show an example</button>
      </div>
      <div id="clip"></div>
      <p class="small">Recording is optional. Your clip stays in this tab until you leave the step.</p>
      <div id="ar-model" hidden>${is(8) ? lineCard(3) : ''}${lineCard(s.speak.model)}${WordGuide.controls()}${is(8) ? `<div class="note">${safe(s.coach)}</div>` : ''}</div>
      <div class="divider"></div>
      <h3>How did you do?</h3>
      <p class="gap">${safe(s.speak.check)}</p>
      <div class="tools">
        <button class="btn" data-ar="independent">On my own</button>
        <button class="btn outline" data-ar="supported">With help</button>
        <button class="link" data-ar="later">Practise later</button>
      </div>`)
  }
  function finish() {
    const {scores, deferred, next} = activity(stages.length)
    return `<div class="label">${icon('check')} Session complete</div>` + panel(s.title, `
      <dl class="ar-summary">${scores.map(([label, value]) => `<div><dt>${label}</dt><dd>${value}</dd></div>`).join('')}</dl>
      <p>${deferred ? 'Replay this session when you can speak aloud. ' : ''}Practise the expressions again in your review deck.</p>
      <div class="actions">
        <button class="link" onclick="go('review')">Review expressions</button>
        <button class="btn hot" data-ar="continue">${safe(next)}</button>
      </div>`)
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
  const classicFeedback = {
    unlock(transcript) {
      if (transcript) {
        main.querySelector('[data-ar="text"]').hidden = true
        $('ar-transcript').hidden = false
      }
      $('ar-unlock').textContent = ''
      $('ar-answers').querySelectorAll('button:not(.wrong)').forEach(b => { b.disabled = false })
    },
    beatCount: () => main.querySelectorAll('[data-ar="tap"][aria-pressed="true"]').length,
    showBeats(count, message) {
      main.querySelectorAll('[data-ar="tap"]').forEach((button, i) => button.setAttribute('aria-pressed', i < count))
      $('ar-beat-count').textContent = message
    },
    showName(index, name) {
      main.querySelector(`[data-ar="print"][data-index="${index}"]`).textContent = name
    },
    showVowels(vowels) { $('ar-mix').textContent = vowels },
    showMatch(message) { $('ar-match').textContent = message },
    swapRoles() {
      main.querySelector('[data-ar="swap"]').hidden = true
      $('ar-swap').hidden = false
      $('ar-swap').querySelector('button').focus()
    },
    showModel() {
      main.querySelector('[data-ar="model"]').hidden = true
      $('ar-model').hidden = false
      $('ar-model').scrollIntoView({ block: 'nearest' })
    }
  }
  function tap(i, feedback) {
    const length = s.pattern.length
    const next = feedback.beatCount() % length
    if (i !== next) return feedback.showBeats(next, 'Next, tap ' + s.pattern[next] + '.')
    const end = i === length - 1
    feedback.showBeats(i + 1, end ? 'Now say it again without the tiles.' : (i + 1) + ' of ' + length)
    if (is(3) && (i === 1 || i === 3)) hear(i === 1 ? 0 : 1, feedback)
    else if (!is(3) && end) hear(s.speak.model, feedback)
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
        return index + 1 < arrivals.length ? startStation(index + 1) : start(0)
      case 'hear':
      case 'slow':
      case 'noise': return hear(command.line, feedback, action)
      case 'tap': return tap(command.index, feedback)
      case 'text':
        currentQuestion().state.text = true
        return unlock(feedback)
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
        d.attempt.model = true
        save()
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
        save()
        nav()
        break
      default: return
    }
    render()
  }
  return { menu, open, stats, stop }
})()
