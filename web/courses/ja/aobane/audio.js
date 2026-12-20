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
  document.getElementById('clip')?.querySelector('audio')?.pause()
}
function playRecorded(id, slow = false, onEnded) {
  if (recorder?.state === 'recording') recorder.stop()
  window.speechSynthesis?.cancel()
  document.getElementById('clip')?.querySelector('audio')?.pause()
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
