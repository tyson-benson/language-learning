// The lesson and the practice attempt have independent bookmarks.
let lessonDeck = null
let lessonGuide = null
let currentAudioLesson = null
let lessonHint = null

// The dashboard and catalogue can announce intent without starting a lesson
// or writing progress. A delayed package must never navigate on its own.
async function warmLesson(id) {
  if (typeof studioView !== 'undefined') studioView?.warmPlayer()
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
function lessonMixes({scene, examples}, lesson=audioLessons.get('meet-ren')) {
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
function lessonLabel(id='meet-ren') {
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
function lessonSlideshow(stage, tracks, base, resolve = path=>path) {
  let selected, ahead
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
    if (!shot) return stage.replaceChildren()
    const image = ahead?.file === shot.file ? ahead.image : load(shot.file)
    function reveal() {
      // A different chapter may have been selected while the file was loading.
      if (selected !== shot) return
      if (!image.naturalWidth) return stage.replaceChildren()
      const previous = stage.lastElementChild
      if (previous?.src === image.src) {
        previous.alt = shot.alt
        return
      }
      image.alt = shot.alt
      if (previous) previous.alt = ''
      stage.replaceChildren(...(previous ? [previous, image] : [image]))
    }
    if (image.complete) reveal()
    else image.onload = image.onerror = reveal
    const next = slides[i + 1] || tracks[index + 1]?.slides?.[0]
    ahead = next && {file: next.file, image: load(next.file)}
  }
}

// Classic and Angular views share the same playlist, timing and actions.
// The player may also be opened directly, before Angular has loaded.
function openLesson(autoplay = false, id='meet-ren', onReady) {
  const lesson = audioLessons.get(id)
  if (!lesson) return go('learn')
  if (lesson.sessionId && !SessionPackages.has(lesson.sessionId))
    return loadSession(lesson.sessionId,()=>openLesson(autoplay,id,onReady))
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

  let state, deck, root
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
  function classic() {
    const update = classicPlayer(lesson,practiceLabel,options,multipleTakes)
    startPlayer(update,false)
  }
  if (!studioView?.enabled) return classic()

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
    jump, control, take, replayAs, seek, openShelf:Shelf.open
  }
  const initial = controls({index,track:mixes[index],playing:false,repeat:'off',error:''})
  studioView.showPlayer(main, {name:'player',api,state:initial}, () => {
    classic()
    signal('Dashboard unavailable. Your lesson is open in classic view.')
  }, update=>startPlayer(update,true))

  function startPlayer(update,angular) {
    root = main.querySelector('.pod')
    const slider = $('pod-seek')
    const base = course.root + lesson.path
    const showSlide = typeof Image === 'function' && lessonSlideshow(root.querySelector('.pod-art'), originals, course.root+(lesson.artPath ?? lesson.path), Learning.mediaURL)
    const beats = !angular && $('pod-beats')
    const guide = lessonGuide = WordGuide.mount(root,{
      get playing(){return lessonDeck.playing}, active:true,
      pause:()=>lessonDeck.pause(), resume:()=>short && state.finished ? lessonDeck.load(0) : lessonDeck.play()
    },short,angular)
    if (!angular && short) $('pod-lines').innerHTML = mixes.map((t,i)=>WordGuide.transcript(t,clock,i)).join('')
    let lastState = {}, savedAt = -1
    function classicScript(s,changed,lineChanged) {
      const t = s.track
      if (changed && !short) {
        const caption = t.cues.some(c=>c.beats) ? 'beats' : t.cues.some(c=>c.pair) ? 'translation' : 'speech'
        root.querySelector('.pod-now').setAttribute('data-caption',caption)
        $('pod-lines').innerHTML = WordGuide.transcript(t,clock)
      }
      if (lineChanged) {
        const cue = t.cues[s.line]
        $('pod-who').textContent = s.finished ? 'Lesson complete' : cue?.take && t.versions
          ? cue.who + ' · ' + dialogueLabels[cue.take] : cue?.who || 'Listen'
        const pair = !s.finished && cue?.pair
        const original = cue?.translation ? t.cues[s.line-1] : cue
        const gloss = $('pod-gloss')
        if (pair) {
          $('pod-words').innerHTML = WordGuide.japanese(pair)
          gloss.innerHTML = WordGuide.english(pair,original.context)
        } else {
          $('pod-words').innerHTML = s.finished ? lesson.finish :
            cue ? WordGuide.host(cue) : lesson.leadIn?.[s.index] ?? t.summary
          gloss.textContent = ''
        }
        $('pod-words').lang = pair ? 'ja' : 'en'
        $('pod-reading').textContent = s.finished ? '' : original?.reading || ''
        beats.hidden = s.finished || !cue?.beats
        beats.innerHTML = beats.hidden ? '' : cue.beats.map(([,kana],i) =>
          kana ? `<span data-mark="${i}">${kana}</span>` : '').join('')
        root.querySelectorAll(short?'[data-turn]':'[data-cue]').forEach((el,i) =>
          !s.finished && i === (short?s.index:s.line) ? el.setAttribute('aria-current','true') : el.removeAttribute('aria-current'))
      }
      if (!beats.hidden && (lineChanged || s.mark !== lastState.mark)) {
        beats.querySelectorAll('[data-mark]').forEach(el => {
          el.classList.toggle('sounding', Number(el.dataset.mark) === s.mark)
        })
      }
    }
    function redraw(s) {
      state = s
      if (showSlide) showSlide(s)
      const t = s.track
      const changed = t !== lastState.track
      const lineChanged = changed || s.line !== lastState.line || s.finished !== lastState.finished
      const controlsChanged = changed || s.playing !== lastState.playing || s.finished !== lastState.finished ||
        s.error !== lastState.error || s.repeat !== lastState.repeat
      if (changed) slider.max = t.duration
      if (angular) {
        const boundary = lineChanged || s.word !== lastState.word || s.mark !== lastState.mark
        if (controlsChanged || boundary) update(controlsChanged ? controls(s) : undefined, boundary ? {
          track:t, dialogue:short ? mixes : undefined, index:s.index, line:s.line,
          word:s.word, mark:s.mark, finished:s.finished
        } : undefined)
      } else {
        if (controlsChanged) update(controls(s))
        classicScript(s,changed,lineChanged)
      }
      guide.update(s,changed)
      slider.value = s.position
      slider.style.setProperty('--played', 100 * s.position / t.duration + '%')
      slider.setAttribute('aria-valuetext',clock(s.position) + ' of ' + clock(t.duration))
      $('pod-elapsed').textContent = clock(s.position)
      if (changed || !s.playing || Math.abs(s.position - savedAt) >= 3) {
        savedAt = s.position
        const record = {index:s.index, position:s.position, finished:s.finished, ...settings,
          delivery:t.versions ? t.mode : 'natural'}
        ProgressIds.markAudio(record,t)
        if (id==='meet-ren') db.meetRen = record
        else (db.audioLessons ??= {})[id] = record
        save()
      }
      lastState = s
    }
    deck = lessonDeck = Learning.playlist(mixes, base, redraw, bookmark, undefined, prepared, originals)
    if (!angular) slider.addEventListener('input', () => seek(Number(slider.value)))
    root.addEventListener('click', event => {
      const el = event.target.closest('button') || event.target.closest('.wg-row')?.querySelector('.wg-jump')
      if (!el || el.disabled || guide.click(el,event)) return
      const data = el.dataset
      if (data.turn !== undefined) return jump(Number(data.turn))
      if (data.cue !== undefined) {
        deck.seek(state.track.cues[Number(data.cue)].at)
        return showPlayer()
      }
      if (angular) return
      if (data.chapter !== undefined) return jump(Number(data.chapter))
      if (data.take) return take(data.take)
      if (data.replay) return replayAs(data.replay)
      if (data.control) control(data.control)
    })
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
  function showPlayer() {
    const player = root.querySelector('.pod-main')
    if (player.getBoundingClientRect().top < 0) player.scrollIntoView({block:'start'})
  }
  function jump(index) {
    deck.load(index)
    showPlayer()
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
    showPlayer()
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
      case 'repeat': deck.seek(t.cues[Math.max(0,state.line)].at); break
      case 'line': {
        if (state.repeat === 'line') deck.changeRepeat('off')
        else {
          const at = t.cues[Math.max(0,state.line)].at
          deck.seek(at)
          deck.changeRepeat('line')
        }
        break
      }
      case 'practice': arrival>=0 ? openArrival(arrival) : start(pilot); break
    }
  }
}

// Keep this renderer available for the raw course, classic links and recovery.
function classicPlayer(lesson,practiceLabel,options,multipleTakes) {
  const {short,chapters:originals} = lesson
  const takes = options.map(([key,label]) => `<button type="button" data-take="${key}">${label}</button>`).join('')
  const button = (action, label, glyph) =>
    `<button data-control="${action}" type="button" title="${label}" aria-label="${label}">${glyph}</button>`
  const shape = path => `<svg aria-hidden="true" viewBox="0 0 24 24" fill="currentColor">${path}</svg>`
  const previous = shape('<path d="M5 4h3v16H5zm14 0L8 12l11 8z"/>')
  const next = shape('<path d="M16 4h3v16h-3zM5 4l11 8-11 8z"/>')
  const pause = shape('<path d="M5 4h5v16H5zm9 0h5v16h-5z"/>')
  const again = shape('<path d="M6 5h11l-2-2m2 2-2 2m2-2a4 4 0 0 1 4 4v2M18 19H7l2 2m-2-2 2-2m-2 2a4 4 0 0 1-4-4v-2" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>')
  main.innerHTML = `<section class="pod wg-scope ${short?'pod-short':''}">
    <div class="pod-heading">
      <button class="link" data-control="back">‹ All lessons</button>
      <h1>${lesson.title}</h1><p>${lesson.subtitle}</p>
      <span>${lesson.badge}</span>
    </div>
    <div class="pod-layout">
      <div class="pod-main">
        <div class="pod-art"></div>
        <div class="pod-now wg-pair"><span id="pod-who"></span><p id="pod-words"></p><span id="pod-beats" lang="ja" aria-hidden="true" hidden></span><span id="pod-reading"></span><span id="pod-gloss" class="wg-en"></span></div>
        <div class="pod-console">
          <div class="pod-title">
            <div><span id="pod-index"></span><h2 id="pod-title" aria-live="polite"></h2></div>
            <button data-control="loop" id="pod-loop" aria-pressed="false" aria-label="Repeat chapter" title="Repeat chapter">${again}</button>
          </div>
          <div class="pod-time"><span id="pod-elapsed"></span><input id="pod-seek" type="range" aria-label="${short?'Line':'Chapter'} position" min="0" step=".01" value="0"><span id="pod-duration"></span></div>
          <div class="pod-controls">
            <button data-control="repeat" class="link">Replay line</button>
            ${button('prev','Previous chapter',previous)}
            ${button('toggle','Play',icon('play'))}
            ${button('next','Next chapter',next)}
            <button data-control="line" aria-pressed="false" class="link">Loop line</button>
          </div>
          <div class="pod-delivery" ${multipleTakes?'':'hidden'}>
            <div class="pod-caption"><strong id="pod-scope"></strong><span id="pod-hint"></span></div>
            <div class="pod-takes" role="group" aria-labelledby="pod-scope" aria-describedby="pod-hint">
              <button type="button" data-take="guided" hidden>Guided</button>${takes}
            </div>
          </div>
          <p id="pod-error" role="status" hidden></p>
          ${WordGuide.panels({extras:lesson.samples ?? []})}
        </div>
        <div id="pod-topics"></div>
      </div>
      <aside class="pod-rail">
        <div class="between"><h2>${short?'Dialogue':'Chapters'}</h2><span id="pod-length"></span></div>
        <ol>${originals.map((t, i) => `<li><button data-chapter="${i}"><span class="pod-number">${String(i+1).padStart(2,'0')}</span><span><b>${t.title}</b><small>${t.summary}</small></span><time id="pod-length-${i}"></time></button></li>`).join('')}</ol>
        ${short ? '<button type="button" data-control="restart" class="btn outline">'+icon('play')+' Replay dialogue</button>' : ''}
        <div class="pod-replay" ${lesson.replay==null?'hidden':''}><strong>Replay dialogue</strong>
          <div>${options.map(([key,label]) => `<button type="button" data-replay="${key}" aria-label="Replay dialogue · ${label}">${icon('play')}${label}</button>`).join('')}</div>
        </div>
      </aside>
    </div>
    <div class="pod-next"><p id="pod-invite">${lesson.invitation}</p><button class="btn hot" data-control="practice">${practiceLabel} ${icon('chev')}</button></div>
    <details class="pod-transcript" ${short?'open':''}><summary>${short?'Dialogue':'Chapter'} transcript ${icon('chev')}</summary>
      <p id="wg-help">Choose ${short?'a number':'a time'} to play a line. Hover over a word or tap it for its meaning.</p>
      <div id="pod-lines"></div>
    </details>
    <aside id="wg-card" aria-label="Word guide" hidden></aside>
  </section>`
  const root = main.querySelector('.pod')
  const control = name => root.querySelector('[data-control="' + name + '"]')
  const chapters = root.querySelectorAll('[data-chapter]')
  if (short) {
    for (const [attr,kind] of [['prev','Previous line'],['next','Next line'],['loop','Repeat line']]) {
      control(attr).title = kind
      control(attr).setAttribute('aria-label',kind)
    }
    control('loop').hidden = true
  }
  let previousState = {}
  return s => {
    if (s.lengths !== previousState.lengths) {
      $('pod-length').textContent = s.duration
      s.lengths.forEach((length,i) => $('pod-length-' + i).textContent = length)
    }
    if (s.index !== previousState.index || s.lengths !== previousState.lengths) {
      $('pod-scope').textContent = s.guided ? 'Japanese examples' : 'Japanese dialogue'
      $('pod-hint').textContent = s.hint
      root.querySelectorAll('[data-take]').forEach(el => {
        el.hidden = el.dataset.take === 'guided' && !s.guided
        el.setAttribute('aria-pressed', el.dataset.take === s.mode)
      })
      $('pod-topics').innerHTML = Ways.button(lesson.ways[s.index]) + Foundations.links(lesson.topics[s.index])
      $('pod-index').textContent = (short?'Line ':'Chapter ') + (s.index + 1) + ' of ' + originals.length
      $('pod-title').textContent = s.title
      chapters.forEach((el,i) => i === s.index ? el.setAttribute('aria-current', 'step') : el.removeAttribute('aria-current'))
      $('pod-duration').textContent = s.lengths[s.index]
      control('prev').disabled = s.index === 0
      control('next').disabled = s.index === originals.length - 1
      $('wg-help').hidden = !s.hasWords
    }
    if (s.playLabel !== previousState.playLabel) {
      const toggle = control('toggle')
      toggle.title = s.playLabel
      toggle.setAttribute('aria-label',s.playLabel)
      toggle.innerHTML = s.playing ? pause : icon('play')
    }
    if (s.error !== previousState.error) {
      $('pod-error').hidden = !s.error
      $('pod-error').textContent = s.error
    }
    if (s.repeat !== previousState.repeat) {
      control('loop').setAttribute('aria-pressed',s.repeat === 'chapter')
      control('line').setAttribute('aria-pressed',s.repeat === 'line')
      control('line').textContent = s.repeat === 'line' ? 'Stop loop' : 'Loop line'
    }
    previousState = s
  }
}
