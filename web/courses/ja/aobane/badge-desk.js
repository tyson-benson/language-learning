// Two-turn practice sequences reuse the same playback, marking and study-time logic.
function sequenceFor(session) {
  const id=session.id
  const audio=stationAudio.find(a=>a.sessionId===session.sessionId).id
  const {steps,stamp,finishTitle,finishTopics,ending}=CourseReader.sequence(session)
  const labels = ['Read', 'Listen', 'Speak', 'Recall']
  const radio = session.sessionId==='B01-E01-S009'
  const bus = session.episodeId==='B01-E05'
  const transitions = radio ? ['Check the tapes','Take a role'] :
    bus ? ['Listen at the bus stop','Speak to the driver'] : ['Try listening','Practise speaking']
  const ratings = {independent:'On my own', supported:'With help', later:'Saved for later'}
  let d, index, activity, active = false
  let reportAudio
  // Separate from the guided score, review deck and completion record. A learner
  // coming back to the first step after finishing can go straight to the check.
  const check = session.sessionId==='B01-E05-S001' && createBusCheck({
    play:(clip,ended)=>playRecorded(clip,false,ended),
    changed:()=>render(),
    guesthouse() {
      const next = CourseReader.sessions.get('B02-E01-S001')
      return next && activityAction(next)
    },
    practise(id) {
      const item = CourseReader.sessions.get(id)
      if (item.kind==='arrival') openArrival(item.index)
      else start(item.index)
    }
  },Math.random,busCheckDeck)
  function stop() {
    activity?.cancelPlayback()
    if (check) check.cancelPlayback()
    active = false
    reportAudio = undefined
  }
  function open() {
    enterPractice(session)
    rememberSession(session.sessionId)
    index = arrivals.findIndex(s=>s.id===id)
    activity = createPracticeSequence(steps,db.arrivals[id],{
      resume:ProgressIds.resumeSteps,
      checkpoint(entry,steps,event) {
        ProgressIds.markSteps(entry,steps)
        db.arrivals[id] = entry
        save(event && {sessionId:session.sessionId,...event})
      },
      addReviews() { addArrivalCards(index); nav() },
      play:(clip,ended)=>playRecorded(clip,false,ended),
      heard,changed:render
    })
    d = activity.progress
    render()
  }
  function heard(exchange) {
    const reply = activity.current()?.task.clips?.length===1
    reportAudio?.(!exchange ? 'Your turn.' : reply ? 'Reply complete.' : 'Exchange complete.')
  }
  const exampleData = clip => ({clip,speaker:cast[recordings[clip].speaker].name})

  // Pass only revealed transcripts and examples to the component.
  function screenFor(state) {
    if (!state) return {
      kind:'summary',title:finishTitle,ending,
      scores:[['Reading',d.read],['Listening',d.listen],['Speaking',ratings[d.spoke]],['Recall',ratings[d.recall]]],
      deferred:d.spoke==='later'||d.recall==='later',
      next:nextActivity(session,true).label
    }
    const {task:q,round:r,turn:p,stage,ready,newStage,supported} = state
    const info = {
      label:(q.role || labels[stage])+' · '+(d.step+1)+' of '+steps.length+(q.prompts?' · Turn '+(r.turn+1)+'/2':''),
      title:q.title,prompt:q.prompts ? q.prompts[r.turn] : q.prompt
    }
    if (q.clips) {
      const clips = q.options ? q.clips : [q.clips[r.turn]]
      info.audio = {
        label:p.heard ? 'Replay' : !q.options ? 'Hear your cue' : clips.length===1 ? 'Play reply' : 'Play exchange',
        status:ready ? '' : 'Listen or open the transcript to continue.',
        transcript:p.text || r.correct || r.checked ? clips.map(exampleData) : undefined
      }
    }
    if (q.options) {
      const options = q.options.map((text,i)=>{
        const wrong = r.misses.includes(i), right = r.correct && i===q.answer
        return {
          text,japanese:/[ぁ-ヿ一-鿿]/.test(text) && !/[a-z]/i.test(text),
          mark:right ? 'check' : wrong ? 'close' : null,
          disabled:!!(r.correct || wrong)
        }
      })
      const answer = r.correct ? {
        feedback:q.feedback,model:q.model ? exampleData(q.model) : undefined,
        next:newStage ? transitions[stage] : 'Continue'
      } : undefined
      return {
        ...info,kind:'question',stamp,stampIcon:bus ? 'bus' : 'mic',slip:q.slip,
        badges:!!q.badges,options,answer,locked:!!q.clips && !ready,
        hint:r.misses.length ? q.hints[r.misses.at(-1)] : undefined
      }
    }
    const examples = r.checked ? q.models : p.hint ? [q.models[r.turn]] : []
    return {
      ...info,kind:'speaking',checked:!!r.checked,hint:!!p.hint,alternate:!!q.alternate,
      supported,
      examples:examples.map(exampleData),feedback:q.feedback,
      first:!!q.clips && !r.turn,locked:!!q.clips && !ready
    }
  }

  function render(focus) {
    cleanup({retainClips:d.inProgress})
    active = true
    const state = activity.current()
    const done = !state
    const {round:r,task:q,stage=labels.length} = state ?? {}
    const route = check && check.screen()
    const screen = route || screenFor(state)
    const showTools = route ? !!route.transcript : !done && !!(screen.audio?.transcript ||
      (screen.kind==='question' ? screen.answer?.model : screen.examples.length))
    const way = done ? Ways.arrivalsKeys[index] : r.correct || r.checked ? q.way : ''
    const topics = done ? finishTopics : Foundations.arrivals[index]
    const previous = !done && !!(d.step || r.turn)
    renderPractice('badge',{
      id,title:arrivals[index].title,stage,labels,screen,previous,showTools,act,focus,
      beginCheck:check && !route && (done || (d.done && d.step===0)) ? check.begin : undefined,
      closeCheck:()=>check.close(),
      onAudioComplete:notify=>{ reportAudio=notify },
      links:practiceReferences(topics,way),menu:()=>arrivalMenu(session),review:()=>go('review'),
      continue:nextActivity(session,true).open
    },warm,()=>render(focus))

    function warm() {
      if (q) {
        const clips = q.options ? q.clips : q.clips?.slice(r.turn)
        lessonPlayer.warm([...(clips ?? []), ...(q.models ?? []), q.model])
      }
    }
  }
  function act(action) {
    if (!active) return
    if (action.kind==='audio') return openLesson(true,audio)
    if (action.kind==='record') return recordClip()
    activity.act(action)
  }
  return {open,stop}
}

