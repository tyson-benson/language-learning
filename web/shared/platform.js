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
    const track = () => tracks[index]
    const cueAt = time => track().cues.findLastIndex(cue => cue.at <= time)
    const endOf = line => track().cues[line + 1]?.at ?? track().duration
    function report() {
      if (!closed) onChange({ index, position, rate, repeat, playing, finished, error,
        line: locked >= 0 ? locked : cueAt(position) })
    }
    function listenForBoundary() {
      clearTimeout(timer)
      if (!playing || locked < 0) return
      const left = endOf(locked) - media.currentTime
      if (left <= .015) {
        media.currentTime = position = track().cues[locked].at
        report()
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
    function play() {
      if (closed) return
      if (finished) return load(index, 0, true)
      if (error && media.error) return load(index, position, true)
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
      media.onplaying = () => { if (id === revision) listenForBoundary() }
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
      media.currentTime = position
      if (start) play()
      else report()
      listenForBoundary()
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
      index = i
      finished = false
      error = ''
      locked = -1
      if (repeat === 'line') repeat = 'off'
      position = Number.isFinite(from) && from > 0 && from < track().duration ? from : 0
      // A learner may still have yesterday's mix cached with different cue times.
      const {file, audioRevision} = track()
      media.src = base + file + (audioRevision ? '?v=' + encodeURIComponent(audioRevision) : '')
      if (position) media.currentTime = position
      speed(rate)
      if (start) play()
    }
    media.ontimeupdate = () => {
      if (closed || !playing || media.seeking) return
      position = media.currentTime
      listenForBoundary()
      report()
    }
    function close() {
      pause()
      closed = true
      media.ontimeupdate = media.onpause = media.onerror = media.onended = media.onplaying = null
      media.removeAttribute('src')
      media.load()
    }
    load(Number.isInteger(resume.index) && tracks[resume.index] ? resume.index : 0, resume.position, false)
    return {load, play, pause, seek, speed, changeRepeat, close}
  }

  return { select, progress, player, playlist, intervals, nextReview }
})()
if (typeof module !== 'undefined') module.exports = Learning
