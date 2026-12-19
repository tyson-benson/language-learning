// The playing element owns the current sound. This small look-ahead window is
// disposable: only complete, size-checked responses can replace a direct URL.
globalThis.LearningMedia = (() => {
  const slots = 3, parallel = 2, maxBytes = 768 * 1024

  function enabled() {
    const network = globalThis.navigator?.connection
    return /^https?:$/.test(globalThis.location?.protocol) &&
      globalThis.navigator?.onLine !== false && !network?.saveData &&
      !['slow-2g', '2g'].includes(network?.effectiveType) &&
      typeof fetch === 'function' && typeof AbortController === 'function' &&
      typeof globalThis.URL?.createObjectURL === 'function'
  }

  async function read(url, signal) {
    const response = await fetch(url, {signal, priority:'low'})
    // A truncated response cannot substitute for a seekable recording.
    const length = Number(response.headers.get('content-length'))
    if (response.status !== 200 || length > maxBytes || !response.body?.getReader ||
        !response.headers.get('content-type')?.startsWith('audio/')) {
      await response.body?.cancel()
      return
    }
    // Keep the bound even when a host omits or misstates Content-Length.
    const reader = response.body.getReader()
    const chunks = []
    let bytes = 0
    while (!signal.aborted) {
      const {value, done} = await reader.read()
      if (done) return bytes ? new Blob(chunks, {type: 'audio/mpeg'}) : undefined
      bytes += value.byteLength
      if (bytes > maxBytes) {
        await reader.cancel()
        return
      }
      chunks.push(value)
    }
  }

  function create() {
    const entries = new Map()
    let active = 0
    function pump() {
      for (const [url, entry] of entries) {
        if (active >= parallel) return
        if (entry.request) continue
        const request = entry.request = new AbortController()
        active++
        read(url, request.signal).then(blob => {
          if (!request.signal.aborted) entry.blob = blob
        }).catch(() => {
          // A blocked cross-origin fetch or failed hint leaves normal play intact.
        }).finally(() => {
          active--
          pump()
        })
      }
    }
    function drop(url) {
      entries.get(url)?.request?.abort()
      entries.delete(url)
    }
    function warm(paths, current) {
      const wanted = enabled() ? [...new Set(paths)].slice(0, slots) : []
      // If the active player took a warmed take, keep the same Blob reference
      // while it plays. Switching back to that version should not download it again.
      if (entries.get(current)?.blob) wanted.push(current)
      for (const url of entries.keys()) if (!wanted.includes(url)) drop(url)
      for (const url of wanted) if (!entries.has(url)) entries.set(url, {})
      pump()
    }
    function take(url) {
      // Never await the network on a tap. A pending hint must yield to the
      // real media element while the browser's user activation is still live.
      const blob = entries.get(url)?.blob
      if (!blob) drop(url)
      return blob
    }
    return {warm, take, clear:()=>warm([]), get enabled(){return enabled()}}
  }
  return {create, get enabled(){return enabled()}}
})()
if (typeof module !== 'undefined') module.exports = globalThis.LearningMedia
