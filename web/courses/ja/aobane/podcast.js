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
    <div class="ar-top"><button class="link" data-control="back">‹ All lessons</button><span>Beginner · B01 · Session 1</span></div>
    <div class="pod-layout">
      <div class="pod-main">
        <div class="pod-art">
          <span>Audio lesson &nbsp; / &nbsp; ${length}</span>
          <h1>Meet Ren</h1><p>Japanese with Ellie &amp; Tom</p>
        </div>
        <div class="pod-console">
          <div class="pod-title"><span id="pod-index"></span><h2 id="pod-title" aria-live="polite"></h2></div>
          <div class="pod-time"><span id="pod-elapsed"></span><input id="pod-seek" type="range" aria-label="Chapter position" min="0" step=".01" value="0"><span id="pod-duration"></span></div>
          <div class="pod-controls">
            <button data-control="speed" id="pod-speed" aria-label="Half speed" aria-pressed="false" title="Change playback speed">1×</button>
            ${button('prev','Previous chapter',previous)}
            ${button('toggle','Play',icon('play'))}
            ${button('next','Next chapter',next)}
            <button data-control="loop" id="pod-loop" aria-pressed="false" aria-label="Repeat chapter" title="Repeat chapter">${again}</button>
          </div>
          <p id="pod-error" role="status" hidden></p>
          <div class="pod-now"><span id="pod-who"></span><p id="pod-words"></p><span id="pod-reading"></span></div>
          <div class="pod-actions"><button data-control="repeat" class="link">Replay line</button><button data-control="line" aria-pressed="false" class="link">Loop line</button></div>
        </div>
      </div>
      <aside class="pod-rail">
        <div class="between"><h2>Chapters</h2><span>${total} tracks</span></div>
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
  let lastState = {}, state, savedAt = -1
  function redraw(s) {
    state = s
    const t = meetRen[s.index]
    const changed = s.index !== lastState.index
    if (changed) {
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
  const deck = lessonDeck = Learning.playlist(meetRen, course.root + 'lessons/meet-ren/', redraw, bookmark)
  slider.addEventListener('input', () => deck.seek(Number(slider.value), state.playing))
  function jump(index) {
    deck.load(index)
    const player = root.querySelector('.pod-console')
    if (player.getBoundingClientRect().top < 0) player.scrollIntoView({block:'start'})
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
    if (cue !== undefined) return deck.seek(t.cues[Number(cue)].at)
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
