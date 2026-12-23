// The lesson and the practice attempt have independent bookmarks.
let lessonDeck = null
let lessonGuide = null
let currentAudioLesson = null
let lessonHint = null

// The dashboard and catalogue can announce intent without starting a lesson
// or writing progress. A delayed package must never navigate on its own.
async function warmLesson(id) {
  studioView.warmPlayer()
  if (!globalThis.LearningMedia?.enabled) return
  const lesson = audioLessons.get(id) ?? [...audioLessons.values()].find(a => a.sessionId === id)
  if (!lesson || lessonHint?.lesson === lesson) return
  lessonHint?.cache.clear()
  const hint = lessonHint = {lesson, cache:LearningMedia.create()}
  try {
    if (lesson.sessionId) await SessionPackages.load(lesson.sessionId)
    if (hint !== lessonHint) return
    const saved = savedLesson(lesson.id)
    const bookmark = saved?.finished ? {} : {...saved}
    const settings = dialogueSettings(saved)
    const chapters = lesson.chapters
    ProgressIds.resumeAudio(bookmark,chapters)
    const t = chapters[bookmark.index] ?? chapters[0]
    const mix = t.versions?.[CourseReader.delivery(t,settings)] ?? t
    hint.cache.warm([Learning.trackURL(course.root + lesson.path,mix)])
  } catch {
    // Normal loading owns error UI and can retry if the hint failed.
    if (lessonHint === hint) lessonHint = null
  }
}
function leaveLesson(retainClips=false) {
  lessonHint?.cache.clear()
  lessonHint = null
  if (!retainClips) lessonPlayer.clear()
  lessonGuide?.close()
  lessonGuide = null
  lessonDeck?.close()
  lessonDeck = null
  currentAudioLesson = null
}
function lessonClock(seconds) {
  const s = Math.round(seconds)
  return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0')
}
const dialogueLabels = {natural:'Natural', clear:'Clear', practice:'Sound it out'}
function dialogueSettings(saved) {
  return {
    scene: Object.hasOwn(dialogueLabels, saved?.scene) ? saved.scene : 'natural',
    examples: Object.hasOwn(dialogueLabels, saved?.examples) ? saved.examples : 'guided'
  }
}

// Select once per change. Transcript, slides, looping and audio use this same timeline.
function lessonMixes({scene, examples}, lesson=audioLessons.get(CourseReader.renLesson.id)) {
  return lesson.chapters.map(t => {
    const mode = CourseReader.delivery(t, {scene, examples})
    const mix = t.versions?.[mode]
    const cuts = new Map([[0,0]])
    let example = 0
    const cues = t.cues.map((cue, i) => {
      const at = mix?.at[i] ?? cue.at
      cuts.set(cue.at, at)
      if (cue.translation) return WordGuide.timed({...cue, at}, cue.translation, 'english')
      if (!cue.model) return {...cue, at}
      const take = mix?.takes?.[example] ?? mode
      example++
      const beats = take === 'practice' ? cue.beatMap ?? GuideData.lines.get(cue.model).beats : null
      const marks = beats?.map(([ms]) => (80 + ms) / 1000)
      return WordGuide.timed({...cue, at, take:t.versions?take:null, beats, marks}, cue.model, take)
    })
    const slides = t.slides.map(shot => ({...shot, at:cuts.get(shot.at)}))
    return {...t, ...mix, mode:t.versions ? mode : scene, cues, slides}
  })
}
function savedLesson(id) {
  return id==='meet-ren' ? db.meetRen : db.audioLessons?.[id]
}
function lessonDuration(lesson) {
  const {scene,examples}=dialogueSettings(savedLesson(lesson.id))
  return lessonLength(lesson.summary.map(t=>t.versions?.[t.versions.guided ? examples : scene] ?? t))
}
function lessonLength(tracks) {
  return lessonClock(tracks.reduce((n, track) => n + track.duration, 0))
}
function lessonLabel(id=CourseReader.renLesson.id) {
  const b = savedLesson(id)
  const action = b?.finished ? 'Replay' : b?.index || b?.position > 1 ? 'Resume' : 'Play'
  return action + (audioLessons.get(id).short ? ' dialogue' : ' lesson')
}
function stationLesson(i) {
  return [...audioLessons.values()].find(lesson => lesson.practice === arrivals[i]?.id)
}
function startStation(i) {
  const lesson = stationLesson(i)
  if (lesson && !db.arrivals?.[lesson.practice]?.inProgress) openLesson(true, lesson.id)
  else openArrival(i)
}

