// The lesson and the practice attempt have independent bookmarks.
let lessonDeck = null
function leaveLesson() {
  lessonDeck?.close()
  lessonDeck = null
}
function lessonClock(seconds) {
  const s = Math.round(seconds)
  return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0')
}
function lessonLength() {
  return lessonClock(meetRen.reduce((n, track) => n + track.duration, 0))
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
  return ({index, position}) => {
    const slides = tracks[index].slides || []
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
  const total = meetRen.length
  const last = total - 1
  const clock = lessonClock
  const length = lessonLength()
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
        <div class="pod-now"><span id="pod-who"></span><p id="pod-words"></p><span id="pod-reading"></span></div>
        <div class="pod-console">
          <div class="pod-title">
            <div><span id="pod-index"></span><h2 id="pod-title" aria-live="polite"></h2></div>
            <div class="pod-actions"><button data-control="repeat" class="link">Replay line</button><button data-control="line" aria-pressed="false" class="link">Loop line</button></div>
          </div>
          <div class="pod-time"><span id="pod-elapsed"></span><input id="pod-seek" type="range" aria-label="Chapter position" min="0" step=".01" value="0"><span id="pod-duration"></span></div>
          <div class="pod-controls">
            <button data-control="speed" id="pod-speed" aria-label="Half speed" aria-pressed="false" title="Change playback speed">1×</button>
            ${button('prev','Previous chapter',previous)}
            ${button('toggle','Play',icon('play'))}
            ${button('next','Next chapter',next)}
            <button data-control="loop" id="pod-loop" aria-pressed="false" aria-label="Repeat chapter" title="Repeat chapter">${again}</button>
          </div>
          <p id="pod-error" role="status" hidden></p>
        </div>
        <div id="pod-topics"></div>
      </div>
      <aside class="pod-rail">
        <div class="between"><h2>Chapters</h2><span>${total} tracks · ${length}</span></div>
        <ol>${meetRen.map((t, i) => `<li><button data-chapter="${i}"><span class="pod-number">${String(i+1).padStart(2,'0')}</span><span><b>${t.title}</b><small>${t.summary}</small></span><time>${clock(t.duration)}</time></button></li>`).join('')}</ol>
        <div class="pod-replay"><strong>Replay dialogue</strong><button data-control="full">1×</button><button data-control="half">0.5×</button></div>
      </aside>
    </div>
    <div class="pod-next"><p id="pod-invite">Ready to introduce yourself?</p><button class="btn hot" data-control="practice">${practiceLabel} ${icon('chev')}</button></div>
    <details class="pod-transcript"><summary>Chapter transcript ${icon('chev')}</summary><div id="pod-lines"></div></details>
  </section>`
  const root = main.querySelector('.pod')
  const control = name => root.querySelector('[data-control="' + name + '"]')
  const chapters = root.querySelectorAll('[data-chapter]')
  const slider = $('pod-seek')
  const base = course.root + 'lessons/meet-ren/'
  const showSlide = typeof Image === 'function' && lessonSlideshow(root.querySelector('.pod-art'), meetRen, base)
  let lastState = {}, state, savedAt = -1
  function redraw(s) {
    state = s
    if (showSlide) showSlide(s)
    const t = meetRen[s.index]
    const changed = s.index !== lastState.index
    if (changed) {
      $('pod-topics').innerHTML = Ways.button(Ways.podcastKeys[s.index]) + Foundations.links(Foundations.podcast[s.index])
      $('pod-index').textContent = 'Chapter ' + (s.index + 1) + ' of ' + total
      $('pod-title').textContent = t.title
      chapters.forEach((el,i) => i === s.index ? el.setAttribute('aria-current', 'step') : el.removeAttribute('aria-current'))
      slider.max = t.duration
      $('pod-duration').textContent = clock(t.duration)
      control('prev').disabled = s.index === 0
      control('next').disabled = s.index === last
      $('pod-lines').innerHTML = t.cues.map((cue,i) =>
        `<button data-cue="${i}"><time>${clock(cue.at)}</time><span><b>${cue.who}</b><span${cue.reading?' lang="ja"':''}>${cue.text}</span>${cue.reading?'<small>'+cue.reading+'</small>':''}</span></button>`).join('')
    }
    if (changed || s.line !== lastState.line || s.finished !== lastState.finished) {
      const cue = t.cues[s.line]
      $('pod-who').textContent = s.finished ? 'Lesson complete' : cue?.who || 'Listen'
      $('pod-words').textContent = s.finished ? 'Now try greeting Ren yourself.' : cue?.text || (s.index === 1 ? 'By the station map…' : t.summary)
      $('pod-words').lang = !s.finished && cue?.reading ? 'ja' : 'en'
      $('pod-reading').textContent = s.finished ? '' : cue?.reading || ''
      root.querySelectorAll('[data-cue]').forEach((el,i) => i === s.line ? el.setAttribute('aria-current','true') : el.removeAttribute('aria-current'))
    }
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
    if (s.rate !== lastState.rate) {
      control('speed').textContent = s.rate + '×'
      control('speed').setAttribute('aria-pressed',s.rate === .5)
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
      db.meetRen = {index:s.index, position:s.position, finished:s.finished}
      save()
    }
    lastState = s
  }
  const bookmark = db.meetRen?.finished ? {} : (db.meetRen || {})
  const deck = lessonDeck = Learning.playlist(meetRen, base, redraw, bookmark)
  slider.addEventListener('input', () => deck.seek(Number(slider.value), state.playing))
  function showPlayer() {
    const player = root.querySelector('.pod-main')
    if (player.getBoundingClientRect().top < 0) player.scrollIntoView({block:'start'})
  }
  function jump(index) {
    deck.load(index)
    showPlayer()
  }
  function replay(speed) {
    deck.changeRepeat('off')
    deck.speed(speed)
    jump(last)
  }
  root.addEventListener('click', event => {
    const el = event.target.closest('button')
    if (!el || el.disabled) return
    const {chapter, cue, control} = el.dataset
    if (chapter !== undefined) return jump(Number(chapter))
    const t = meetRen[state.index]
    if (cue !== undefined) {
      deck.seek(t.cues[Number(cue)].at)
      return showPlayer()
    }
    switch (control) {
      case 'back': go('learn'); break
      case 'prev': deck.load(state.index - 1); break
      case 'next': deck.load(state.index + 1); break
      case 'toggle': state.playing ? deck.pause() : deck.play(); break
      case 'speed': deck.speed(state.rate === 1 ? .5 : 1); break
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
      case 'full': replay(1); break
      case 'half': replay(.5); break
      case 'practice': openArrival(0); break
    }
  })
  topPage()
  if (autoplay) deck.play()
}
