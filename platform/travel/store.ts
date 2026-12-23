import {cacheName, currentKey, fileKey, filesFor, catalogue, revisionData, pendingKey,
  type Asset, type Installed, type Lesson, type Manifest} from './contract.ts'
import {accountFile, journalTravel, localFile, publicBlob} from './public.ts'

const workerName = /^travel-worker-[a-f0-9]{16}\.js$/
const mime: Record<string, string> = {
  html:'text/html; charset=utf-8', js:'text/javascript; charset=utf-8', css:'text/css; charset=utf-8',
  png:'image/png', webmanifest:'application/manifest+json', svg:'image/svg+xml', webp:'image/webp', woff:'font/woff', woff2:'font/woff2', mp3:'audio/mpeg'
}
const contentType = (asset: Asset) => mime[asset.path.split('.').pop()!]!
const damaged = () => new DOMException('Invalid travel download', 'DataError')

async function hash(bytes: ArrayBuffer) {
  const digest = new Uint8Array(await crypto.subtle.digest('SHA-256', bytes))
  return Array.from(digest, byte => byte.toString(16).padStart(2, '0')).join('')
}

export async function validateManifest(manifest: Manifest, journal = journalTravel, installed?: readonly Lesson[]) {
  if ((manifest?.version !== 2 && !(installed && manifest?.version === 1)) || manifest.course !== 'ja-aobane' ||
      typeof manifest.worker !== 'string' || !workerName.test(manifest.worker) || !Array.isArray(manifest.assets)) throw damaged()
  const lessons = catalogue(manifest)
  if (!Array.isArray(lessons) || !lessons.length) throw damaged()
  const ids = new Set<string>()
  for (const lesson of lessons) {
    if (typeof lesson?.id !== 'string' || !/^[a-z0-9-]+$/.test(lesson.id) ||
        ['all','shared'].includes(lesson.id) || ids.has(lesson.id) ||
        typeof lesson.title !== 'string' || !lesson.title.trim() ||
        typeof lesson.path !== 'string' || !/^lessons\/[a-z0-9-]+\/$/.test(lesson.path)) throw damaged()
    if (lesson.groups !== undefined && (!Array.isArray(lesson.groups) || lesson.groups.length !== 3 ||
        lesson.groups.some(name => typeof name !== 'string' || !name.trim() || name.length > 200))) throw damaged()
    ids.add(lesson.id)
  }
  if (installed && !installed.every(id=>ids.has(id))) throw damaged()
  const paths = new Map<string, Asset>()
  const hashes = new Map<string, Asset>()
  for (const file of manifest.assets) {
    if (typeof file?.path !== 'string' || !localFile(file.path, journal) || paths.has(file.path) ||
        typeof file.sha256 !== 'string' || !/^[a-f0-9]{64}$/.test(file.sha256) ||
        typeof file.url !== 'string' || file.url !== file.path && !publicBlob(file.url, file.path, file.sha256) ||
        !Number.isSafeInteger(file.bytes) || file.bytes <= 0 ||
        file.group !== 'shared' && !ids.has(file.group)) throw damaged()
    const other = hashes.get(file.sha256)
    if (other && (file.bytes !== other.bytes || contentType(file) !== contentType(other))) throw damaged()
    paths.set(file.path, file)
    hashes.set(file.sha256, file)
  }
  if (journal) {
    const shell = manifest.assets.filter(file => accountFile(file.path))
    if (shell.length !== 3 || !paths.has('account-study.html') ||
        !['identity-', 'account-boot-'].every(prefix => shell.some(file => file.path === prefix + file.sha256.slice(0,16) + '.js')) ||
        shell.some(file => file.group !== 'shared' || file.path !== file.url)) throw damaged()
  }
  if (paths.get('index.html')?.group !== 'shared' ||
      !lessons.every(({id,path}) => (manifest.version === 1 && !installed?.includes(id)) ||
        manifest.assets.some(file => (file.group === id || file.group === 'shared') &&
          file.path.startsWith('courses/ja/aobane/' + path) && file.path.endsWith('.mp3'))) ||
      await hash(new TextEncoder().encode(revisionData(manifest)).buffer) !== manifest.revision) throw damaged()
}

async function download(url: string, signal?: AbortSignal) {
  const response = await fetch(url, {
    signal, cache:'no-store', redirect:'error', credentials:'omit', referrerPolicy:'no-referrer'
  })
  if (response.status !== 200) throw Error('Download unavailable')
  return response
}

export async function loadManifest(signal?: AbortSignal): Promise<Manifest> {
  const manifest = await (await download('/travel.json', signal)).json()
  await validateManifest(manifest)
  return manifest
}

