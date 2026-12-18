// The lesson and the practice attempt have independent bookmarks.
let lessonDeck = null
let lessonGuide = null
function leaveLesson() {
  lessonGuide?.close()
  lessonGuide = null
  lessonDeck?.close()
  lessonDeck = null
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
function lessonMixes({scene, examples}) {
  return meetRen.map(t => {
    if (!t.versions) return {...t, mode:scene}
    const mode = t.versions.guided ? examples : scene
    const mix = t.versions[mode]
    const cuts = new Map([[0,0]])
    let example = 0
    const cues = t.cues.map((cue, i) => {
      const at = mix?.at[i] ?? cue.at
      cuts.set(cue.at, at)
      if (cue.translation) return WordGuide.timed({...cue, at}, cue.translation, 'english')
      if (!cue.model) return {...cue, at}
      const take = mix?.takes?.[example] ?? mode
      example++
      const beats = take === 'practice' ? meetRenBeats[cue.model] : null
      const marks = beats?.map(([ms]) => (80 + ms) / 1000)
      return WordGuide.timed({...cue, at, take, beats, marks}, cue.model, take)
    })
    const slides = t.slides.map(shot => ({...shot, at:cuts.get(shot.at)}))
    return {...t, ...mix, mode, cues, slides}
  })
}
function lessonLength(tracks = lessonMixes(dialogueSettings(db.meetRen))) {
  return lessonClock(tracks.reduce((n, track) => n + track.duration, 0))
}
function lessonLabel() {
  const b = db.meetRen
  if (b?.finished) return 'Replay lesson'
  if (b?.index || b?.position > 1) return 'Resume lesson'
  return 'Play lesson'
}
function startStation(i) {
  if (!i && !db.arrivals?.['B01-01']?.inProgress) openLesson(true)
  else openArrival(i)
}

// Use the same media clock as the transcript, even when seeking or looping.
// Keep just the outgoing and current stills on stage, and load one shot ahead.
function lessonSlideshow(stage, tracks, base) {
  let selected, ahead
  function load(file) {
    const image = new Image()
    image.alt = ''
    image.src = base + file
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

function openLesson(autoplay = false) {
  cleanup()
  page = 'learn'
  selected = 0
  db.current = db.tracks[0]
  nav()
  const bookmark = db.meetRen?.finished ? {} : {...db.meetRen}
  const settings = dialogueSettings(db.meetRen)
  let mixes = lessonMixes(settings)
  const total = mixes.length
  const last = total - 1
  const clock = lessonClock
  const options = Object.entries(dialogueLabels)
  const takes = options.map(([key,label]) => `<button type="button" data-take="${key}">${label}</button>`).join('')
  const button = (action, label, glyph) =>
    `<button data-control="${action}" type="button" title="${label}" aria-label="${label}">${glyph}</button>`
  const shape = path => `<svg aria-hidden="true" viewBox="0 0 24 24" fill="currentColor">${path}</svg>`
  const previous = shape('<path d="M5 4h3v16H5zm14 0L8 12l11 8z"/>')
  const next = shape('<path d="M16 4h3v16h-3zM5 4l11 8-11 8z"/>')
  const pause = shape('<path d="M5 4h5v16H5zm9 0h5v16h-5z"/>')
  const again = shape('<path d="M6 5h11l-2-2m2 2-2 2m2-2a4 4 0 0 1 4 4v2M18 19H7l2 2m-2-2 2-2m-2 2a4 4 0 0 1-4-4v-2" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>')
  const practiceLabel = db.arrivals?.['B01-01']?.inProgress ? 'Resume practice' : 'Start practice'
  main.innerHTML = `<section class="pod">
    <div class="pod-heading">
      <button class="link" data-control="back">‹ All lessons</button>
      <h1>Meet Ren</h1><p>Japanese with Ellie &amp; Tom</p>
      <span>Beginner · B01 · Session 1</span>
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
          <div class="pod-time"><span id="pod-elapsed"></span><input id="pod-seek" type="range" aria-label="Chapter position" min="0" step=".01" value="0"><span id="pod-duration"></span></div>
          <div class="pod-controls">
            <button data-control="repeat" class="link">Replay line</button>
            ${button('prev','Previous chapter',previous)}
            ${button('toggle','Play',icon('play'))}
            ${button('next','Next chapter',next)}
            <button data-control="line" aria-pressed="false" class="link">Loop line</button>
          </div>
          <div class="pod-delivery">
            <div class="pod-caption"><strong id="pod-scope"></strong><span id="pod-hint"></span></div>
            <div class="pod-takes" role="group" aria-labelledby="pod-scope" aria-describedby="pod-hint">
              <button type="button" data-take="guided" hidden>Guided</button>${takes}
            </div>
          </div>
          <p id="pod-error" role="status" hidden></p>
          ${WordGuide.panels()}
        </div>
        <div id="pod-topics"></div>
      </div>
      <aside class="pod-rail">
        <div class="between"><h2>Chapters</h2><span id="pod-length"></span></div>
        <ol>${meetRen.map((t, i) => `<li><button data-chapter="${i}"><span class="pod-number">${String(i+1).padStart(2,'0')}</span><span><b>${t.title}</b><small>${t.summary}</small></span><time id="pod-length-${i}"></time></button></li>`).join('')}</ol>
        <div class="pod-replay"><strong>Replay dialogue</strong>
          <div>${options.map(([key,label]) => `<button type="button" data-replay="${key}" aria-label="Replay dialogue · ${label}">${icon('play')}${label}</button>`).join('')}</div>
        </div>
      </aside>
    </div>
    <div class="pod-next"><p id="pod-invite">Ready to introduce yourself?</p><button class="btn hot" data-control="practice">${practiceLabel} ${icon('chev')}</button></div>
    <details class="pod-transcript"><summary>Chapter transcript ${icon('chev')}</summary>
      <p id="wg-help">Choose a time to play a line. Hover over a word or tap it for its meaning.</p>
      <div id="pod-lines"></div>
    </details>
    <aside id="wg-card" aria-label="Word guide" hidden></aside>
  </section>`
  const root = main.querySelector('.pod')
  const control = name => root.querySelector('[data-control="' + name + '"]')
  const chapters = root.querySelectorAll('[data-chapter]')
  const slider = $('pod-seek')
  const base = course.root + 'lessons/meet-ren/'
  const showSlide = typeof Image === 'function' && lessonSlideshow(root.querySelector('.pod-art'), meetRen, base)
  const beats = $('pod-beats')
  const guide = lessonGuide = WordGuide.mount(root)
  let lastState = {}, state, savedAt = -1
  function showLengths() {
    $('pod-length').textContent = total + ' tracks · ' + lessonLength(mixes)
    mixes.forEach((t,i) => $('pod-length-' + i).textContent = clock(t.duration))
  }
  showLengths()
  function redraw(s) {
    state = s
    if (showSlide) showSlide(s)
    const t = s.track
    const changed = t !== lastState.track
    if (changed) {
      const guided = !!t.versions?.guided
      $('pod-scope').textContent = guided ? 'Japanese examples' : 'Japanese dialogue'
      $('pod-hint').textContent = guided
        ? t.mode === 'guided' ? 'Follow Ellie and Tom’s cues' : 'For chapters 4–6'
        : t.versions ? 'Emi and Ren only' : 'For the next scene'
      root.querySelectorAll('[data-take]').forEach(el => {
        el.hidden = el.dataset.take === 'guided' && !guided
        el.setAttribute('aria-pressed', el.dataset.take === t.mode)
      })
      $('pod-topics').innerHTML = Ways.button(Ways.podcastKeys[s.index]) + Foundations.links(Foundations.podcast[s.index])
      $('pod-index').textContent = 'Chapter ' + (s.index + 1) + ' of ' + total
      $('pod-title').textContent = t.title
      chapters.forEach((el,i) => i === s.index ? el.setAttribute('aria-current', 'step') : el.removeAttribute('aria-current'))
      slider.max = t.duration
      $('pod-duration').textContent = clock(t.duration)
      control('prev').disabled = s.index === 0
      control('next').disabled = s.index === last
      $('pod-lines').innerHTML = WordGuide.transcript(t,clock)
      $('wg-help').hidden = !t.versions
    }
    if (changed || s.line !== lastState.line || s.finished !== lastState.finished) {
      const cue = t.cues[s.line]
      $('pod-who').textContent = s.finished ? 'Lesson complete' : cue?.take
        ? cue.who + ' · ' + dialogueLabels[cue.take] : cue?.who || 'Listen'
      const pair = !s.finished && cue?.pair
      const original = cue?.translation ? t.cues[s.line-1] : cue
      const gloss = $('pod-gloss')
      if (pair) {
        $('pod-words').innerHTML = WordGuide.japanese(pair)
        gloss.innerHTML = WordGuide.english(pair)
      } else {
        $('pod-words').innerHTML = s.finished ? 'Now try greeting Ren yourself.' :
          cue ? WordGuide.host(cue.text) : (s.index === 1 ? 'By the station map…' : t.summary)
        gloss.textContent = ''
      }
      $('pod-words').lang = pair ? 'ja' : 'en'
      $('pod-reading').textContent = s.finished ? '' : original?.reading || ''
      beats.hidden = s.finished || !cue?.beats
      beats.innerHTML = beats.hidden ? '' : cue.beats.map(([,kana],i) =>
        kana ? `<span data-mark="${i}">${kana}</span>` : '').join('')
      root.querySelectorAll('[data-cue]').forEach((el,i) => i === s.line ? el.setAttribute('aria-current','true') : el.removeAttribute('aria-current'))
    }
    if (!beats.hidden && (changed || s.line !== lastState.line || s.mark !== lastState.mark)) {
      beats.querySelectorAll('[data-mark]').forEach(el => {
        el.classList.toggle('sounding', Number(el.dataset.mark) === s.mark)
      })
    }
    guide.update(s,changed)
    if (s.playing !== lastState.playing || s.finished !== lastState.finished) {
      const toggle = control('toggle')
      const label = s.playing ? 'Pause' : s.finished ? 'Replay final dialogue' : 'Play'
      toggle.title = label
      toggle.setAttribute('aria-label',label)
      toggle.innerHTML = s.playing ? pause : icon('play')
    }
    if (s.error !== lastState.error) {
      $('pod-error').hidden = !s.error
      $('pod-error').textContent = s.error
    }
    if (s.repeat !== lastState.repeat) {
      control('loop').setAttribute('aria-pressed',s.repeat === 'chapter')
      control('line').setAttribute('aria-pressed',s.repeat === 'line')
      control('line').textContent = s.repeat === 'line' ? 'Stop loop' : 'Loop line'
    }
    slider.value = s.position
    slider.style.setProperty('--played', 100 * s.position / t.duration + '%')
    slider.setAttribute('aria-valuetext',clock(s.position) + ' of ' + clock(t.duration))
    $('pod-elapsed').textContent = clock(s.position)
    if (changed || !s.playing || Math.abs(s.position - savedAt) >= 3) {
      savedAt = s.position
      db.meetRen = {index:s.index, position:s.position, finished:s.finished, ...settings}
      save()
    }
    lastState = s
  }
  // Older bookmarks were recorded against the original natural cuts.
  if (!bookmark.examples && meetRen[bookmark.index]?.versions?.guided && Number.isFinite(bookmark.position)) {
    const old = meetRen[bookmark.index]
    const line = old.cues.findLastIndex(c => c.at <= bookmark.position)
    if (line >= 0) bookmark.position += mixes[bookmark.index].cues[line].at - old.cues[line].at
  }
  // The former final instruction in chapter 7 has been retired.
  if (bookmark.index === 6 && !bookmark.scene && bookmark.position >= 38.582) {
    bookmark.index = last
    bookmark.position = 0
  }
  const deck = lessonDeck = Learning.playlist(mixes, base, redraw, bookmark)
  slider.addEventListener('input', () => deck.seek(Number(slider.value), state.playing))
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
      mixes = lessonMixes(settings)
      showLengths()
      deck.replaceTracks(mixes, jumpTo)
    } else if (jumpTo !== undefined) deck.load(jumpTo)
  }
  root.addEventListener('click', event => {
    const el = event.target.closest('button') || event.target.closest('.wg-row')?.querySelector('[data-cue]')
    if (!el || el.disabled) return
    if (guide.click(el,event)) return
    const {chapter, cue, control, take, replay} = el.dataset
    if (chapter !== undefined) return jump(Number(chapter))
    const t = state.track
    if (take) return selectTake(t.versions?.guided ? 'examples' : 'scene', take)
    if (replay) {
      deck.changeRepeat('off')
      selectTake('scene', replay, last)
      return showPlayer()
    }
    if (cue !== undefined) {
      deck.seek(t.cues[Number(cue)].at)
      return showPlayer()
    }
    switch (control) {
      case 'back': go('learn'); break
      case 'prev': deck.load(state.index - 1); break
      case 'next': deck.load(state.index + 1); break
      case 'toggle': state.playing ? deck.pause() : deck.play(); break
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
      case 'practice': openArrival(0); break
    }
  })
  topPage()
  if (autoplay) deck.play()
}
