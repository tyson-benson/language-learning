import {useDashboard} from './navigation.ts'
export {courseLink} from './navigation.ts'
export {openGuestStore} from './guest-store.ts'
export {guestLanguage} from './profile/model.ts'
import type * as Learner from './learner/panel.ts'
import {aobane, type AobaneController} from './aobane/adapter.ts'
import type {PlayerPage} from './player/model.ts'
import type * as Player from './player/player.ts'
import type {Page} from './pages.ts'
import type {DashboardView} from './studio.ts'
import type * as Dashboard from './shell.ts'
import type {DialogModel} from './controls.ts'
import type {Navigation, Status} from './frame.ts'
import type * as Practice from './practice/practice.ts'
import type * as Study from './study.ts'
import type * as Shelf from './shelf/shelf.ts'
import type * as Reader from './reader/mount.ts'
import type {ReaderApi} from './reader/reader.ts'

declare const LearningShelf: typeof Shelf
declare const LearningLearner: typeof Learner
declare const LearningIdentity: typeof import('./identity/browser.ts')
declare const LearningReader: typeof Reader
declare const LearningDashboard: typeof Dashboard
declare const LearningPractice: typeof Practice
declare const LearningPlayer: typeof Player
declare const LearningStudy: typeof Study
type Shell = Awaited<ReturnType<typeof Dashboard.mount>>
type Screen = 'dashboard' | 'player' | 'study' | 'practice' | 'reader'
type Bundle = Screen | 'shelf' | 'learner' | 'identity'
const tag = document.currentScript as HTMLScriptElement
export const revision = tag.dataset['revision']
const scripts = new Map<Bundle, Promise<void>>()
const loaded = new Set<Bundle>()

function load(name: Bundle) {
  let pending = scripts.get(name)
  if (!pending) {
    const script = document.createElement('script')
    script.src = tag.dataset[name]!
    pending = new Promise<void>((resolve, reject) => {
      script.onload = () => { loaded.add(name); resolve() }
      script.onerror = () => {
        scripts.delete(name)
        reject(Error(name + ' unavailable'))
      }
      document.head.append(script)
    })
    scripts.set(name, pending)
  }
  return pending
}

// Fetch the hosted dashboard alongside course data. Classic and offline
// visits can still open the course without downloading Angular.
const initialDashboard = useDashboard(location.search, location.protocol)
if (initialDashboard) void load('dashboard').catch(() => {})

