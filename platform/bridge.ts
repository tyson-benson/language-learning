// The only entry used by classic scripts. The much larger Angular runtime
// loads only on the opt-in screens, including direct audio links.
// A classic script also works in extracted ZIPs.
export {openGuestStore} from './guest-store.ts'
import {aobane, type AobaneController} from './aobane/adapter.ts'
import type {PlayerPage, PlayerState} from './player/model.ts'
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
  let player: PlayerPage | undefined
  let generation = 0

  function read(): Page {
    if (!host.isConnected) return {name:'idle'}
    return player ?? currentPage()
  }

  const refresh = () => {
    if (host.isConnected && !player) live?.refresh()
  }
  const hide = () => {
    generation++
    host.remove()
    // Release the old lesson's listeners and word guide nodes before re-entry.
    if (player) {
      player = undefined
      live?.refresh(true)
    }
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
  function attach(container: HTMLElement, onFailure: () => void, ready: () => void) {
    const request = ++generation
    container.replaceChildren(host)
    if (live) return ready()
    host.textContent = 'Loading…'
    pending ??= loadDashboard()
      .then(() => LearningDashboard.mount(host, aobane(controller), read))
      .then(view => live = view)
      .finally(() => { pending = undefined })
    pending.then(() => {
      if (request === generation) ready()
    }, () => {
      loading = undefined
      if (request !== generation) return
      hide()
      toggle(false)
      onFailure()
    })
  }
  function show(container: HTMLElement, onFailure: () => void) {
    if (!enabled) return false
    if (host.isConnected) { refresh(); return true }
    attach(container, onFailure, () => {
      refresh()
      window.addEventListener('online', refresh)
      window.addEventListener('offline', refresh)
      window.addEventListener('focus', refresh)
      window.addEventListener('storage', refresh)
      timer = window.setInterval(refresh, 60000)
    })
    return true
  }
  function showPlayer(container: HTMLElement, page: PlayerPage, onFailure: () => void,
                      start: (update: (state: PlayerState) => void) => void) {
    if (!enabled) return false
    player = page
    attach(container, onFailure, () => {
      // Keep the original play gesture when Angular is already loaded. The
      // playlist needs its stage, seek bar and transcript before it can start.
      live!.refresh(true)
      start(state => {
        if (player?.api !== page.api) return
        player = {...page, state}
        live!.refresh(true)
      })
    })
    return true
  }
  return {
    show, showPlayer, hide, toggle, refresh,
    get enabled() { return enabled },
    get visible() { return host.isConnected }
  }
}
