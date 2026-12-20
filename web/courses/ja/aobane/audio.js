// A recording key identifies one performance. Text alone never chooses the speaker.
const lessonPlayer = Learning.player(id =>
  Object.hasOwn(recordings, id) ? Learning.mediaURL(course.root + 'audio/' + id + '.mp3') : null,
  () => {
    setStationNoise(false)
    if ($('playlines')) stopLines()
    audioWarning('Recording unavailable. Try again or use the transcript.')
  }
)
function stopAudio() {
  lessonGuide?.stopSound()
  lessonPlayer.stop()
  window.speechSynthesis?.cancel()
  interruptRecording()
}
function playRecorded(id, slow = false, onEnded) {
  interruptRecording()
  window.speechSynthesis?.cancel()
  const follow = !lessonDeck && !Shelf.isOpen && !$('modal').open ? lessonGuide?.follow(id) : null
  lessonPlayer.play(id, slow || db.slow, onEnded, follow)
}
function slotId(i, slot) {
  const slots = lessonAudio[scenes[i].ref]
  if (variant && slots['alt.' + slot]) return slots['alt.' + slot]
  return slots[slot]
}
function speakSlot(slot, slow, ended) {
  playRecorded(slotId(idx, slot), slow, ended)
}
function actor(slot) {
  return cast[recordings[slotId(idx,slot)].speaker].name
}
function playCard(card, done) {
  if (card.clip) playRecorded(card.clip, false, done)
  else say(card.voice, false, done)
}
function storyClip(n, i) {
  const c = chapters[n], line = c.lines[i]
  return Object.keys(recordings).find(k => {
    const rec=recordings[k]
    return rec.text === line[1] && cast[rec.speaker].name === line[0]
  })
}
function exampleClip(ref, index) {
  if (ref === 'B01' && index === 0) return arrivals[0].lines[0].clip
  const lesson = scenes.find(s => s.ref === ref && s.ep === index + 1)
  if (lesson && lesson.phrase === curriculum.find(m=>m.id===ref).episodes[index].example)
    return lessonAudio[ref].phrase
}
function playExample(ref, index) {
  const clip = exampleClip(ref, index)
  if (clip) playRecorded(clip)
  else say(curriculum.find(m=>m.id===ref).episodes[index].example)
}

// Optional station sound in session 6. Synthesize quiet, band-limited crowd noise
// locally. It can be switched off without altering the original voice recording.
let stationContext, stationSource
function setStationNoise(on) {
  if (stationSource) {
    stationSource.stop()
    stationSource.disconnect()
    stationSource = null
  }
  if (!on) return
  try {
    const ctx = stationContext ??= new (window.AudioContext || window.webkitAudioContext)()
    ctx.resume().catch(() => setStationNoise(false))
    const buffer = ctx.createBuffer(1, ctx.sampleRate * 3, ctx.sampleRate)
    const samples = buffer.getChannelData(0)
    for (let i = 0; i < samples.length; i++) {
      const t = i / samples.length
      samples[i] = (Math.random() * 2 - 1) * (.78 + .14 * Math.sin(t*6*Math.PI) + .08 * Math.cos(t*10*Math.PI))
    }
    const source = stationSource = ctx.createBufferSource()
    source.buffer = buffer
    source.loop = true
    const filter = ctx.createBiquadFilter()
    filter.type = 'lowpass'
    filter.frequency.value = 1600
    const amp = ctx.createGain()
    amp.gain.value = .16
    source.connect(filter).connect(amp).connect(ctx.destination)
    source.start()
  } catch { signal('The station sound is unavailable. The voice will play on its own.') }
}

// Both views share one microphone. A take owns its permission request, stream
// and callbacks. Only the current take can replace the last playable result.
const microphone = (() => {
  const unavailable = 'Microphone unavailable. Say your answer aloud, then compare it with the model.'
  let current, url = ''

  function update(message = '') {
    renderRecording({phase:current?.phase ?? 'idle', url, message})
  }
  function release(take) {
    clearTimeout(take.timer)
    take.stream?.getTracks().forEach(track => track.stop())
    take.stream = undefined
  }
  function discard() {
    const take = current
    current = undefined
    if (!take) return
    try {
      if (take.recorder?.state === 'recording') take.recorder.stop()
    } finally {
      release(take)
    }
  }
  function failed(take) {
    if (current !== take) return
    discard()
    update(unavailable)
  }
  function finish(take) {
    if (current !== take) return
    if (!take.parts.length) {
      discard()
      update('No audio captured. Try recording again or say your answer aloud.')
      return
    }
    let next
    try {
      next = URL.createObjectURL(new Blob(take.parts, {type:take.recorder.mimeType}))
    } catch {
      failed(take)
      return
    }
    current = undefined
    release(take)
    if (url) URL.revokeObjectURL(url)
    url = next
    update()
  }
  function stop() {
    const take = current
    if (!take || take.phase === 'stopping') return
    if (take.phase === 'requesting') {
      discard()
      update()
      return
    }
    // The browser sends the last chunk and stop event asynchronously.
    take.phase = 'stopping'
    update()
    try {
      take.recorder.stop()
      release(take)
    } catch {
      failed(take)
    }
  }
  async function toggle() {
    if (current) {
      if (current.phase === 'recording') stop()
      return
    }
    stopAudio()
    setStationNoise(false)
    const take = current = {phase:'requesting', parts:[]}
    update()
    try {
      if (!window.MediaRecorder || !navigator.mediaDevices?.getUserMedia) return failed(take)
      take.stream = await navigator.mediaDevices.getUserMedia({audio:true})
      if (current !== take) return release(take)
      const recorder = take.recorder = new MediaRecorder(take.stream)
      recorder.ondataavailable = event => {
        if (current === take && event.data.size) take.parts.push(event.data)
      }
      recorder.onerror = () => failed(take)
      recorder.onstop = () => finish(take)
      recorder.start()
      take.phase = 'recording'
      take.timer = setTimeout(() => { if (current === take) stop() }, 45000)
      update()
    } catch {
      failed(take)
    }
  }
  function clear() {
    discard()
    if (url) URL.revokeObjectURL(url)
    url = ''
  }
  return {toggle, stop, clear}
})()

function interruptRecording() {
  microphone.stop()
  document.getElementById('clip')?.querySelector('audio')?.pause()
}