// Use the same media clock as the transcript, even when seeking or looping.
// Keep just the outgoing and current stills on stage, and load one shot ahead.
function lessonSlides(tracks, base, resolve, paint) {
  let selected, ahead, previous
  function clear() {
    previous = undefined
    paint()
  }
  function load(file) {
    const image = new Image()
    image.alt = ''
    image.src = resolve(base + file)
    return image
  }
  return ({index, position, track = tracks[index]}) => {
    const slides = track.slides || []
    const i = slides.findLastIndex(shot => shot.at <= position)
    const shot = slides[i]
    if (shot === selected) return
    selected = shot
    if (!shot) return clear()
    const image = ahead?.file === shot.file ? ahead.image : load(shot.file)
    function reveal() {
      // A different chapter may have been selected while the file was loading.
      if (selected !== shot) return
      if (!image.naturalWidth) return clear()
      if (previous?.src === image.src) {
        previous.alt = shot.alt
        return
      }
      image.alt = shot.alt
      if (previous) previous.alt = ''
      paint(...(previous ? [previous, image] : [image]))
      previous = image
    }
    if (image.complete) reveal()
    else image.onload = image.onerror = reveal
    const next = slides[i + 1] || tracks[index + 1]?.slides?.[0]
    ahead = next && {file: next.file, image: load(next.file)}
  }
}

