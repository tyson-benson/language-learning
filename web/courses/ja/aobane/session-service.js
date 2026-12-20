// @ts-check
/** @import {Delivery} from '../../../../platform/learning-events.ts' */
// The studio and headless tests use the same service without DOM, storage,
// player or course globals.
/** @import {PlaybackFrame, PlaybackSettings, ReviewSource, SessionProgressPorts} from '../../../../platform/aobane/session-progress.ts' */
/** @import {SequenceAction, SequenceEvidence, SequencePorts, SequenceProgress, SequenceRound, SequenceStep} from '../../../../platform/aobane/sequence.ts' */

/**
 * @param {readonly SequenceStep[]} steps
 * @param {SequenceProgress | undefined} saved
 * @param {SequencePorts} ports
 */
function createPracticeSequence(steps, saved, ports) {
  /** @type {SequenceProgress} */
  const progress = saved?.inProgress ? saved : {...saved,step:0,inProgress:true,attempt:{rounds:[]}}
  if (saved?.inProgress) ports.resume(progress,steps)
  let playback = 0

  /** @param {SequenceStep} step */
  const phase = step => step.options ? (step.clips ? 1 : 0) : (step.clips ? 2 : 3)
  /** @returns {SequenceRound} */
  const round = () => progress.attempt.rounds[progress.step] ??= {misses:[],turn:0}
  function current() {
    if (!progress.inProgress) return undefined
    const base = steps[progress.step]
    if (!base) throw Error('Missing sequence step')
    const r = round()
    const task = r.alternate ? {...base,...base.alternate} : base
    const turn = r.turn ? r.second : r
    if (!turn) throw Error('Missing second turn')
    const next = steps[progress.step+1]
    return {
      task,round:r,turn,stage:phase(task),newStage:!!next && phase(next)!==phase(task),
      ready:!!(turn.text || turn.heard),supported:!!(r.help || r.text || r.second?.text)
    }
  }

  /** @param {SequenceEvidence} [action] */
  function checkpoint(action) {
    if (progress.inProgress) round()
    ports.checkpoint(progress,steps,action)
  }
  function cancelPlayback() { playback++ }
  /**
   * @param {Parameters<SequencePorts['changed']>[0]} [focus]
   * @param {SequenceEvidence} [action]
   */
  function change(focus,action) {
    cancelPlayback()
    checkpoint(action)
    ports.changed(focus)
  }

  // Only the last clip of the current play request can unlock the answer.
  // Ignore callbacks from a stopped voice, a previous turn or a repeated end.
  /** @param {NonNullable<ReturnType<typeof current>>} state */
  function play({task,round,turn}) {
    const clips = task.options ? task.clips : task.clips?.slice(round.turn,round.turn+1)
    if (!clips?.length) return
    /** @param {number} i */
    function line(i) {
      const clip = clips?.[i]
      if (!clip) return
      const token = ++playback
      ports.play(clip,()=>{
        if (token!==playback) return
        cancelPlayback()
        if (clips?.[i+1]) return line(i+1)
        turn.heard = true
        ports.heard(!!task.options)
        checkpoint()
      })
    }
    line(0)
  }

  /** @param {number} stage */
  function attempts(stage) {
    return progress.attempt.rounds.filter((r,i)=>r && steps[i] && phase(steps[i])===stage)
  }
  /** @param {number} stage */
  function selfRating(stage) {
    const results = attempts(stage).map(r=>r?.rating)
    return results.includes('later') ? 'later' : results.includes('supported') ? 'supported' : 'independent'
  }
  /** @param {SequenceEvidence} [action] */
  function next(action) {
    if (progress.step+1<steps.length) progress.step++
    else {
      progress.spoke = selfRating(2)
      progress.recall = selfRating(3)
      progress.done = true
      progress.inProgress = false
      progress.step = 0
      progress.visits = (progress.visits || 0)+1
      ports.addReviews()
    }
    change(undefined,action)
  }

  /** @param {SequenceAction} action */
  function act(action) {
    const state = current()
    if (!state) return
    const {task:q,round:r,turn,stage,ready,supported} = state
    // Capture the selected activity and turn before the answer advances the route.
    const origin = {activityId:q.id, ...(q.prompts ? {turnId:r.turn ? 'T002' : 'T001'} : {})}
    /**
     * @param {Extract<SequenceEvidence,{type:'attempt'}>['outcome']} outcome
     * @returns {SequenceEvidence}
     */
    const attempt = outcome => ({
      type:'attempt', ...origin, outcome,
      skillId:q.options ? q.clips ? 'listen' : 'read' : q.clips ? 'speak' : 'recall'
    })
    switch (action.kind) {
      case 'prev':
        if (r.turn) { r.turn = 0; r.checked = false }
        else if (progress.step) progress.step--
        else return
        return change()
      case 'play': return play(state)
      case 'example':
        if (q.clips?.includes(action.clip) || q.models?.includes(action.clip) || q.model===action.clip) {
          cancelPlayback()
          ports.play(action.clip)
        }
        return
      case 'text':
        if (!q.clips || r.checked || r.correct || turn.text) return
        turn.text = true
        return change('play',{type:'help',...origin,source:'transcript'})
      case 'choose': {
        const n = action.choice
        if (!q.options?.[n] || r.correct || r.misses.includes(n) || (q.clips && !ready)) return
        if (n!==q.answer) {
          r.misses.push(n)
          return change('retry',attempt('miss'))
        }
        r.correct = true
        const answers = attempts(stage)
        progress[q.clips?'listen':'read'] = answers.some(a=>a?.text) ? 'Transcript used' :
          answers.some(a=>a?.misses.length) ? 'Retried' : 'First try'
        return change('next',attempt(supported || r.misses.length ? 'supported' : 'independent'))
      }
      case 'next':
        if (r.correct) next()
        return
      case 'hint':
        if (!q.models || r.checked || turn.hint) return
        turn.hint = true
        r.help = true
        return change('model',{type:'help',...origin,source:'hint'})
      case 'reply': {
        if (!q.prompts || r.turn || !ready) return
        r.turn = 1
        r.second ??= {}
        change()
        const reply = current()
        if (reply) play(reply)
        return
      }
      case 'check':
        if (!q.models || (q.clips && (!r.turn || !ready))) return
        r.checked = true
        return change()
      case 'swap':
        if (!q.alternate || !r.checked) return
        progress.attempt.rounds[progress.step] = {misses:[],turn:0,alternate:!r.alternate,help:r.help||r.text||r.second?.text}
        return change()
      case 'independent':
      case 'supported':
      case 'later':
        if (!r.checked) return
        r.rating = action.kind==='independent' && supported ? 'supported' : action.kind
        return next(attempt(r.rating === 'later' ? 'ungraded' : r.rating))
    }
  }
  checkpoint()
  return {progress,current,act,cancelPlayback}
}

