// Compile the same allow-list into the installer and worker. A manifest
// cannot opt a guest build into the signed-in shell.
declare const JOURNAL_TRAVEL: boolean
export const journalTravel = typeof JOURNAL_TRAVEL !== 'undefined' && JOURNAL_TRAVEL

export function accountFile(path: string): boolean {
  return path === 'account-study.html' || /^(identity|account-boot)-[a-f0-9]{16}\.js$/.test(path)
}

// Paths are relative to the site root and must already be canonical.
const shell = /^(dashboard|player|guide|study|practice|shelf|reader|tools|insights|milestones|dictionary|learner|verification|studio|travel|cast|media|pwa)-[a-f0-9]{16}\.js$/
const course = /^courses\/ja\/aobane\/(?:[\w-][\w.-]*\/)*[\w-][\w.-]*\.(js|css|svg|woff2?|mp3|webp)$/
const blob = /^https:\/\/[a-z0-9]{3,24}\.blob\.core\.windows\.net\/([a-z0-9][a-z0-9-]{1,61}[a-z0-9])\/(courses\/ja\/aobane\/.+)\.([a-f0-9]{64})\.(mp3|webp)$/

export function localFile(path: string, journal = journalTravel): boolean {
  if (journal && accountFile(path)) return true
  if (/^pwa\/(manifest\.webmanifest|(icon-192|icon-512|maskable-512|apple-touch-icon)\.png)$/.test(path)) return true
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