// Preserve the requested lesson and reference if the player needs a retry.
function openLesson(autoplay = false, id=CourseReader.renLesson.id, onReady, checked=false) {
  const lesson = audioLessons.get(id)
  if (!lesson) return go('learn')
  if (!checked && studioView.checkDownload?.(id,()=>openLesson(autoplay,id,onReady,true))) return
  if (lesson.sessionId && !SessionPackages.has(lesson.sessionId))
    return loadSession(lesson.sessionId,()=>openLesson(autoplay,id,onReady),()=>openLesson(false,id,onReady))
  const prepared = lessonHint?.lesson === lesson ? lessonHint.cache : undefined
  if (prepared) lessonHint = null
  cleanup()
  currentAudioLesson = lesson
  page = 'learn'
  selected = tracks.findIndex(track=>track.id===lesson.track)
  db.current = db.tracks[selected]
  rememberSession(lesson.sessionId ?? courseMap.aliases['lesson:'+id])
  lessonLink(id)
  nav()
  const saved = savedLesson(id)
  const bookmark = saved?.finished ? {} : {...saved}
  const settings = dialogueSettings(saved)
  let mixes = lessonMixes(settings,lesson)
  const {short,chapters:originals} = lesson
  const multipleTakes = originals.some(t=>t.versions)
  const total = mixes.length
  const clock = lessonClock
  const options = Object.entries(dialogueLabels)
  const arrival = arrivals.findIndex(s=>s.id===lesson.practice)
  const pilot = scenes.findIndex(s=>s.ref===lesson.practice)
  const pending = arrival>=0 ? db.arrivals?.[lesson.practice]?.inProgress : db.sessions[pilot].step
  const practiceLabel = pending ? 'Resume practice' : 'Start practice'
  lesson.migrate?.(bookmark,mixes)
  ProgressIds.resumeAudio(bookmark,mixes)

  let state, deck, cueJump = false
  const art = course.root + (lesson.artPath ?? lesson.path)
  let lengths = mixes.map(t => clock(t.duration))
  function controls(s) {
    const t = s.track
    const guided = !!t.versions?.guided
    const hint = guided
      ? t.mode === 'guided' ? lesson.guidance : 'For teaching examples'
      : t.versions ? lesson.cast : 'For the next scene'
    const playLabel = s.playing ? 'Pause' : s.finished ? short?'Replay dialogue':'Replay final dialogue' : 'Play'
    return {
      index:s.index, title:short ? t.summary : t.title, lengths,
      duration:total + (short?' lines':' tracks')+' · ' + lessonLength(mixes),
      guided, mode:t.mode, hint, hasWords:t.cues.some(c=>c.model || c.mentions),
      playing:s.playing, playLabel, repeat:s.repeat, error:s.error
    }
  }
  const chapters = originals.map((t,i) => {
    const key = lesson.ways[i]
    const {style} = Ways.entries.get(key).options[0]
    return {
      number:String(i+1).padStart(2,'0'), title:t.title, summary:t.summary,
      ways:'ways:'+key, style, label:Ways.labels[style],
      topics:lesson.topics[i].map(id=>({id,title:Foundations.sheets.get(id).title}))
    }
  })
  const index = Number.isInteger(bookmark.index) && mixes[bookmark.index] ? bookmark.index : 0
  const parts = WordGuide.parts
  const api = {
    script:{
      parts, roles:Object.entries(WordGuide.roles), labels:dialogueLabels, clock,
      leadIn:lesson.leadIn, finish:lesson.finish,
      samples:(lesson.samples ?? []).map(id=>({
        id, title:GuideData.lines.get(id).title,
        japanese:parts.japanese(id), english:parts.english(id)
      }))
    },
    title:lesson.title, subtitle:lesson.subtitle, badge:lesson.badge, invitation:lesson.invitation,
    short:!!short, replay:lesson.replay!=null, multipleTakes, options, chapters, practiceLabel,
    slides:paint=>lessonSlides(originals,art,Learning.mediaURL,paint),
    jump, playLine, control, take, replayAs, seek, openShelf:Shelf.open
  }
  const initial = controls({index,track:mixes[index],playing:false,repeat:'off',error:''})
  studioView.showPlayer(main, {name:'player',api,state:initial}, startPlayer)

  function startPlayer(update) {
    const root = main.querySelector('.pod')
    const base = course.root + lesson.path
    const guide = lessonGuide = WordGuide.mount(root,{
      get playing(){return lessonDeck.playing}, active:true,
      pause:()=>lessonDeck.pause(), resume:()=>short && state.finished ? lessonDeck.load(0) : lessonDeck.play()
    })
    const checkpoint = sessionProgress.playback(id,settings)
    let lastState = {}
    function redraw(s) {
      state = s
      const t = s.track
      const changed = t !== lastState.track
      const lineChanged = changed || s.line !== lastState.line || s.finished !== lastState.finished
      const controlsChanged = changed || s.playing !== lastState.playing || s.finished !== lastState.finished ||
        s.error !== lastState.error || s.repeat !== lastState.repeat
      const boundary = lineChanged || s.word !== lastState.word || s.mark !== lastState.mark
      update(controlsChanged ? controls(s) : undefined, boundary ? {
        track:t, dialogue:short ? mixes : undefined, index:s.index, line:s.line,
        word:s.word, mark:s.mark, finished:s.finished
      } : undefined, s)
      guide.update(s,changed)
      checkpoint(s,cueJump)
      lastState = s
    }
    const played = studioView.observeLesson?.(lesson.sessionId ?? courseMap.aliases['lesson:'+id], save)
    deck = lessonDeck = Learning.playlist(mixes, base, redraw, bookmark, undefined, prepared, originals, played)
    // A learner can open a reference or audio settings during a cold load.
    // Leave focus and sound with that dialog until they return to the player.
    if (!Shelf.isOpen && !$('modal').open) {
      topPage()
      if (autoplay) deck.play()
      onReady?.()
    }
  }
  function seek(seconds) {
    deck.seek(seconds,state.playing)
  }
  function playAt(seconds) {
    // Playlist seeks synchronously report the requested position before playback.
    cueJump = true
    try { deck.seek(seconds) } finally { cueJump = false }
  }
  function playLine(index) {
    if (short) jump(index)
    else playAt(state.track.cues[index].at)
  }
  function jump(index) {
    deck.load(index)
  }
  function selectTake(key, value, jumpTo) {
    if (settings[key] !== value) {
      settings[key] = value
      mixes = lessonMixes(settings,lesson)
      lengths = mixes.map(t => clock(t.duration))
      deck.replaceTracks(mixes, jumpTo)
    } else if (jumpTo !== undefined) deck.load(jumpTo)
  }
  function take(value) {
    selectTake(state.track.versions?.guided ? 'examples' : 'scene',value)
  }
  function replayAs(value) {
    deck.changeRepeat('off')
    selectTake('scene',value,lesson.replay)
  }
  function control(action) {
    const t = state.track
    switch (action) {
      case 'back': go('learn'); break
      case 'prev': deck.load(state.index - 1); break
      case 'next': deck.load(state.index + 1); break
      case 'restart': deck.changeRepeat('off'); jump(0); break
      case 'toggle': state.playing ? deck.pause() : short && state.finished ? deck.load(0) : deck.play(); break
      case 'loop': deck.changeRepeat(state.repeat === 'chapter' ? 'off' : 'chapter'); break
      case 'repeat': playAt(t.cues[Math.max(0,state.line)].at); break
      case 'line': {
        if (state.repeat === 'line') deck.changeRepeat('off')
        else {
          const at = t.cues[Math.max(0,state.line)].at
          playAt(at)
          deck.changeRepeat('line')
        }
        break
      }
      case 'practice': arrival>=0 ? openArrival(arrival) : start(pilot); break
    }
  }
}
