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
  function stop() {
    activity?.cancelPlayback()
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
    const screen = screenFor(state)
    const showTools = !done && !!(screen.audio?.transcript ||
      (screen.kind==='question' ? screen.answer?.model : screen.examples.length))
    const way = done ? Ways.arrivalsKeys[index] : r.correct || r.checked ? q.way : ''
    const topics = done ? finishTopics : Foundations.arrivals[index]
    const previous = !done && !!(d.step || r.turn)
    renderPractice('badge',{
      id,title:arrivals[index].title,stage,labels,screen,previous,showTools,act,focus,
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
