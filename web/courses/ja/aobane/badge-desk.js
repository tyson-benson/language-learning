// B01-09. A station encounter has its own practice bookmark, separate from the audio lesson.
// Keep step order and the visitor's two turns stable for learners returning mid-conversation.
const BadgeDesk = (() => {
  const id = 'B01-09'
  const audio = 'badge-mix-up'
  const labels = ['Read', 'Listen', 'Speak', 'Recall']
  const ratings = {independent:'On my own', supported:'With help', later:'Saved for later'}
  const steps = [
    {
      title:'Whose badge was left behind?',
      prompt:'Haru is lining up the first interview. His note and the badge beside the microphone disagree. Pick the badge that matches the guest on the note.',
      slip:['First guest','れん','By the mic','エミ'],
      badges:true, options:['ハル','レン','エミ'], answer:1,
      hints:['ハル belongs to the producer. Look for a name ending in ン.', '', 'That’s the badge already on the desk. Read the note again.'],
      feedback:'れん and レン both read Ren. Give ン its own beat. The badge by the microphone belongs to Emi.'
    },
    {
      title:'Return the spare badge',
      prompt:'The producer has written down who will collect each item. Whose name goes on the return envelope for the spare badge?',
      slip:['Recorder','はる','Spare badge','えみ'],
      badges:true, options:['れん','はる','えみ'], answer:2,
      hints:['Ren already has his badge. Check the second entry.', 'Haru is collecting the recorder. Which name is beside the badge?', ''],
      feedback:'えみ matches エミ. The first sound in both versions is the vowel e.'
    },
    {
      title:'Check before you record',
      prompt:'Haru needs to check the guest’s name with the man at the map. Which prompt should go on his cue card?',
      options:['レンさんですか。','レンです。','こちらはレンさんです。'], answer:0,
      hints:['','That would introduce Haru as Ren. Find the ending that asks a question.', 'That introduces Ren to someone else. Which line asks him directly?'],
      feedback:'The final か makes this a question. さん belongs with the other person’s name. Leave it off your own.',
      model:'intro-14', way:'confirm'
    },
    {
      title:'Label the opening tape',
      prompt:'The person holding the microphone introduces himself, then asks a question. Which badge belongs to the person speaking?',
      clips:['intro-16','intro-17'], badges:true, options:['エミ','レン','ハル'], answer:2,
      hints:['Listen for the two beats after the greeting.', 'Ren is the person he wants to find. Listen for the first name.', ''],
      feedback:'Haru gives his own name first. The question is about someone else.', way:'who'
    },
    {
      title:'Find the guest',
      prompt:'A second voice answers the producer. Whose badge should you put by the microphone for the interview?',
      clips:['intro-17','intro-8'], badges:true, options:['レン','エミ','ハル'], answer:0,
      hints:['','The second speaker points out another person. Listen after こちらは.', 'Haru is asking the question. Listen for the name in both lines.'],
      feedback:'Emi uses こちら to introduce the person beside her. Both voices name Ren.', way:'who'
    },
    {
      title:'Check a muffled take',
      prompt:'The loudspeaker cut across an introduction. What happens when the first speaker asks for help?',
      clips:['intro-12','intro-13'], options:['She hears a new question.','He gives his name again.','She introduces herself.'], answer:1,
      hints:['Does the second voice ask anything, or finish with です?', '', 'Who is speaking when you hear the name?'],
      feedback:'もう一度 asks for one more time. Ren replies with his name again. The initial はい acknowledges her request.', way:'repeat'
    },
    {
      title:'Keep it or record again?',
      prompt:'The last sound check has no introduction. Listen to both voices. What can Haru safely write in the guest column?',
      clips:['intro-14','intro-15'], options:['えみ','はる','れん'], badges:true, answer:2,
      hints:['The woman is checking someone else’s name.', 'The reply confirms the name in the question. Play the start again.', ''],
      feedback:'The first voice checks a name. The second confirms it with そうです. You can identify the guest without hearing him say his own name.', way:'confirm'
    },
    {
      title:'At the counter',
      role:'You’re Emi', clips:['intro-0','intro-11'], models:['intro-10','intro-7'],
      prompts:['Listen to Ren and greet him back. Wait for his next question before you give a name.', 'Answer the question using the name on your badge, エミ.'],
      feedback:'Did you return the greeting and then give Emi’s name without adding さん?', way:'name'
    },
    {
      title:'A second sound check',
      role:'You’re Ren', clips:['intro-14','intro-12'], models:['intro-15','intro-13'],
      prompts:['Emi checks your badge. Confirm that she has the right person.', 'Listen to what Emi needs now. Help her catch your name over the station noise.'],
      feedback:'Did you confirm her guess, then say your name clearly when she asked again? Give the last ン in レン a beat of its own.', way:'repeat',
      alternate:{
        clips:['intro-12','intro-14'], models:['intro-6','intro-15'],
        prompts:['A station announcement drowned out your first answer. Listen and help Emi catch your name.', 'Emi has a follow-up question. Confirm the name if it matches.'],
        feedback:'Did you repeat your name clearly, then listen for か before confirming it?', way:'confirm'
      }
    },
    {
      title:'Borrow the microphone',
      role:'You’re Haru', clips:['intro-9','intro-8'], models:['intro-17','intro-14'],
      prompts:['A visitor offers to help. Ask her politely which person is Ren.', 'She points someone out. Turn to him and check directly that he’s Ren.'],
      feedback:'Did you ask the group who Ren was, then switch to a shorter question when you faced him?', way:'who'
    },
    {
      title:'Back in your own shoes',
      role:'You’re at the desk', clips:['intro-16','intro-17'], models:['intro-0','intro-8'],
      prompts:['Haru switches on the recorder. Answer his greeting and give your own name.', 'Listen to his question. Ren is beside you. Point him out politely.'],
      feedback:'The first example uses Ren’s name. Did you use your own name there, then add さん when introducing Ren to Haru?', way:'greet'
    },
    {
      title:'A blank label',
      prompt:'Ask a visitor their name politely. Say the line from memory.',
      models:['intro-11'], feedback:'Did you let your voice rise after は to invite an answer?', way:'name'
    },
    {
      title:'A passing train',
      prompt:'You missed the visitor’s name. Ask to hear it again.',
      models:['intro-12'], feedback:'Did you soften the request and ask for one more time?', way:'repeat'
    },
    {
      title:'Three people at the map',
      prompt:'The group turns towards you. Ask which person is Ren.',
      models:['intro-17'], feedback:'Did you say Ren’s name with さん and use the polite word for “who”?', way:'who'
    },
    {
      title:'The red light comes on',
      prompt:'Ren steps forward. Introduce him to Haru as the interview begins.',
      models:['intro-8'], feedback:'Did you direct attention to Ren and keep さん after his name?', way:'who'
    }
  ]
  const phase = q => q.options ? (q.clips ? 1 : 0) : (q.clips ? 2 : 3)
  const ending = 'Haru starts the interview. Ren unfolds the bus map and points to two buses outside. Which one goes to Aobane?'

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
    }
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
      <div class="bd-stamp">${icon('mic')} Aobane Radio</div>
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
      <h2>Ready for the interview</h2>
      <dl class="ar-summary">${[['Reading',d.read],['Listening',d.listen],['Speaking',ratings[d.spoke]],['Recall',ratings[d.recall]]].map(([name,result])=>
        `<div><dt>${name}</dt><dd>${result}</dd></div>`).join('')}</dl>
      ${d.spoke==='later'||d.recall==='later' ? '<p class="gap">Return to this session when you can practise aloud.</p>' : ''}
      <p>${ending}</p>
      <div class="actions"><button class="link" onclick="go('review')">Review expressions</button>
        <button class="btn hot" onclick="start(0)">Try the bus scene</button></div>`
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
        ${Foundations.links(done ? ['signs','names'] : Foundations.arrivals[index])}
      </div>
      ${!done && (d.step||r.turn) ? btn('prev','Previous step','link stack') : ''}
    </section>`
    const root = main.querySelector('.badge-desk')
    lessonGuide = WordGuide.practice(root)
    root.addEventListener('click',act)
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
        const results = d.attempt.rounds.filter((_,i)=>phase(steps[i])===stage).map(r=>r.rating)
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
          const attempts=d.attempt.rounds.filter((_,i)=>phase(steps[i])===phase(q))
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
})()
