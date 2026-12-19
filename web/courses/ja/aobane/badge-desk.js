// Two-turn practice sequences reuse the same playback, marking and study-time logic.
function sequenceFor(session) {
  const id=session.id
  const audio=stationAudio.find(a=>a.sessionId===session.sessionId).id
  const {steps,stamp,finishTitle,finishTopics,ending}=SessionPackages.get(session.sessionId).sequence
  const labels = ['Read', 'Listen', 'Speak', 'Recall']
  const ratings = {independent:'On my own', supported:'With help', later:'Saved for later'}
  const phase = q => q.options ? (q.clips ? 1 : 0) : (q.clips ? 2 : 3)

  // One successful pass. The second rehearsal, transcript help, repeated takes and
  // model playback are optional. Reading an audio transcript is never charged twice.
  function measure({read,play,act}) {
    steps.forEach((q,i)=>{
      const key = 'desk-'+(i+1)
      read(key+'-task', q.title, ...(q.prompts || [q.prompt]), ...(q.slip || []), ...(q.options || []))
      q.clips?.forEach((clip,n)=>play(key+'-line-'+n,clip))
      if (q.options) {
        if (q.clips) act(key+'-listen','listen')
        act(key+'-choice','mcq')
      } else {
        if (q.clips) act(key+'-turns','speak',q.prompts.length)
        else act(key+'-recall','recall')
        act(key+'-check','reflect')
      }
      read(key+'-feedback',q.feedback)
    })
    read('desk-end',ending)
  }

  let d, index, active = false, epoch = 0
  function stop() { epoch++; active = false }
  function open() {
    cleanup()
    page = 'learn'
    selected = 0
    db.current = db.tracks[0]
    lessonLink()
    nav()
    index = arrivals.findIndex(s=>s.id===id)
    d = db.arrivals[id] ??= {}
    if (!d.inProgress) {
      d.attempt = {rounds:[]}
      d.step = 0
      d.inProgress = true
    } else ProgressIds.resumeSteps(d,steps)
    render()
  }
  const round = () => d.attempt.rounds[d.step] ??= {misses:[],turn:0}
  function task(r) {
    const base = steps[d.step]
    return r.alternate ? {...base,...base.alternate} : base
  }
  function pass(r) { return r.turn ? r.second : r }
  const ready = p => p.text || p.heard
  const btn = (action,label,css='btn',extra='') =>
    `<button type="button" class="${css}" data-bd="${action}" ${extra}>${label}</button>`
  function example(clip) {
    return `<div class="ar-example"><div class="ar-speaker">${cast[recordings[clip].speaker].name}</div>
      ${WordGuide.pair(clip,{furigana:true})}
      ${btn('example',icon('audio')+' Listen','link',`data-clip="${clip}"`)}</div>`
  }
  function player(q,r) {
    const clips = q.options ? q.clips : [q.clips[r.turn]]
    const p = pass(r)
    const reveal = p.text || r.correct || r.checked
    return `<div class="ar-controls">
      ${btn('play',icon('audio')+(p.heard ? ' Replay' : q.options ? ' Play exchange' : ' Hear your cue'))}
      ${reveal ? '' : btn('text','Show transcript','link')}
      </div>
      <div id="bd-audio" class="small" role="status">${ready(p) ? '' : 'Listen or open the transcript to continue.'}</div>
      ${reveal ? clips.map(example).join('') : ''}`
  }
  function slip(q) {
    return `<div class="bd-file"><div class="bd-paper">
      <div class="bd-stamp">${icon('mic')} ${stamp}</div>
      <dl>${[0,2].map(n=>`<div><dt>${q.slip[n]}</dt><dd lang="ja">${q.slip[n+1]}</dd></div>`).join('')}</dl>
      </div></div>`
  }
  function decide(q,r) {
    const buttons = q.options.map((label,i)=>{
      const wrong = r.misses.includes(i), right = r.correct && i===q.answer
      const state = right ? 'right' : wrong ? 'wrong' : ''
      const mark = right ? icon('check') : wrong ? icon('close') : ''
      const disable = (q.clips && !ready(r)) || r.correct || wrong
      const option = /[ぁ-ヿ]/.test(label) ? `<span lang="ja">${label}</span>` : label
      const content = q.badges ? option+mark : `<span class="letter">${mark || 'ABC'[i]}</span><span>${option}</span>`
      return btn('choose',content,(q.badges ? 'bd-tag ' : 'choice ')+state,`data-choice="${i}" ${disable?'disabled':''}`)
    })
    const feedback = r.correct
      ? `<div class="feedback yes">${icon('check')} ${q.feedback}</div>
         ${q.model ? example(q.model) : ''}
         <div class="actions">${btn('next',phase(q)!==phase(steps[d.step+1]) ? phase(q)===0 ? 'Check the tapes' : 'Take a role' : 'Continue','btn hot')}</div>`
      : r.misses.length ? `<div class="feedback">${q.hints[r.misses.at(-1)]}</div>` : ''
    return `${q.slip ? slip(q) : ''}${q.clips ? player(q,r) : ''}
      <div class="${q.badges?'bd-badges':''}">${buttons.join('')}</div>
      <div id="bd-feedback" aria-live="polite">${feedback}</div>`
  }
  function speak(q,r) {
    const p = pass(r)
    const locked = q.clips && !ready(p)
    const first = q.clips && !r.turn
    const support = r.text || r.second?.text || r.help
    const action = first ? 'reply' : 'check'
    const answers = r.checked ? q.models : p.hint ? [q.models[r.turn]] : []
    return `${q.clips ? player(q,r) : ''}
      ${!r.checked ? `<div class="ar-controls">
        ${btn('record',icon('mic')+' Record myself','btn outline','id="record"')}
        ${p.hint ? '' : btn('hint','Help me answer','link')}
        </div><div id="clip"></div>
        <p class="small">Recording is optional. Play it back before opening help or moving on.</p>` : ''}
      ${answers.length ? `<h3 class="stack">${r.checked?'Compare your answer':'One possible answer'}</h3>${answers.map(example).join('')}` : ''}
      ${r.checked ? `
        <div class="note">${q.feedback}</div>
        <h3 class="stack">How did you do?</h3>
        ${support ? '<p class="small">You opened the transcript or a model before checking.</p>' : ''}
        <div class="tools">
          ${support ? '' : btn('independent','On my own')}
          ${btn('supported','With help',support?'btn':'btn outline')}
          ${btn('later','Practise later','link')}
        </div>
        ${q.alternate ? btn('swap','Try a different cue','link stack') : ''}
      ` : `<div class="actions">${btn(action,first?'Hear the next turn':'Check my answer','btn hot',locked?'disabled':'')}</div>`}`
  }
  function finish() {
    return `<div class="label">${icon('check')} Session complete</div>
      <h2>${finishTitle}</h2>
      <dl class="ar-summary">${[['Reading',d.read],['Listening',d.listen],['Speaking',ratings[d.spoke]],['Recall',ratings[d.recall]]].map(([name,result])=>
        `<div><dt>${name}</dt><dd>${result}</dd></div>`).join('')}</dl>
      ${d.spoke==='later'||d.recall==='later' ? '<p class="gap">Return to this session when you can practise aloud.</p>' : ''}
      <p>${ending}</p>
      <div class="actions"><button class="link" onclick="go('review')">Review expressions</button>
        ${index+1<arrivals.length ? '<button class="btn hot" onclick="startStation('+(index+1)+')">Next session</button>' : '<button class="btn hot" onclick="start(0)">Try the bus scene</button>'}</div>`
  }
  function render(focus) {
    cleanup()
    active = true
    const done = !d.inProgress
    const r = done ? null : round()
    const q = done ? null : task(r)
    const stage = done ? labels.length : phase(q)
    const showTools = !done && (r.checked || pass(r).text || pass(r).hint || (r.correct && (q.model || q.clips)))
    const way = done ? Ways.arrivalsKeys[index] : r.correct || r.checked ? q.way : ''
    main.innerHTML = `<section class="narrow arrival badge-desk" data-session="${id}">
      <div class="ar-top"><button class="link" onclick="arrivalMenu()">${icon('train')} All sessions</button>
        ${btn('audio',icon('audio')+' Audio lesson','link')}</div>
      <h1>${arrivals[index].title}</h1>
      <ol class="ar-rail" aria-label="Session progress">${labels.map((label,i)=>
        `<li ${i===stage?'aria-current="step"':i<stage?'class="ar-finished"':''}>${label}</li>`).join('')}</ol>
      <div class="box lesson">
        ${done ? finish() : `
          <div class="label">${q.role || labels[stage]} · ${d.step+1} of ${steps.length}${q.prompts?' · Turn '+(r.turn+1)+'/2':''}</div>
          <h2>${q.title}</h2>
          <p>${q.prompts ? q.prompts[r.turn] : q.prompt}</p>
          ${q.options ? decide(q,r) : speak(q,r)}
        `}
        <div ${showTools?'':'hidden'}>${WordGuide.controls()}</div>
        ${way ? Ways.button(way) : ''}
        ${Foundations.links(done ? finishTopics : Foundations.arrivals[index])}
      </div>
      ${!done && (d.step||r.turn) ? btn('prev','Previous step','link stack') : ''}
    </section>`
    const root = main.querySelector('.badge-desk')
    lessonGuide = WordGuide.practice(root)
    root.addEventListener('click',act)
    ProgressIds.markSteps(d,steps)
    save()
    if (focus) {
      root.querySelector(focus)?.focus({preventScroll:true})
      root.querySelector(focus)?.scrollIntoView({block:'nearest'})
    } else topPage()
  }
  function play(q,r) {
    const token = ++epoch
    const p = pass(r)
    const list = q.options ? q.clips : [q.clips[r.turn]]
    const playLine = i=>playRecorded(list[i],false,()=>{
      if (!active || token!==epoch) return
      if (i+1<list.length) return playLine(i+1)
      p.heard = true
      $('bd-audio').textContent = q.options ? 'Exchange complete.' : 'Your turn.'
      if (!r.correct) main.querySelectorAll('.badge-desk [data-bd="choose"]:not(.wrong), .badge-desk [data-bd="reply"], .badge-desk [data-bd="check"]').forEach(b=>{b.disabled=false})
      save()
    })
    playLine(0)
  }
  function next() {
    if (d.step+1<steps.length) d.step++
    else {
      const selfRating = stage=>{
        const results = d.attempt.rounds.filter((r,i)=>r && phase(steps[i])===stage).map(r=>r.rating)
        return results.includes('later') ? 'later' : results.includes('supported') ? 'supported' : 'independent'
      }
      d.spoke = selfRating(2)
      d.recall = selfRating(3)
      d.done = true
      d.inProgress = false
      d.step = 0
      d.visits = (d.visits || 0)+1
      addArrivalCards(index)
      nav()
    }
    render()
  }
  function act(e) {
    const b = e.target.closest('button[data-bd]')
    if (!active || !b || b.disabled) return
    const {bd,choice,clip} = b.dataset
    if (bd==='audio') return openLesson(true,audio)
    if (!d.inProgress) return
    const r = round(), q = task(r), p = pass(r)
    switch (bd) {
      case 'prev':
        if (r.turn) { r.turn=0; r.checked=false }
        else if (d.step) d.step--
        return render()
      case 'play':
        if (q.clips) play(q,r)
        return
      case 'example':
        if (q.clips?.includes(clip) || q.models?.includes(clip) || q.model===clip) playRecorded(clip)
        return
      case 'text':
        if (!q.clips || r.checked || r.correct) return
        p.text=true
        return render('[data-bd="play"]')
      case 'choose': {
        const n=Number(choice)
        if (!q.options?.[n] || r.correct || r.misses.includes(n) || (q.clips && !ready(r))) return
        if (n!==q.answer) {
          r.misses.push(n)
          render('[data-bd="choose"]:not(:disabled)')
        } else {
          r.correct=true
          const attempts=d.attempt.rounds.filter((r,i)=>r && phase(steps[i])===phase(q))
          d[q.clips?'listen':'read']=attempts.some(a=>a.text) ? 'Transcript used' : attempts.some(a=>a.misses.length) ? 'Retried' : 'First try'
          render('[data-bd="next"]')
        }
        return $('bd-feedback').scrollIntoView({block:'nearest'})
      }
      case 'next':
        if (r.correct) next()
        return
      case 'record': return recordClip()
      case 'hint':
        if (!q.models || r.checked) return
        p.hint=true
        r.help=true
        return render('[data-clip="'+q.models[r.turn]+'"]')
      case 'reply':
        if (!q.prompts || r.turn || !ready(p)) return
        r.turn=1
        r.second ??= {}
        render()
        return play(q,r)
      case 'check':
        if (!q.models || (q.clips && (!r.turn || !ready(p)))) return
        r.checked=true
        return render()
      case 'swap':
        if (!q.alternate || !r.checked) return
        d.attempt.rounds[d.step]={misses:[],turn:0,alternate:!r.alternate,help:r.help||r.text||r.second?.text}
        return render()
      case 'independent':
      case 'supported':
      case 'later':
        if (!r.checked) return
        r.rating=bd==='independent' && (r.help||r.text||r.second?.text) ? 'supported' : bd
        return next()
    }
  }
  return {open,stop,measure,steps}
}
