import {fileKey, type Asset} from './contract.ts'
import {register, transfer} from './store.ts'
import {shellAsset, shellKey, shellName} from './shell.ts'

type Host = Window & {aobaneInstallPrompt?: Event; aobaneInstalled?: boolean}

function installation(host: Host) {
  const notify = () => host.dispatchEvent(new Event('aobane-install-changed'))
  host.addEventListener('beforeinstallprompt', event => {
    event.preventDefault()
    host.aobaneInstallPrompt = event
    notify()
  })
  host.addEventListener('appinstalled', () => {
    delete host.aobaneInstallPrompt
    host.aobaneInstalled = true
    notify()
  })
}

async function prepare(worker: string, signal: AbortSignal) {
  const response = await fetch('/shell.json', {
    signal, cache:'no-store', redirect:'error', credentials:'omit', referrerPolicy:'no-referrer'
  })
  if (!response.ok) return
  const index: {worker:string; assets:Asset[]} = await response.json()
  const files = index.assets
  if (index.worker !== worker || !Array.isArray(files) ||
      !files.some(file => file.path === 'index.html') ||
      !files.every(file => shellAsset(file) && /^[a-f0-9]{64}$/.test(file.sha256) &&
        Number.isSafeInteger(file.bytes) && file.bytes > 0)) return
  await register(worker, signal)
  const cache = await caches.open(shellName)
  const keys = async () => new Set((await cache.keys()).map(key => new URL(key.url).pathname))
  const present = await keys()
  const needed = files.filter(file => !present.has(fileKey(file)))
  const current = await cache.match(shellKey)
  if (!needed.length && await current?.text() === JSON.stringify(files)) return

  // Publish only after every byte verifies. A failed update leaves the
  // previous pointer intact and its files available for the next offline visit.
  await transfer(cache, needed, signal, () => {})
  const complete = await keys()
  const keep = new Set(files.map(fileKey))
  if (files.some(file => !complete.has(fileKey(file)))) return
  await cache.put(shellKey, Response.json(files))
  if (navigator.locks) {
    for (const key of complete) if (key !== shellKey && !keep.has(key)) await cache.delete(key)
  }
}

async function refresh(worker: string) {
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), 90_000)
  try {
    const run = () => prepare(worker,controller.signal)
    if (navigator.locks) await navigator.locks.request(shellName, {ifAvailable:true}, lock => lock && run())
    else await run()
  } finally { clearTimeout(timer) }
}

// Never register from the portable build, an embedded player or a saved
// bookmark. A normal visit retries an interrupted refresh without a prompt.
if (window === window.top && location.protocol !== 'file:' && window.isSecureContext) {
  installation(window)
  const worker = document.getElementById('learning-shell')?.dataset['worker']
  if (worker && 'serviceWorker' in navigator && 'caches' in window &&
      !new URLSearchParams(location.search).has('travel')) {
    window.addEventListener('load', () => {
      void refresh(worker).catch(() => { /* Storage is optional for online study. */ })
    }, {once:true})
  }
}
