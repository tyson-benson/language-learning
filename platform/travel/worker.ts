import {shellName, shellKey, shellAsset} from './shell.ts'
import {cacheName, currentKey, fileKey, type Asset} from './contract.ts'
import {read} from './store.ts'
import {journalTravel, publicFile} from './public.ts'

// The platform is compiled with DOM types. Keep the worker surface local to this entry.
interface Lifecycle {
  waitUntil(work: Promise<void>): void
}
interface Visit {
  request: Request
  clientId: string
  respondWith(response: Promise<Response>): void
}
interface Worker {
  skipWaiting(): Promise<void>
  clients: {
    claim(): Promise<void>
    get(id: string): Promise<{url: string} | undefined>
  }
  addEventListener(type: 'install' | 'activate', listener: (event: Lifecycle) => void): void
  addEventListener(type: 'fetch', listener: (event: Visit) => void): void
}
const worker = globalThis as unknown as Worker

function coursePage(url: URL) {
  if (url.origin !== location.origin) return false
  const frame = journalTravel && url.pathname === '/account-study.html'
  if (!frame && !['/', '/index.html'].includes(url.pathname)) return false
  for (const [key, value] of url.searchParams) {
    if (!['course', 'lesson', 'reference', 'view', 'travel'].includes(key)) return false
    if (key === 'course' && value !== 'ja-aobane') return false
    if (key === 'travel' && value !== '1') return false
  }
  return true
}

// Reject non-public requests before calling respondWith. The downloader uses
// fetch with no-store and an empty destination. A native player can still seek.
function target(request: Request) {
  if (request.method !== 'GET' || request.headers.has('Authorization')) return
  if (request.cache === 'no-store' && !request.destination) return
  const url = new URL(request.url)
  if (request.mode === 'navigate') {
    if (!coursePage(url)) return
    // The parent opens a plain iframe. Lesson and reference parameters
    // appear only later as the player updates its own history.
    if (url.pathname === '/account-study.html')
      return request.destination === 'iframe' && (!url.search || url.search === '?travel=1') ? 'account-study.html' : undefined
    return 'index.html'
  }
  if (url.pathname === '/index.html' || url.pathname === '/account-study.html' || (url.search && !/^\?v=[\w.-]+$/.test(url.search))) return
  url.search = url.hash = ''
  if (!publicFile(url)) return
  return url.origin === location.origin ? url.pathname.slice(1) : url.href
}

// Native media elements probe a recording and then seek to arbitrary offsets.
// All ranges refer to the verified, uncompressed bytes in the saved response.
async function recording(file: Response, size: number, range: string | null) {
  const headers = new Headers(file.headers)
  headers.set('Accept-Ranges', 'bytes')
  if (range === null) return new Response(file.body, {headers})
  const parts = /^bytes=(\d*)-(\d*)$/i.exec(range)
  const first = parts?.[1] ? Number(parts[1]) : Math.max(size - Number(parts?.[2] || 0), 0)
  const last = parts?.[1] && parts[2] ? Math.min(Number(parts[2]), size - 1) : size - 1
  if (first > last) {
    headers.set('Content-Range', 'bytes */' + size)
    headers.set('Content-Length', '0')
    return new Response(null, {status:416, headers})
  }
  headers.set('Content-Range', 'bytes ' + first + '-' + last + '/' + size)
  headers.set('Content-Length', String(last - first + 1))
  return new Response((await file.blob()).slice(first, last + 1), {status:206, headers})
}

async function lookup(url: string, request: Request, pinned: boolean) {
  // Read the committed pointer on every request, including after a pack is
  // removed in another tab. Never consult staging or other Cache Storage names.
  const current = await read(currentKey)
  // A saved library is a complete edition. Never fill its holes with a
  // different release. Explicit library links always require a saved pack.
  if (!current && pinned) return
  const name = current ? cacheName : shellName
  const assets: Asset[] | undefined = current?.manifest.assets ??
    await (await caches.match(shellKey, {cacheName:name}))?.json()
  if (!assets) return
  const asset = assets.find(item => item.url === url)
  if (!asset || (!current && !shellAsset(asset)) ||
      (asset.group !== 'shared' && !current?.packs.includes(asset.group))) return
  if (request.mode === 'navigate') {
    // A missing bootstrap script could strand the learner on a loading screen.
    const cache = await caches.open(name)
    const present = new Set((await cache.keys()).map(key => new URL(key.url).pathname))
    if (assets.some(item => item.group === 'shared' && !present.has(fileKey(item)))) return
  }
  const file = await caches.match(fileKey(asset), {cacheName:name})
  if (file?.status !== 200 || Number(file.headers.get('Content-Length')) !== asset.bytes) return
  if (!asset.path.endsWith('.mp3')) return file

  // Timed words and alternate takes need the exact recording the player asked for.
  const revision = new URL(request.url).searchParams.get('v')
  if (revision && /^[a-f0-9]{12}$/.test(revision) && !asset.sha256.startsWith(revision)) return
  return recording(file, asset.bytes, request.headers.get('Range'))
}

function missing(page: boolean) {
  const message = 'A saved course file is missing. Reconnect, open Downloads and save or repair your lesson.'
  const html = `<!doctype html><html lang="en"><meta charset="utf-8">
    <meta name="viewport" content="width=device-width,initial-scale=1">
    <title>Offline library unavailable · Aobane</title>
    <main><h1>Offline library unavailable</h1><p>${message}</p><a href="/">Open Aobane online</a></main></html>`
  return new Response(page ? html : message, {
    status:503, headers:{'Cache-Control':'no-store', 'Content-Type':page ? 'text/html; charset=utf-8' : 'text/plain'}
  })
}

async function serve({request, clientId}: Visit, url: string) {
  const page = request.mode === 'navigate'
  const client = !page && clientId ? await worker.clients.get(clientId).catch(() => undefined) : undefined
  const source = new URL(page ? request.url : client?.url || request.referrer || request.url)
  if (client && !coursePage(source)) return fetch(request)
  const preferSaved = source.searchParams.get('travel') === '1'
  const saved = () => lookup(url, request, preferSaved).catch(() => undefined)
  if (preferSaved) {
    const file = await saved()
    if (file) return file
    // Do not load a fresh shell under a URL that selects saved scripts.
    if (page) return missing(true)
  }
  try {
    return await fetch(request)
  } catch (error) {
    if (request.signal.aborted) throw error
    return (!preferSaved && await saved()) || missing(page)
  }
}

worker.addEventListener('install', event => event.waitUntil(worker.skipWaiting()))
worker.addEventListener('activate', event => event.waitUntil(worker.clients.claim()))
worker.addEventListener('fetch', event => {
  const url = target(event.request)
  if (url) event.respondWith(serve(event, url))
})
