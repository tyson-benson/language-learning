// Two-turn practice sequences reuse the same playback, marking and study-time logic.
function sequenceFor(session) {
  const id=session.id
  const audio=stationAudio.find(a=>a.sessionId===session.sessionId).id
  const {steps,stamp,finishTitle,finishTopics,ending}=CourseReader.sequence(session)
  const labels = ['Read', 'Listen', 'Speak', 'Recall']
  const ratings = {independent:'On my own', supported:'With help', later:'Saved for later'}
  const phase = q => q.options ? (q.clips ? 1 : 0) : (q.clips ? 2 : 3)

  let d, index, active = false, epoch = 0
  let reportAudio
  function stop() { epoch++; active = false; reportAudio = undefined }
  function open() {
    cleanup()
    page = 'learn'
    selected = 0
    db.current = db.tracks[0]
    rememberSession(session.sessionId)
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
  const exampleData = clip => ({clip,speaker:cast[recordings[clip].speaker].name})

  // Both views use the same disclosure and grading rules. Only pass revealed
  // transcripts and examples to the view, never the hidden answer key.
  function screenFor(q,r,stage) {
    if (!q) return {
      kind:'summary',title:finishTitle,ending,
      scores:[['Reading',d.read],['Listening',d.listen],['Speaking',ratings[d.spoke]],['Recall',ratings[d.recall]]],
      deferred:d.spoke==='later'||d.recall==='later',
      next:index+1<arrivals.length ? 'Next session' : 'Try the bus scene'
    }
    const p = pass(r)
    const info = {
      label:(q.role || labels[stage])+' · '+(d.step+1)+' of '+steps.length+(q.prompts?' · Turn '+(r.turn+1)+'/2':''),
      title:q.title,prompt:q.prompts ? q.prompts[r.turn] : q.prompt
    }
    if (q.clips) {
      const clips = q.options ? q.clips : [q.clips[r.turn]]
      info.audio = {
        label:p.heard ? 'Replay' : q.options ? 'Play exchange' : 'Hear your cue',
        status:ready(p) ? '' : 'Listen or open the transcript to continue.',
        transcript:p.text || r.correct || r.checked ? clips.map(exampleData) : undefined
      }
    }
    if (q.options) {
      const options = q.options.map((text,i)=>{
        const wrong = r.misses.includes(i), right = r.correct && i===q.answer
        return {
          text,japanese:/[ぁ-ヿ]/.test(text),
          mark:right ? 'check' : wrong ? 'close' : null,
          disabled:!!(r.correct || wrong)
        }
      })
      const answer = r.correct ? {
        feedback:q.feedback,model:q.model ? exampleData(q.model) : undefined,
        next:stage!==phase(steps[d.step+1]) ? stage===0 ? 'Check the tapes' : 'Take a role' : 'Continue'
      } : undefined
      return {
        ...info,kind:'question',stamp,slip:q.slip,badges:!!q.badges,options,answer,locked:!!q.clips && !ready(r),
        hint:r.misses.length ? q.hints[r.misses.at(-1)] : undefined
      }
    }
    const examples = r.checked ? q.models : p.hint ? [q.models[r.turn]] : []
    return {
      ...info,kind:'speaking',checked:!!r.checked,hint:!!p.hint,alternate:!!q.alternate,
      supported:!!(r.text || r.second?.text || r.help),
      examples:examples.map(exampleData),feedback:q.feedback,
      first:!!q.clips && !r.turn,locked:!!q.clips && !ready(p)
    }
  }

  const btn = (action,label,css='btn',extra='') =>
    `<button type="button" class="${css}" data-bd="${action}" ${extra}>${label}</button>`
  function example({clip,speaker}) {
    return `<div class="ar-example"><div class="ar-speaker">${speaker}</div>
      ${WordGuide.pair(clip,{furigana:true})}
      ${btn('example',icon('audio')+' Listen','link',`data-clip="${clip}"`)}</div>`
  }
  function player({label,status,transcript}) {
    return `<div class="ar-controls">
      ${btn('play',icon('audio')+' '+label)}
      ${transcript ? '' : btn('text','Show transcript','link')}
      </div>
      <div id="bd-audio" class="small" role="status">${status}</div>
      ${transcript ? transcript.map(example).join('') : ''}`
  }
  function slip(q) {
    return `<div class="bd-file"><div class="bd-paper">
      <div class="bd-stamp">${icon('mic')} ${q.stamp}</div>
      <dl>${[0,2].map(n=>`<div><dt>${q.slip[n]}</dt><dd lang="ja">${q.slip[n+1]}</dd></div>`).join('')}</dl>
      </div></div>`
  }
  function decide(q) {
    const buttons = q.options.map(({text,japanese,mark:iconName,disabled},i)=>{
      const state = iconName==='check' ? 'right' : iconName==='close' ? 'wrong' : ''
      const mark = iconName ? icon(iconName) : ''
      const option = japanese ? `<span lang="ja">${text}</span>` : text
      const content = q.badges ? option+mark : `<span class="letter">${mark || 'ABC'[i]}</span><span>${option}</span>`
      return btn('choose',content,(q.badges ? 'bd-tag ' : 'choice ')+state,`data-choice="${i}" ${q.locked || disabled?'disabled':''}`)
    })
    const feedback = q.answer
      ? `<div class="feedback yes">${icon('check')} ${q.answer.feedback}</div>
         ${q.answer.model ? example(q.answer.model) : ''}
         <div class="actions">${btn('next',q.answer.next,'btn hot')}</div>`
      : q.hint ? `<div class="feedback">${q.hint}</div>` : ''
    return `${q.slip ? slip(q) : ''}${q.audio ? player(q.audio) : ''}
      <div class="${q.badges?'bd-badges':''}">${buttons.join('')}</div>
      <div id="bd-feedback" aria-live="polite">${feedback}</div>`
  }
  function speak(q) {
    const action = q.first ? 'reply' : 'check'
    return `${q.audio ? player(q.audio) : ''}
      ${!q.checked ? `<div class="ar-controls">
        ${btn('record',icon('mic')+' Record myself','btn outline','id="record"')}
        ${q.hint ? '' : btn('hint','Help me answer','link')}
        </div><div id="clip"></div>
        <p class="small">Recording is optional. Play it back before opening help or moving on.</p>` : ''}
      ${q.examples.length ? `<h3 class="stack">${q.checked?'Compare your answer':'One possible answer'}</h3>${q.examples.map(example).join('')}` : ''}
      ${q.checked ? `
        <div class="note">${q.feedback}</div>
        <h3 class="stack">How did you do?</h3>
        ${q.supported ? '<p class="small">You opened the transcript or a model before checking.</p>' : ''}
        <div class="tools">
          ${q.supported ? '' : btn('independent','On my own')}
          ${btn('supported','With help',q.supported?'btn':'btn outline')}
          ${btn('later','Practise later','link')}
        </div>
        ${q.alternate ? btn('swap','Try a different cue','link stack') : ''}
      ` : `<div class="actions">${btn(action,q.first?'Hear the next turn':'Check my answer','btn hot',q.locked?'disabled':'')}</div>`}`
  }
  function finish(summary) {
    return `<div class="label">${icon('check')} Session complete</div>
      <h2>${summary.title}</h2>
      <dl class="ar-summary">${summary.scores.map(([name,result])=>
        `<div><dt>${name}</dt><dd>${result}</dd></div>`).join('')}</dl>
      ${summary.deferred ? '<p class="gap">Return to this session when you can practise aloud.</p>' : ''}
      <p>${summary.ending}</p>
      <div class="actions"><button class="link" onclick="go('review')">Review expressions</button>
        <button class="btn hot" onclick="${index+1<arrivals.length ? 'startStation('+(index+1)+')' : 'start(0)'}">${summary.next}</button></div>`
  }
  function render(focus) {
    cleanup({retainClips:d.inProgress})
    active = true
    const done = !d.inProgress
    const r = done ? null : round()
    const q = done ? null : task(r)
    const stage = done ? labels.length : phase(q)
    const screen = screenFor(q,r,stage)
    const showTools = !done && !!(screen.audio?.transcript ||
      (screen.kind==='question' ? screen.answer?.model : screen.examples.length))
    const way = done ? Ways.arrivalsKeys[index] : r.correct || r.checked ? q.way : ''
    const topics = done ? finishTopics : Foundations.arrivals[index]
    const previous = !done && !!(d.step || r.turn)
    if (studioView?.enabled && renderPractice('badge',{
      id,title:arrivals[index].title,stage,labels,screen,previous,showTools,act,
      onAudioComplete:notify=>{ reportAudio=notify },
      links:practiceReferences(topics,way),menu:arrivalMenu,review:()=>go('review'),
      continue:()=>index+1<arrivals.length ? startStation(index+1) : start(0)
    },mounted,()=>render(focus))) return
    main.innerHTML = `<section class="narrow arrival badge-desk" data-session="${id}">
      <div class="ar-top"><button class="link" onclick="arrivalMenu()">${icon('train')} All sessions</button>
        ${btn('audio',icon('audio')+' Audio lesson','link')}</div>
      <h1>${arrivals[index].title}</h1>
      <ol class="ar-rail" aria-label="Session progress">${labels.map((label,i)=>
        `<li ${i===stage?'aria-current="step"':i<stage?'class="ar-finished"':''}>${label}</li>`).join('')}</ol>
      <div class="box lesson">
        ${done ? finish(screen) : `
          <div class="label">${screen.label}</div>
          <h2>${screen.title}</h2>
          <p>${screen.prompt}</p>
          ${screen.kind==='question' ? decide(screen) : speak(screen)}
        `}
        <div ${showTools?'':'hidden'}>${WordGuide.controls()}</div>
        ${way ? Ways.button(way) : ''}
        ${Foundations.links(topics)}
      </div>
      ${previous ? btn('prev','Previous step','link stack') : ''}
    </section>`
    mounted()
    main.querySelector('.badge-desk').addEventListener('click',act)

    function mounted() {
      const root = main.querySelector('.badge-desk')
      if (q) {
        const clips = q.options ? q.clips : q.clips?.slice(r.turn)
        lessonPlayer.warm([...(clips ?? []), ...(q.models ?? []), q.model])
      }
      lessonGuide = WordGuide.practice(root)
      ProgressIds.markSteps(d,steps)
      save()
      if (focus) {
        root.querySelector(focus)?.focus({preventScroll:true})
        root.querySelector(focus)?.scrollIntoView({block:'nearest'})
      } else topPage()
    }
  }
  function play(q,r) {
    const token = ++epoch
    const p = pass(r)
    const list = q.options ? q.clips : [q.clips[r.turn]]
    const playLine = i=>playRecorded(list[i],false,()=>{
      if (!active || token!==epoch) return
      if (i+1<list.length) return playLine(i+1)
      p.heard = true
      const message = q.options ? 'Exchange complete.' : 'Your turn.'
      if (reportAudio) reportAudio(message)
      else {
        $('bd-audio').textContent = message
        if (!r.correct) main.querySelectorAll('.badge-desk [data-bd="choose"]:not(.wrong), .badge-desk [data-bd="reply"], .badge-desk [data-bd="check"]').forEach(b=>{b.disabled=false})
      }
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
  return {open,stop,steps}
}
