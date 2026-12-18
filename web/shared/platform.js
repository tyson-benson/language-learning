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

  function player(resolve, report, audio = new Audio()) {
    let version = 0
    function stop() {
      version++
      audio.onended = audio.onerror = null
      audio.pause()
      if (audio.hasAttribute('src')) {
        audio.removeAttribute('src')
        audio.load()
      }
    }
    function play(id, slow, ended) {
      stop()
      const token = version
      const path = resolve(id)
      const fail = () => {
        if (token !== version) return
        stop()
        report(id)
      }
      if (!path) return fail()
      audio.onerror = fail
      audio.onended = () => {
        if (token !== version) return
        audio.onended = audio.onerror = null
        ended?.()
      }
      audio.src = path
      audio.preservesPitch = true
      audio.defaultPlaybackRate = audio.playbackRate = slow ? 0.78 : 1
      try { audio.play()?.catch(fail) } catch { fail() }
    }
    return { play, stop }
  }
  // One media element keeps a playlist running across chapter boundaries on mobile.
  // All positions refer to seconds in the original recording, at either speed.
  function playlist(tracks, base, onChange, resume = {}, media = new Audio()) {
    let index = -1, position = 0, rate = 1, repeat = 'off', locked = -1
    let revision = 0, playing = false, finished = false, error = '', timer = null, closed = false
    let pendingSeek = false, download = null, localURL = ''
    const track = () => tracks[index]
    const cueAt = time => track().cues.findLastIndex(cue => cue.at <= time)
    const endOf = line => track().cues[line + 1]?.at ?? track().duration
    function report() {
      if (!closed) onChange({ index, position, rate, repeat, playing, finished, error,
        line: locked >= 0 ? locked : cueAt(position) })
    }
    function listenForBoundary() {
      clearTimeout(timer)
      if (!playing || locked < 0 || download || media.readyState === 0 || media.seeking) return
      const left = endOf(locked) - media.currentTime
      if (left <= .015) {
        position = track().cues[locked].at
        pendingSeek = true
        applySeek()
        report()
        if (download || media.seeking || !playing) return
      }
      const delay = (endOf(locked) - media.currentTime) * 1000 / rate
      timer = setTimeout(listenForBoundary, Math.max(35, delay - 10))
    }
    function changeRepeat(mode) {
      repeat = mode
      locked = mode === 'line' ? Math.max(0, cueAt(position)) : -1
      listenForBoundary()
      report()
    }
    function pause() {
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
        media.playbackRate = rate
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
      if (error && (media.error || (pendingSeek && !localURL))) return load(index, position, true)
      if (download) {
        playing = true
        return report()
      }
      const id = ++revision
      error = ''
      playing = true
      media.onended = () => {
        if (id !== revision || !playing) return
        if (repeat !== 'off') return seek(locked < 0 ? 0 : track().cues[locked].at)
        if (index + 1 < tracks.length) return load(index + 1, 0, true)
        position = track().duration
        finished = true
        pause()
      }
      media.onpause = () => {
        if (id === revision && playing && media.paused && !media.ended) pause()
      }
      media.onerror = () => fail(id)
      media.onplaying = () => { if (id === revision) syncPosition() }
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
    function speed(value) {
      if (value !== 1 && value !== .5) return
      media.preservesPitch = true
      media.defaultPlaybackRate = media.playbackRate = rate = value
      listenForBoundary()
      report()
    }
    function load(i, from = 0, start = true) {
      if (closed || !Number.isInteger(i) || !tracks[i]) return
      revision++
      playing = false
      clearTimeout(timer)
      media.pause()
      releaseChapter()
      index = i
      finished = false
      error = ''
      locked = -1
      if (repeat === 'line') repeat = 'off'
      position = Number.isFinite(from) && from > 0 && from < track().duration ? from : 0
      // A learner may still have yesterday's mix cached with different cue times.
      const {file, audioRevision} = track()
      media.src = base + file + (audioRevision ? '?v=' + encodeURIComponent(audioRevision) : '')
      pendingSeek = position > 0
      applySeek()
      speed(rate)
      if (start) play()
    }
    // Keep the requested cue (including a saved bookmark) until the media
    // clock confirms it. A stale zero must not replace it while loading.
    function syncPosition() {
      if (closed || error || download || media.readyState === 0 || media.seeking) return
      if (pendingSeek) {
        if (media.currentTime + .05 < position) return bufferChapter()
        pendingSeek = false
      }
      if (!playing) return
      position = media.currentTime
      listenForBoundary()
      report()
    }
    media.onloadedmetadata = applySeek
    media.onseeked = media.ontimeupdate = syncPosition
    function close() {
      pause()
      closed = true
      releaseChapter()
      media.onloadedmetadata = media.onseeked = null
      media.ontimeupdate = media.onpause = media.onerror = media.onended = media.onplaying = null
      media.removeAttribute('src')
      media.load()
    }
    load(Number.isInteger(resume.index) && tracks[resume.index] ? resume.index : 0, resume.position, false)
    return {load, play, pause, seek, speed, changeRepeat, close, get playing() { return playing }}
  }

  return { select, progress, player, playlist, intervals, nextReview }
})()
if (typeof module !== 'undefined') module.exports = Learning
