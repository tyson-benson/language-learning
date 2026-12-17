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
  return { select, progress, player, intervals, nextReview }
})()
if (typeof module !== 'undefined') module.exports = Learning