// Session state is independent of the active screen. Adding cards is part
// of the caller's completion checkpoint, never an extra intermediate save.
/** @param {SessionProgressPorts} ports */
function createSessionProgress(ports) {
  /**
   * @param {number} index
   * @param {ReviewSource} source
   */
  function addReviews(index,source) {
    const {cards} = ports.read()
    const saved = new Set(Object.keys(cards).map(slot=>ports.cardText(slot)))
    source.cards.forEach((card,i)=>{
      const line = source.lines[card.line]
      if (!line) throw Error('Missing review line')
      if (saved.has(line.ja)) return
      cards['intro-'+index+'-'+i] = {stage:0,at:0}
      saved.add(line.ja)
    })
  }

  /**
   * @param {string} slot
   * @param {0|1|2} rating
   */
  function grade(slot,rating) {
    const snapshot = ports.read()
    const card = snapshot.cards[slot]
    if (!card) throw Error('Missing review card')
    Object.assign(card,ports.nextReview(card.stage,rating,ports.now()))
    snapshot.history++
    ports.save({type:'review',slot,grade:rating})
  }

  /**
   * @param {string} id
   * @param {PlaybackSettings} settings
   */
  function playback(id,settings) {
    /** @type {PlaybackFrame['track'] | undefined} */
    let previous
    let savedAt = 0
    // Each loaded chapter and take has a distinct timeline. Save pauses,
    // switches and exits immediately, and coalesce ordinary playback ticks.
    /**
     * @param {PlaybackFrame} frame
     * @param {boolean} [jumped] Explicit cue selections can be less than three seconds apart.
     */
    return function checkpoint({track,index,position,playing,finished},jumped=false) {
      if (!jumped && track===previous && playing && !finished && Math.abs(position-savedAt)<3) return
      previous = track
      savedAt = position
      /** @type {Delivery} */
      const delivery = track.versions ? track.mode : 'natural'
      const record = {index,position,finished,...settings,delivery}
      ports.markAudio(record,track)
      const snapshot = ports.read()
      if (id==='meet-ren') snapshot.meetRen = record
      else (snapshot.audioLessons ??= {})[id] = record
      ports.save()
    }
  }
  return {addReviews,grade,playback}
}
if (typeof module!=='undefined') module.exports = {createPracticeSequence,createSessionProgress}