// Keep the next draw fresh even when the learner leaves for targeted practice.
const busCheckDeck = {}

// Optional assessment after the ten guided tasks. Keep both first attempts
// separate and withhold all model questions until both trips are over.
function createBusCheck(ports, random = Math.random, deck = {}) {
  const pairs = [
    ['松原','まつばら','松島'], ['白浜','しらはま','白川'],
    ['山口','やまぐち','山川'], ['三島','みしま','三原'],
    ['高松','たかまつ','高田'], ['小川','おがわ','小野'],
    ['竹山','たけやま','竹田'], ['秋田','あきた','秋山']
  ]
  let routes, stage, position, secondDoor, playback = 0
  function cancelPlayback() { playback++ }
  function show(next) {
    cancelPlayback()
    stage = next
    ports.changed()
  }
  function begin() {
    // Draw without replacement. Even across the shuffle boundary the two
    // immediately preceding cards stay out of the new pair.
    if (!deck.cards?.length) {
      const recent = deck.recent || []
      const cards = pairs.filter(pair=>!recent.some(old=>old[0]===pair[0]))
      for (let i=cards.length-1;i>0;i--) {
        const k = Math.floor(random()*(i+1))
        ;[cards[i],cards[k]] = [cards[k],cards[i]]
      }
      deck.cards = cards.concat(recent)
    }
    const side = Math.floor(random()*2)
    const changedBay = Math.floor(random()*2)
    deck.recent = deck.cards.splice(0,2)
    routes = deck.recent.map((pair,i)=>({
      pair, side:i===side ? 0 : 1, moved:i===changedBay,
      listen:true, act:true, repeats:0
    }))
    position = 0
    secondDoor = false
    show('read')
  }
  function screen() {
    if (!stage) return
    const actions = []
    const view = {kind:'route',label:'Independent check · Journey '+(position+1)+' of 2',actions}
    function add(label, run, style='choice', japanese=false) {
      actions.push({label,run,style,japanese})
    }
    if (stage==='results') {
      const score = ok => ok ? 'First try' : 'Review'
      view.label = 'Independent check · Both journeys'
      view.title = 'How did you get there?'
      view.prompt = 'Share this checklist before leaving. It stays on this screen. You rated the questions yourself. Asking for a repeat counts as a success.'
      view.results = routes.map(r=>({
        name:r.pair[0]+'行き',
        feedback:(!r.read ? 'You chose '+r.pair[2]+'行き. Check the second character. ' : '')+
          (r.moved ? 'After いいえ。あちらです。 stay off and check at the other door before boarding.'
            : 'When you hear はい、そうです。 say ありがとうございます。 and board.'),
        scores:[
          ['Display',score(r.read)],
          ['Question',r.asked ? 'On my own' : 'Review'],
          ['Reply',!r.listen ? r.help ? 'Review · text' : 'Review' : r.help ? 'Transcript' : r.repeats ? 'With repeat' : 'First try'],
          ['Action',score(r.act)]
        ]
      }))
      if (routes.some(r=>!r.read))
        add('Practise signs · E02',()=>ports.practise('B01-E02-S001'),'link')
      if (routes.some(r=>!r.asked || !r.moved && (!r.act || !r.listen || r.help)))
        add('Practise asking and confirming · E03',()=>ports.practise('B01-E03-S001'),'link')
      if (routes.some(r=>r.moved && (!r.act || !r.listen || r.help)))
        add('Practise a correction · E04',()=>ports.practise('B01-E04-S001'),'link')
      add('Try fresh cards',begin,'btn')
      const next = ports.guesthouse?.()
      if (next) add(next.label,next.open,'btn')
      return view
    }
    const route = routes[position]
    const [name,kana,other] = route.pair
    view.card = [name,kana]
    const yes = !route.moved || secondDoor
    const clip = yes ? 'bus-yes' : 'bus-redirect'
    function hear() {
      const ticket = ++playback
      ports.play(clip,()=>{
        if (ticket!==playback) return
        if (stage==='listen') route.repeats++
        show('listen')
      })
    }
    switch (stage) {
      case 'read':
        view.title = 'Find your departure'
        view.prompt = 'At a new station, which display matches your card?'
        for (let i=0;i<2;i++) {
          const correct = i===route.side
          add((correct ? name : other)+'行き',()=>{route.read=correct; show('ask')},'choice',true)
        }
        break
      case 'ask':
      case 'listen':
        view.title = stage==='listen' ? 'What did the driver tell you?' : secondDoor ? 'At the other door' : 'At the kerb'
        view.prompt = stage==='listen' ? 'If you missed a word, ask for a repeat aloud and listen again.'
          : secondDoor ? 'Ask the next driver about your destination aloud.'
          : 'The buses have moved since you saw the board. Ask the nearest driver aloud if this is your bus.'
        if (stage==='listen') {
          for (const reply of [true,false]) {
            add(reply ? 'My bus is here.' : 'My bus is over there.',()=>{
              route.listen &&= reply===yes
              show('act')
            })
          }
        }
        add(stage==='ask' ? 'I asked · Hear the reply' : 'Hear it again',hear,'btn')
        if (route.text) view.transcript = clip
        else add(stage==='ask' ? 'I asked · Read instead' : 'Show transcript',()=>{
          route.text = route.help = true
          show('listen')
        },'link')
        break
      case 'act':
        view.title = 'What will you do?'
        view.prompt = 'Say your next words aloud, then choose your action.'
        for (const board of [false,true]) {
          add(board ? 'Thank the driver and board.' : 'Stay off and check at the other door.',()=>{
            route.act &&= board===yes
            if (!yes && !board) {
              secondDoor = true
              route.text = false
              show('ask')
            } else if (!position) {
              position++
              secondDoor = false
              show('read')
            } else {
              position = 0
              show('rate')
            }
          })
        }
        break
      case 'rate':
        view.title = 'Compare your question'
        view.prompt = 'One polite version is '+name+'行きですか。 ('+kana+'ゆきですか。) Did you clearly ask about this destination in polite Japanese at each door you tried?'
        for (const asked of [true,false]) {
          add(asked ? 'Yes, on my own' : 'With help or still practising',()=>{
            route.asked = asked
            show(++position===routes.length ? 'results' : 'rate')
          })
        }
        break
    }
    return view
  }
  return {begin,screen,cancelPlayback,close:()=>show(undefined)}
}
if (typeof module!=='undefined') module.exports = {createBusCheck}