export async function read(key: string): Promise<Installed | null> {
  const response = await caches.match(key, {cacheName})
  if (!response) return null
  try {
    const saved: Installed = await response.json()
    if (!Array.isArray(saved?.packs) || !saved.packs.length || new Set(saved.packs).size !== saved.packs.length) return null
    // A verified older edition predates newly added packs. Keep it playable
    // while downloading its replacement, which must cover the full catalogue.
    await validateManifest(saved.manifest, journalTravel, saved.packs)
    return saved
  } catch (error) {
    // Unusable metadata must not block a fresh download or removal.
    if (error instanceof SyntaxError || error instanceof DOMException && error.name === 'DataError') return null
    throw error
  }
}

async function available() {
  try {
    const {usage, quota} = await navigator.storage.estimate()
    if (usage !== undefined && quota !== undefined) return Math.max(0, quota - usage)
  } catch { /* Storage estimates may be disabled. Cache writes still enforce quota. */ }
  return null
}

function unique(manifest: Manifest, packs: Lesson[]) {
  const files = new Map<string, Asset>()
  for (const file of filesFor(manifest, packs)) if (!files.has(file.sha256)) files.set(file.sha256, file)
  return [...files.values()]
}

async function present() {
  if (!await caches.has(cacheName)) return new Set<string>()
  const cache = await caches.open(cacheName)
  return new Set((await cache.keys()).map(request => new URL(request.url).pathname))
}

async function valid(bytes: ArrayBuffer, file: Asset) {
  return bytes.byteLength === file.bytes && await hash(bytes) === file.sha256
}

// Process one response at a time, including when checking previously saved recordings.
async function invalidFiles(files: Asset[], verify: boolean, signal?: AbortSignal) {
  const invalid = new Set<string>()
  const keys = await present()
  for (const file of files) {
    signal?.throwIfAborted()
    const key = fileKey(file)
    if (!keys.has(key)) invalid.add(key)
    else if (verify) {
      const response = await caches.match(key, {cacheName})
      if (response?.status !== 200 || response.headers.get('Content-Type') !== contentType(file) ||
          Number(response.headers.get('Content-Length')) !== file.bytes || !await valid(await response.arrayBuffer(), file))
        invalid.add(key)
    }
  }
  return invalid
}

function ours(registration: ServiceWorkerRegistration) {
  const workers = [registration.installing, registration.waiting, registration.active]
  return registration.scope === location.origin + '/' && workers.some(Boolean) && workers.every(worker =>
    !worker || worker.scriptURL.startsWith(location.origin + '/') && workerName.test(worker.scriptURL.slice(location.origin.length + 1)))
}

export async function readTravel(verify = false) {
  const [current, pending, space, hasCache, registration] = await Promise.all([
    read(currentKey), read(pendingKey), available(), caches.has(cacheName), navigator.serviceWorker.getRegistration('/')
  ])
  const hasWorker = !!registration && ours(registration)
  const stored = hasCache
  let invalid = new Set<string>()
  let missing: Lesson[] = []
  if (current) {
    const {manifest, packs} = current
    invalid = await invalidFiles(unique(manifest, packs), verify)
    missing = !hasWorker || !registration.active ? packs :
      packs.filter(pack => filesFor(manifest, [pack]).some(file => invalid.has(fileKey(file))))
  }
  return {current, pending, missing, invalid, stored, available:space}
}

const size = (files: Asset[]) => files.reduce((sum, file) => sum + file.bytes, 0)

// All download offers on a panel share the same cache snapshot. Scanning the
// browser's complete cache once per lesson can stall an expanded catalogue.
export async function estimates(manifest: Manifest, current: Installed | null, invalid: Set<string>) {
  const keys = await present()
  return (packs: Lesson[]) => size(unique(manifest, [...current?.packs ?? [], ...packs])
    .filter(file => invalid.has(fileKey(file)) || !keys.has(fileKey(file))))
}

export async function estimate(manifest: Manifest, packs: Lesson[], invalid = new Set<string>()) {
  const bytes = await estimates(manifest, await read(currentKey), invalid)
  return bytes(packs)
}

export async function register(path: string, signal: AbortSignal) {
  if (!workerName.test(path)) throw damaged()
  const service = navigator.serviceWorker
  const existing = await service.getRegistration('/')
  if (existing && !ours(existing)) throw Error('Cannot register travel worker')
  const registration = await service.register('/' + path, {scope:'/', updateViaCache:'none'})
  const worker = registration.installing ?? registration.waiting ?? registration.active
  if (worker?.scriptURL !== location.origin + '/' + path || !ours(registration)) throw Error('Travel worker unavailable')
  await new Promise<void>((resolve, reject) => {
    function check() {
      if (signal.aborted) reject(signal.reason)
      else if (worker!.state === 'activated') resolve()
      else if (worker!.state === 'redundant') reject(Error('Travel worker failed'))
      else return
      signal.removeEventListener('abort', check)
      worker!.removeEventListener('statechange', check)
    }
    signal.addEventListener('abort', check)
    worker.addEventListener('statechange', check)
    check()
  })
}

