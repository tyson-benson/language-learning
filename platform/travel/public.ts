// Keep the installer and the worker on the same public, guest-only paths.
// Paths are relative to the site root and must already be canonical.
const shell = /^(dashboard|player|guide|study|practice|shelf|reader|tools|insights|learner|verification|studio|travel|media)-[a-f0-9]{16}\.js$/
const course = /^courses\/ja\/aobane\/(?:[\w-][\w.-]*\/)*[\w-][\w.-]*\.(js|css|svg|woff2?|mp3|webp)$/
const blob = /^https:\/\/[a-z0-9]{3,24}\.blob\.core\.windows\.net\/([a-z0-9][a-z0-9-]{1,61}[a-z0-9])\/(courses\/ja\/aobane\/.+)\.([a-f0-9]{64})\.(mp3|webp)$/

export function localFile(path: string): boolean {
  return path === 'index.html' || path === 'catalog.js' || shell.test(path) || course.test(path) ||
    /^shared\/(boot|progress-ids|platform|media-session)\.js$/.test(path)
}

export function publicBlob(url: string, path?: string, sha256?: string): boolean {
  const parts = blob.exec(url)
  if (!parts || parts[1]!.includes('--')) return false
  const name = parts[2] + '.' + parts[4]
  return course.test(name) && (!path || path === name) && (!sha256 || sha256 === parts[3])
}

export function publicFile(url: URL): boolean {
  if (url.username || url.password || url.search || url.hash) return false
  return url.origin === location.origin ? localFile(url.pathname.slice(1)) : publicBlob(url.href)
}
