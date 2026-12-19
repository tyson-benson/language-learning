// The only entry used by classic scripts. The much larger Angular runtime
// stays off the lesson and classic entry paths until a learner opens one
// of the migrated screens. A classic script also works in extracted ZIPs.
export {openGuestStore} from './guest-store.ts'
import {aobane, type AobaneController} from './aobane/adapter.ts'
import type {Page} from './pages.ts'
import type {DashboardView, Mount} from './studio.ts'

declare const LearningDashboard: { mount: Mount }
const tag = document.currentScript as HTMLScriptElement
export const revision = tag.dataset['revision']
let loading: Promise<void> | undefined

function loadDashboard() {
  if (!loading) {
    const script = document.createElement('script')
    script.src = tag.dataset['dashboard']!
    loading = new Promise<void>((resolve, reject) => {
      script.onload = () => resolve()
      script.onerror = () => reject(Error('Dashboard unavailable'))
      document.head.append(script)
    })
  }
  return loading
}

export function connect(controller: AobaneController, currentPage: () => Page) {
  let enabled = new URLSearchParams(location.search).get('view') === 'dashboard'
  const host = document.createElement('learning-dashboard')
  let pending: Promise<DashboardView> | undefined
  let live: DashboardView | undefined
  let timer: number | undefined
  let fallback: () => void

  const refresh = () => {
    if (host.isConnected) live?.refresh()
  }
  const hide = () => {
    host.remove()
    window.clearInterval(timer)
    window.removeEventListener('online', refresh)
    window.removeEventListener('offline', refresh)
    window.removeEventListener('focus', refresh)
    window.removeEventListener('storage', refresh)
  }
  function toggle(value: boolean) {
    enabled = value
    // A file: document may reject history updates. Keep in-tab navigation usable.
    try {
      const url = new URL(location.href)
      url.searchParams.set('view', value ? 'dashboard' : 'classic')
      history.replaceState(null, '', url)
    } catch { /* in-memory setting */ }
  }
  function show(container: HTMLElement, onFailure: () => void) {
    if (!enabled) return false
    fallback = onFailure
    if (host.isConnected) { refresh(); return true }
    container.replaceChildren(host)
    const ready = () => {
      if (!host.isConnected) return
      refresh()
      window.addEventListener('online', refresh)
      window.addEventListener('offline', refresh)
      window.addEventListener('focus', refresh)
      window.addEventListener('storage', refresh)
      timer = window.setInterval(refresh, 60000)
    }
    if (live) ready()
    else {
      host.textContent = 'Loading…'
      if (pending) return true
      pending = loadDashboard().then(() => LearningDashboard.mount(host, aobane(controller), currentPage))
      const request = pending
      request.then(view => {
        live = view
        if (pending !== request) return
        pending = undefined
        ready()
      }, () => {
        if (pending !== request) return
        pending = undefined
        loading = undefined
        if (!host.isConnected) return
        hide()
        toggle(false)
        fallback()
      })
    }
    return true
  }
  return {show, hide, toggle, refresh, get visible() { return host.isConnected }}
}