export function connect(controller: AobaneController, currentPage: () => Page) {
  let enabled = initialDashboard
  const host = document.createElement('learning-dashboard')
  let pending: Promise<Shell> | undefined
  let live: Shell | undefined
  let timer: number | undefined
  let loadTimer: number | undefined
  let player: ReturnType<typeof Player.mount> | undefined
  let generation = 0
  let feature: HTMLElement | undefined
  let child: DashboardView | undefined
  let practice: ReturnType<typeof Practice.mount> | undefined
  let frame: ReturnType<typeof Dashboard.mountFrame> | undefined
  let navigation: {state: Navigation; classic(): void} | undefined
  let status: {state: Status; classic(): void} | undefined

  // The frame persists through route changes. Keep the cold-start buttons
  // usable, and never detach the opener while a native dialog owns focus.
  function syncFrame() {
    const shell = enabled ? live : undefined
    if (!navigation || !status || Boolean(frame) === Boolean(shell)) return
    const dialog = document.querySelector('dialog[open]')
    if (dialog) {
      dialog.addEventListener('close', syncFrame, {once:true})
      return
    }
    if (shell) {
      try {
        frame = LearningDashboard.mountFrame(shell.app, controller, navigation.state, status.state)
      } catch (error) {
        // The original controls are still usable if a region failed to mount.
        console.error(error)
      }
    } else {
      frame?.destroy()
      frame = undefined
      navigation.classic()
      status.classic()
    }
  }
  function showNavigation(state: Navigation, classic: () => void) {
    navigation = {state, classic}
    if (frame) frame.navigate(state)
    else classic()
  }
  function showStatus(state: Status, classic: () => void) {
    status = {state, classic}
    if (frame) frame.report(state)
    else classic()
  }
  function openDialog(dialog: HTMLDialogElement, model: DialogModel) {
    if (!enabled || !live) return
    try {
      return LearningDashboard.mountDialog(live.app, dialog, model)
    } catch (error) {
      console.error(error)
      return undefined
    }
  }
  function openWordCard(host: HTMLElement, practice: boolean) {
    if (!enabled || !live) return
    return LearningDashboard.mountWordCard(live.app, host, practice)
  }

  function application() {
    return live ?? (pending ??= load('dashboard')
      .then(() => LearningDashboard.mount(host, aobane(controller), read))
      .then(view => {
        live = view
        syncFrame()
        return view
      })
      .finally(() => { pending = undefined }))
  }

  async function openLearner(panel: Learner.Panel, context: Learner.Context) {
    const dialog = document.createElement('dialog')
    dialog.className = 'learner-dialog'
    dialog.setAttribute('aria-label', panel === 'profile' ? 'Learner profile' : 'Restore progress')
    dialog.textContent = 'Loading…'
    document.body.append(dialog)
    dialog.showModal()
    let destroy: (() => void) | undefined
    const close = () => {
      window.removeEventListener('pagehide', close)
      dialog.removeEventListener('close', close)
      destroy?.()
      dialog.remove()
    }
    dialog.addEventListener('close', close)
    window.addEventListener('pagehide', close)
    try {
      const shell = await application()
      if (!dialog.isConnected || !dialog.open) return
      await load('learner')
      if (!dialog.isConnected || !dialog.open) return
      const authenticate = panel === 'profile' && tag.dataset['identity'] && location.protocol === 'https:'
        ? async () => { await load('identity'); return LearningIdentity.prepare() } : undefined
      destroy = LearningLearner.mount(shell.app, dialog, panel, context, authenticate)
    } catch {
      if (!dialog.isConnected || !dialog.open) return
      const button = document.createElement('button')
      button.className = 'link'
      button.textContent = 'Close'
      button.onclick = () => dialog.close()
      dialog.replaceChildren('Could not load these tools. Reconnect and try again. ', button)
      button.focus()
    }
  }

  function read(): Page {
    if (!host.isConnected) return {name:'idle'}
    return currentPage()
  }

  const refresh = () => {
    if (child) child.refresh()
    else if (host.isConnected) live?.refresh()
  }
  const hide = () => {
    generation++
    window.clearTimeout(loadTimer)
    host.remove()
    practice?.destroy()
    practice = undefined
    child?.destroy()
    child = undefined
    feature?.remove()
    feature = undefined
    // Release the old lesson's listeners and word guide nodes before re-entry.
    player?.destroy()
    player = undefined
    window.clearInterval(timer)
    window.removeEventListener('online', refresh)
    window.removeEventListener('offline', refresh)
    window.removeEventListener('focus', refresh)
    window.removeEventListener('storage', refresh)
  }
  function toggle(value: boolean) {
    enabled = value
    syncFrame()
    try {
      const url = new URL(location.href)
      url.searchParams.set('view', value ? 'dashboard' : 'classic')
      history.replaceState(null, '', url)
    } catch { /* file: may reject history updates. Keep in-tab navigation usable. */ }
  }

  // One shared application. Only the latest navigation may render, start
  // playback or fall back to classic, even if an earlier download fails.
  function attach(bundle: Screen, container: HTMLElement, onFailure: () => void,
                  ready: (shell: Shell, target: HTMLElement) => void) {
    const request = ++generation
    const target = bundle === 'dashboard' ? host : document.createElement('studio-' + bundle)
    if (target !== host) feature = target
    container.replaceChildren(target)
    const fail = () => {
      if (request !== generation) return
      hide()
      toggle(false)
      onFailure()
    }
    function start() {
      if (request !== generation) return
      window.clearTimeout(loadTimer)
      try {
        ready(live!, target)
      } catch (error) {
        console.error(error)
        fail()
      }
    }
    // Synchronous when warm to retain user activation for play and recording.
    if (live && loaded.has(bundle)) return start()
    target.textContent = 'Loading…'
    // A stalled script may never emit an error. Invalidate the request on
    // fallback so a late download cannot replace the active classic page.
    loadTimer = window.setTimeout(fail, 15000)
    Promise.resolve(application())
      .then(() => request === generation && bundle !== 'dashboard' ? load(bundle) : undefined)
      .then(start, fail)
  }

  function show(container: HTMLElement, name: Exclude<Page['name'], 'idle'>, onFailure: () => void) {
    if (!enabled) return false
    if (host.isConnected || feature?.localName === 'studio-study') { refresh(); return true }
    const bundle = name === 'learn' ? 'dashboard' : 'study'
    attach(bundle, container, onFailure, (shell, target) => {
      if (bundle === 'study') child = LearningStudy.mount(shell.app, target, currentPage)
      refresh()
      window.addEventListener('online', refresh)
      window.addEventListener('offline', refresh)
      window.addEventListener('focus', refresh)
      window.addEventListener('storage', refresh)
      timer = window.setInterval(refresh, 60000)
    })
    return true
  }
  function showReader(container: HTMLElement, read: () => ReaderApi, onFailure: () => void) {
    if (!enabled) return false
    attach('reader', container, onFailure, (shell, target) => {
      child = LearningReader.mount(shell.app, target, read)
      child.refresh()
    })
    return true
  }

  // An overlay has a separate lifetime. Leave the lesson, keyboard position
  // and navigation generation alone. A failed overlay never disables a page.
  function openShelf(container: HTMLElement, ready: (view: ReturnType<typeof Shelf.mount>) => void,
                     onFailure: () => void) {
    const application = live ?? pending
    if (!enabled || !application) return false
    const target = document.createElement('studio-shelf')
    target.textContent = 'Loading…'
    container.replaceChildren(target)
    function mount(shell: Shell) {
      if (!target.isConnected) return
      try {
        ready(LearningShelf.mount(shell.app, target))
      } catch (error) {
        console.error(error)
        onFailure()
      }
    }
    if (live && loaded.has('shelf')) mount(live)
    else Promise.resolve(application)
      .then(async shell => {
        if (!target.isConnected) return
        await load('shelf')
        mount(shell)
      })
      .catch(() => { if (target.isConnected) onFailure() })
    return true
  }

  function showPractice(container: HTMLElement, page: Practice.PracticePage, ready: () => void, onFailure: () => void) {
    if (!enabled) return false
    attach('practice', container, onFailure, (shell, target) => {
      practice = LearningPractice.mount(shell.app, target, page)
      ready()
    })
    return true
  }
  // Warm the player alongside a lesson. A failed warmup is retryable and
  // never navigates. Only an explicit request may fall back to classic.
  function warmPlayer() {
    if (enabled && live) void load('player').catch(() => {})
  }
  function showPlayer(container: HTMLElement, page: PlayerPage, onFailure: () => void,
                      start: (update: Player.Update) => void) {
    if (!enabled) return false
    attach('player', container, onFailure, (shell, target) => {
      const current = player = LearningPlayer.mount(shell.app, target, page)
      start((state, boundary) => {
        if (player === current) current.update(state, boundary)
      })
    })
    return true
  }
  return {
    show, showPlayer, warmPlayer, showPractice, showReader, showNavigation, showStatus, openDialog, openWordCard,
    openShelf, openLearner, hide, toggle, refresh,
    get renderRecording() { return practice?.renderRecording },
    get highlightClip() { return player?.highlight ?? practice?.highlight },
    get reading() { return feature?.localName === 'studio-reader' },
    get enabled() { return enabled },
    get visible() { return host.isConnected || feature?.localName === 'studio-study' }
  }
}
