// Shared browser services. Content and native-speaker choices belong to each course.
const Learning = (() => {
  const day = 86400000
  const intervals = [1, 3, 7, 14, 30, 60]
  function nextReview(stage, grade, now = Date.now()) {
    if (![0, 1, 2].includes(grade)) throw new RangeError('Unknown review grade')
    const index = Math.max(0, Math.min(intervals.length - 1, stage | 0))
    if (grade === 0) return { stage: 0, at: now + 600000 }
    if (grade === 1) return { stage: Math.max(0, index - 1), at: now + day }
    return { stage: Math.min(index + 1, intervals.length - 1), at: now + intervals[index] * day }
  }

  function select(catalog, id) {
    if (!catalog.length || new Set(catalog.map(c => c.id)).size !== catalog.length)
      throw new Error('Course IDs must be unique and nonempty')
    return catalog.find(c => c.id === id) || catalog[0]
  }

  // The split build maps site-relative paths to immutable URLs. Normalize
  // references to shared art and drop local revision queries for lookup only.
  // The local site and offline ZIP keep their exact original references.
  function mediaURL(path, manifest = globalThis.LEARNING_MEDIA) {
    if (!manifest || /^(?:[a-z][a-z\d+.-]*:|\/\/)/i.test(path)) return path
    const parts = []
    for (const part of path.split(/[?#]/,1)[0].split('/')) {
      if (!part || part === '.') continue
      if (part !== '..') parts.push(part)
      else if (!parts.pop()) throw Error('Media path leaves the site root')
    }
    const key = parts.join('/')
    if (Object.hasOwn(manifest,key) && manifest[key]) return manifest[key]
    // Mirror infra/build-site.cjs. Course-level artwork stays with the shell.
    if (key.endsWith('.mp3') || /^courses\/[^/]+\/[^/]+\/.+\/[^/]+\.webp$/.test(key))
      throw Error('Missing media URL for '+key)
    return path
  }

  // A failed or disabled store must never prevent a learner from starting.
  function progress(course, getStore = () => window.localStorage) {
    const key = 'language-learning.' + course.id + '.v1'
    return {
      key,
      load(fresh) {
        try {
          const store = getStore()
          const raw = store.getItem(key) ?? (course.legacyKey ? store.getItem(course.legacyKey) : null)
          const existing = raw ? JSON.parse(raw) : null
          return existing && typeof existing === 'object' && !Array.isArray(existing)
            ? Object.assign(fresh(), existing) : fresh()
        } catch { return fresh() }
      },
      save(state) {
        try { getStore().setItem(key, JSON.stringify(state)); return true }
        catch { return false }
      }
    }
  }

  function player(resolve, report, audio = new Audio(), cache = globalThis.LearningMedia?.create()) {
    let localURL = ''
    function warm(ids) {
      if (cache?.enabled) cache.warm(ids.map(resolve).filter(Boolean))
    }
    let version = 0, active = false, playing = false, clock, frame
    function tick() {
      if (!playing || !clock) return
      clock(audio.currentTime)
      if (typeof requestAnimationFrame === 'function') frame = requestAnimationFrame(tick)
    }
    function pause() {
      if (frame) cancelAnimationFrame(frame)
      playing = false
      audio.pause()
    }
    function finish() {
      version++
      active = false
      pause()
      clock?.(null)
      clock = null
      audio.onended = audio.onerror = null
      if (localURL) URL.revokeObjectURL(localURL)
      localURL = ''
    }
    function stop() {
      finish()
      if (audio.hasAttribute('src')) {
        audio.removeAttribute('src')
        audio.load()
      }
    }
    function resume() {
      if (!active || playing) return
      playing = true
      const token = version
      const failed = () => { if (playing && token === version) audio.onerror?.() }
      try { audio.play()?.catch(failed) } catch { failed() }
      tick()
    }
    function play(id, slow, ended, onPosition) {
      stop()
      const token = version
      const path = resolve(id)
      const fail = () => {
        if (token !== version) return
        if (localURL) cache?.clear()
        stop()
        report(id)
      }
      if (!path) return fail()
      audio.onerror = fail
      audio.onended = () => {
        if (token !== version) return
        finish()
        ended?.()
      }
      const blob = cache?.take(path)
      if (blob) localURL = URL.createObjectURL(blob)
      audio.src = localURL || path
      audio.preservesPitch = true
      audio.defaultPlaybackRate = audio.playbackRate = slow ? 0.78 : 1
      active = true
      clock = onPosition
      resume()
    }
    return { play, stop, pause, resume, warm, clear:()=>cache?.clear(), get playing(){return playing}, get active(){return active} }
  }
  function trackURL(base, {file, audioRevision}) {
    return mediaURL(base + file + (audioRevision ? '?v=' + encodeURIComponent(audioRevision) : ''))
  }
  // One media element keeps a playlist running across chapter boundaries on mobile.
  // A recording has its own clock. Alternate cuts share cue order, not timestamps.
  function playlist(tracks, base, onChange, resume = {}, media = new Audio(),
                    cache = globalThis.LearningMedia?.create(), originals = tracks, onPlayed) {
    let index = -1, position = 0, repeat = 'off', locked = -1
    let revision = 0, playing = false, finished = false, error = '', timer = null, closed = false
    let pendingSeek = false, download = null, localURL = ''
    const track = () => tracks[index]
    const cueAt = time => track().cues.findLastIndex(cue => cue.at <= time)
    const endOf = line => track().cues[line + 1]?.at ?? track().duration
    // UI positions include requested seeks and speculative starts. Only collect
    // spans between consecutive native clock readings after playback starts.
    let confirmed = false, sample
    function breakSpan() { sample = undefined }
    function stopClock() { confirmed = false; breakSpan() }
    function playedUntil(time, ended = false) {
      if (!onPlayed || !confirmed) return
      if (pendingSeek || media.seeking || media.muted || media.volume === 0 ||
          (media.paused && !ended) || !Number.isFinite(time)) return breakSpan()
      const to = Math.min(time, locked >= 0 ? endOf(locked) : track().duration)
      const now = performance.now()
      const prior = sample
      // Some browsers round the media clock to 100 ms. Avoid counting a
      // small backwards correction twice or mistaking a forward seek for play.
      if (prior && to < prior.time && prior.time - to <= .1) return
      sample = {time:to, now}
      if (!prior || to <= prior.time || to - prior.time > (now - prior.now) / 1000 + .1) return
      try { onPlayed(track(), prior.time, to) }
      catch { /* A failed observation must not interrupt the lesson. */ }
    }
    function prepareNext() {
      if (!cache?.enabled) return
      const original = originals[index]
      // Prepare the next chapter and only short alternate performances.
      // A long explanation with several mixes can exceed the lesson itself.
      const alternates = original?.versions
        ? [original, ...Object.values(original.versions)].filter(t => t.duration <= 20) : []
      const paths = [tracks[index + 1], ...alternates]
        .filter(t => t && t.file !== track().file)
        .map(t => trackURL(base,t))
      cache.warm(paths,trackURL(base,track()))
    }
    function report() {
      if (closed) return
      const line = locked >= 0 ? locked : cueAt(position)
      const cue = track().cues[line]
      const mark = cue?.marks?.findLastIndex(at => cue.at + at <= position) ?? -1
      const word = cue?.wordTimes?.findIndex(([start,end]) =>
        position >= cue.at + start && position < cue.at + end) ?? -1
      onChange({ index, track:track(), position, repeat, playing, finished, error, line, mark, word })
    }
    function listenForBoundary() {
      clearTimeout(timer)
      if (!playing || pendingSeek || download || media.readyState === 0 || media.seeking) return
      if (locked >= 0 && endOf(locked) - media.currentTime <= .015) {
        position = track().cues[locked].at
        pendingSeek = true
        applySeek()
        return
      }
      // timeupdate alone skips short sounds. Wake on the next cue or mark,
      // checking the media clock again in case playback stalled or jumped.
      // Use the exact snapshot reported to the UI. Reading the clock again
      // here can cross a boundary and skip the next beat entirely.
      const now = position
      const line = cueAt(now)
      const cue = track().cues[line]
      const next = (cue?.boundaries ?? cue?.marks)?.find(at => cue.at + at > now)
      const boundary = next == null ? endOf(line) : cue.at + next
      if (boundary > now) timer = setTimeout(syncPosition, Math.max(15, (boundary - now) * 1000))
    }
    function changeRepeat(mode) {
      repeat = mode
      locked = mode === 'line' ? Math.max(0, cueAt(position)) : -1
      listenForBoundary()
      report()
    }
    function pause() {
      stopClock()
      revision++
      clearTimeout(timer)
      playing = false
      media.pause()
      report()
    }
    function fail(id) {
      if (id !== revision || closed) return
      error = 'Audio paused. Press play to retry, or follow the transcript below.'
      pause()
    }
    function releaseChapter() {
      download?.abort()
      download = null
      if (localURL) URL.revokeObjectURL(localURL)
      localURL = ''
    }
    // Some static hosts send the entire MP3 for a byte-range request. The
    // browser can play it but may silently clamp every seek to the beginning.
    // Only fetch a local, seekable copy when the current chapter needs it.
    async function bufferChapter() {
      if (download) return
      if (localURL || typeof fetch !== 'function') return fail(revision)
      const request = download = new AbortController()
      stopClock()
      revision++
      media.pause()
      clearTimeout(timer)
      try {
        const response = await fetch(media.src, {signal: request.signal})
        if (!response.ok) throw new Error('Chapter unavailable')
        const blob = await response.blob()
        if (request !== download) return
        localURL = URL.createObjectURL(blob)
        media.src = localURL
        media.playbackRate = 1
        download = null
        if (playing) play()
      } catch {
        if (request !== download) return
        download = null
        fail(revision)
      }
    }
    function applySeek() {
      if (closed || error || !pendingSeek || download || media.readyState === 0) return
      const ranges = media.seekable
      if (!localURL && ranges && position > 0 && !media.src.startsWith('file:') &&
          (!ranges.length || ranges.end(ranges.length - 1) < position)) {
        return bufferChapter()
      }
      try { media.currentTime = position }
      catch { return bufferChapter() }
      // A refused backward jump can leave the clock at the old, later time.
      if (!media.seeking && Math.abs(media.currentTime - position) > .05) bufferChapter()
    }
    function play() {
      if (closed) return
      if (finished) return load(index, 0, true)
      if (error && (media.error || (pendingSeek && !localURL))) return load(index, position, true, true)
      if (download) {
        playing = true
        return report()
      }
      const id = ++revision
      error = ''
      playing = true
      media.onended = () => {
        if (id !== revision || !playing) return
        playedUntil(media.currentTime, true)
        stopClock()
        if (repeat !== 'off') return seek(locked < 0 ? 0 : track().cues[locked].at)
        if (index + 1 < tracks.length) return load(index + 1, 0, true)
        position = track().duration
        finished = true
        pause()
      }
      media.onpause = () => {
        if (id === revision && playing && media.paused && !media.ended) pause()
      }
      media.onerror = () => {
        if (id !== revision) return
        if (localURL) cache?.clear()
        fail(id)
      }
      media.onplaying = () => {
        if (id !== revision) return
        confirmed = true
        syncPosition()
      }
      report()
      try {
        media.play()?.catch(() => fail(id))
      } catch { fail(id) }
    }
    function seek(time, start = true) {
      if (closed || !Number.isFinite(time)) return
      finished = false
      position = Math.max(0, Math.min(time, track().duration - .01))
      if (repeat === 'line') locked = Math.max(0, cueAt(position))
      pendingSeek = true
      if (start) play()
      else report()
      applySeek()
    }
    function replaceTracks(updated, jumpTo) {
      if (closed) return
      const previous = track()
      const from = locked >= 0 ? locked : cueAt(position)
      tracks = updated
      if (jumpTo !== undefined) return load(jumpTo)
      if (previous.file === track().file) {
        prepareNext()
        return report()
      }
      const oldCue = previous.cues[from]
      // Replay a changed performance from its first sound. Unchanged speech
      // and response windows retain their offset within the same cue.
      let target = position
      if (finished) target = 0
      else if (oldCue) {
        const cue = track().cues[from]
        const offset = cue.take === oldCue.take ? position - oldCue.at : 0
        target = Math.min(cue.at + offset, endOf(from) - .01)
      }
      load(index, target, playing, true)
    }
    function load(i, from = 0, start = true, keepLoop = false) {
      if (closed || !Number.isInteger(i) || !tracks[i]) return
      stopClock()
      revision++
      playing = false
      clearTimeout(timer)
      media.pause()
      releaseChapter()
      index = i
      finished = false
      error = ''
      if (!keepLoop) {
        locked = -1
        if (repeat === 'line') repeat = 'off'
      }
      position = Number.isFinite(from) && from > 0 && from < track().duration ? from : 0
      // A learner may still have yesterday's mix cached with different cue times.
      const url = trackURL(base,track())
      const blob = cache?.take(url)
      if (blob) localURL = URL.createObjectURL(blob)
      if (cache) media.preload = cache.enabled ? 'auto' : 'metadata'
      media.src = localURL || url
      media.defaultPlaybackRate = media.playbackRate = 1
      pendingSeek = position > 0
      applySeek()
      if (start) play()
      else report()
      prepareNext()
    }
    // Keep the requested cue (including a saved bookmark) until the media
    // clock confirms it. A stale zero must not replace it while loading.
    function syncPosition() {
      if (closed || error || download || media.readyState === 0 || media.seeking) return breakSpan()
      if (pendingSeek) {
        breakSpan()
        if (media.currentTime + .05 < position) return bufferChapter()
        pendingSeek = false
      }
      if (!playing) return
      position = media.currentTime
      playedUntil(position, media.ended)
      listenForBoundary()
      report()
    }
    media.onloadedmetadata = applySeek
    media.ontimeupdate = syncPosition
    media.onseeked = () => { breakSpan(); syncPosition() }
    if (onPlayed) {
      media.onseeking = media.onvolumechange = breakSpan
      media.onwaiting = stopClock
    }
    function close() {
      pause()
      closed = true
      cache?.clear()
      releaseChapter()
      media.onloadedmetadata = media.onseeked = null
      if (onPlayed) media.onseeking = media.onwaiting = media.onvolumechange = null
      media.ontimeupdate = media.onpause = media.onerror = media.onended = media.onplaying = null
      media.removeAttribute('src')
      media.load()
    }
    load(Number.isInteger(resume.index) && tracks[resume.index] ? resume.index : 0, resume.position, false)
    return {load, play, pause, seek, replaceTracks, changeRepeat, close, get playing() { return playing }}
  }

  return { select, progress, mediaURL, trackURL, player, playlist, intervals, nextReview }
})()
if (typeof module !== 'undefined') module.exports = Learning