function exclusive(work: () => Promise<void>) {
  if (!navigator.locks) return work()
  return navigator.locks.request(cacheName, {ifAvailable:true}, lock => {
    if (!lock) throw new DOMException('Downloads busy in another tab', 'InvalidStateError')
    return work()
  })
}

async function prune(cache: Cache, ...states: (Installed | null)[]) {
  const keep = new Set([currentKey, pendingKey])
  for (const state of states) if (state)
    for (const file of filesFor(state.manifest, state.packs)) keep.add(fileKey(file))
  for (const request of await cache.keys())
    if (!keep.has(new URL(request.url).pathname)) await cache.delete(request)
}

// Limit simultaneous recordings in memory. On error, stop the other requests
// and drain any in-flight writes before releasing the cross-tab lock.
export async function transfer(cache: Cache, files: Asset[], signal: AbortSignal, saved: (bytes: number) => void) {
  signal.throwIfAborted()
  const controller = new AbortController()
  const stop = controller.signal
  const pause = () => controller.abort(signal.reason)
  signal.addEventListener('abort', pause)
  const queue = files.values()
  async function run() {
    for (const file of queue) {
      stop.throwIfAborted()
      const url = file.path === 'index.html' ? '/' : file.url === file.path ? '/' + file.path : file.url
      const bytes = await (await download(url, stop)).arrayBuffer()
      if (!await valid(bytes, file)) throw damaged()
      stop.throwIfAborted()
      // The browser already decoded any transfer compression. Keep no network
      // headers, including cookies, encodings or stale lengths.
      await cache.put(fileKey(file), new Response(bytes, {headers:{
        'Content-Length':String(file.bytes), 'Content-Type':contentType(file)
      }}))
      saved(file.bytes)
    }
  }
  const tasks = Array.from({length:Math.min(4, files.length)}, run)
  try { await Promise.all(tasks) }
  catch (error) {
    controller.abort()
    await Promise.allSettled(tasks)
    throw error
  } finally {
    signal.removeEventListener('abort', pause)
  }
}

export function install(manifest: Manifest, packs: Lesson[], signal: AbortSignal,
    progress: (done: number, total: number) => void) {
  return exclusive(async () => {
    signal.throwIfAborted()
    await validateManifest(manifest)
    const current = await read(currentKey)
    const requested = new Set([...current?.packs ?? [], ...packs])
    const selected = catalogue(manifest).map(lesson=>lesson.id).filter(id=>requested.has(id))
    if (!selected.length || requested.size !== selected.length) throw damaged()
    const target = {manifest, packs:selected}
    const files = unique(manifest, selected)
    const space = await available()
    const keys = await present()
    const quota = () => new DOMException('Not enough space', 'QuotaExceededError')
    if (space !== null && size(files.filter(file => !keys.has(fileKey(file)))) > space) throw quota()
    const cache = await caches.open(cacheName)
    await cache.put(pendingKey, Response.json(target))
    const invalid = await invalidFiles(files, true, signal)
    const needed = files.filter(file => invalid.has(fileKey(file)))
    const total = size(needed)
    if (space !== null && total > space) throw quota()
    signal.throwIfAborted()
    await register(manifest.worker, signal)
    let done = 0
    progress(done, total)
    await transfer(cache, needed, signal, bytes => progress(done += bytes, total))
    // Recheck presence in case of eviction. Only this single atomic put makes
    // the verified release visible to the worker. Earlier failures are resumable.
    if ((await invalidFiles(files, false, signal)).size) throw damaged()
    signal.throwIfAborted()
    await cache.put(currentKey, Response.json(target))
    await cache.delete(pendingKey)
    await prune(cache, target)
  })
}

export function remove(pack?: Lesson) {
  return exclusive(async () => {
    const current = pack ? await read(currentKey) : null
    let pending = pack ? await read(pendingKey) : null
    for (const state of [current, pending]) if (state) state.packs = state.packs.filter(item => item !== pack)
    if (!current?.packs.length && !pending?.packs.length) {
      await caches.delete(cacheName)
      // The app still needs the shared registration after the last lesson goes.
      return
    }
    // Cancelling a partially downloaded addition leaves the original packs intact.
    if (current && pending && current.manifest.revision === pending.manifest.revision &&
        current.manifest.worker === pending.manifest.worker && pending.packs.every(item => current.packs.includes(item))) pending = null
    const cache = await caches.open(cacheName)
    if (pending?.packs.length) await cache.put(pendingKey, Response.json(pending))
    else await cache.delete(pendingKey)
    if (current?.packs.length) await cache.put(currentKey, Response.json(current))
    else await cache.delete(currentKey)
    await prune(cache, current, pending)
  })
}
