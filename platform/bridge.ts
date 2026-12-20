import {useDashboard} from './navigation.ts'
export {resolveCourseLink, resolveTrack} from './aobane/routes.ts'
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

type Shell = Awaited<ReturnType<typeof Dashboard.start>>
type Screen = 'dashboard' | 'player' | 'study' | 'practice' | 'reader'
type Bundle = Screen | 'shelf' | 'learner' | 'identity'
const tag = document.currentScript as HTMLScriptElement
export const revision = tag.dataset['revision']
export const enabled = useDashboard(location.search, location.protocol)
const scripts = new Map<Bundle, Promise<void>>()
const loaded = new Set<Bundle>()
let live: Shell | undefined

// An empty 200 response fires load too. Only cache a runnable entry point.
function available(name: Bundle) {
  switch (name) {
    case 'dashboard': return typeof LearningDashboard !== 'undefined' && typeof LearningDashboard.start === 'function'
    case 'study': return typeof LearningStudy !== 'undefined' && typeof LearningStudy.mount === 'function'
    case 'reader': return typeof LearningReader !== 'undefined' && typeof LearningReader.mount === 'function'
    case 'player': return typeof LearningPlayer !== 'undefined' && typeof LearningPlayer.mount === 'function'
    case 'practice': return typeof LearningPractice !== 'undefined' && typeof LearningPractice.mount === 'function'
    case 'shelf': return typeof LearningShelf !== 'undefined' && typeof LearningShelf.mount === 'function'
    case 'learner': return typeof LearningLearner !== 'undefined' && typeof LearningLearner.mount === 'function'
    case 'identity': return typeof LearningIdentity !== 'undefined' && typeof LearningIdentity.prepare === 'function'
  }
}

// Preloads and visits share one request, including its deadline. Reject the
// original request permanently on timeout, even if the browser finishes it later.
function load(name: Bundle) {
  const shared = scripts.get(name)
  if (shared) return shared
  const script = document.createElement('script')
  const pending = new Promise<void>((resolve, reject) => {
    const finish = (ok: boolean) => {
      window.clearTimeout(timer)
      script.onload = script.onerror = null
      script.remove()
      if (ok) {
        loaded.add(name)
        resolve()
      } else {
        scripts.delete(name)
        reject(Error(name + ' unavailable'))
      }
    }
    const timer = window.setTimeout(() => finish(false), 15000)
    script.onload = () => finish(available(name))
    script.onerror = () => finish(false)
    script.src = tag.dataset[name]!
    document.head.append(script)
  })
  scripts.set(name, pending)
  return pending
}

// boot.js waits for this before evaluating the course entry point. A failed
// root never starts the course, binds classic listeners or writes progress.
export async function prepare() {
  if (!enabled) return
  await load('dashboard')
  return async () => { live = await LearningDashboard.start() }
}

export function connect(controller: AobaneController, currentPage: () => Page) {
  const root = live
  if (enabled && !root) throw Error('Missing Angular root')
  root?.connect(controller, aobane(controller))
  let timer: number | undefined
  let player: ReturnType<typeof Player.mount> | undefined
  let generation = 0
  let feature: HTMLElement | undefined
  let screen: Screen | undefined
  let child: DashboardView | undefined
  let practice: ReturnType<typeof Practice.mount> | undefined
  let clearMessage: (() => void) | undefined
  let tools: ReturnType<typeof Dashboard.application> | undefined

  function showNavigation(state: Navigation, classic: () => void) {
    if (root) root.navigate(state)
    else classic()
  }
  function showStatus(state: Status, classic: () => void) {
    if (root) root.report(state)
    else classic()
  }
  function openDialog(dialog: HTMLDialogElement, model: DialogModel) {
    return root && LearningDashboard.mountDialog(root.app, dialog, model)
  }
  function openWordCard(host: HTMLElement, practice: boolean) {
    return root && LearningDashboard.mountWordCard(root.app, host, practice)
  }
  function openShelfDialog(model: import('./shelf-dialog.ts').ShelfDialogModel) {
    return root && LearningDashboard.mountShelfDialog(root.app, model)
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
      if (!root) await load('dashboard')
      const app = root?.app ?? await (tools ??= LearningDashboard.application(() => aobane(controller)))
      if (!dialog.isConnected || !dialog.open) return
      await load('learner')
      if (!dialog.isConnected || !dialog.open) return
      const authenticate = panel === 'profile' && tag.dataset['identity'] && location.protocol === 'https:'
        ? async () => { await load('identity'); return LearningIdentity.prepare() } : undefined
      destroy = LearningLearner.mount(app, dialog, panel, context, authenticate)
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


  function message(container: HTMLElement, text: string, controls?: {id: string; retry(): void; back(): void}) {
    if (!root) return false
    clearMessage?.()
    const host = document.createElement('studio-message')
    container.replaceChildren(host)
    clearMessage = LearningDashboard.mountMessage(root.app, host, {text, controls})
    if (controls && !document.querySelector('dialog[open]')) host.querySelector('button')?.focus()
    return true
  }
  function showLoading(container: HTMLElement, text: string) {
    return message(container, text)
  }
  function showFailure(container: HTMLElement, text: string, retry: () => void, back: () => void, id: string) {
    return message(container, text, {id, retry, back})
  }

  const refresh = () => child?.refresh()
  function hide() {
    generation++
    clearMessage?.()
    clearMessage = undefined
    practice?.destroy()
    practice = undefined
    child?.destroy()
    child = undefined
    player?.destroy()
    player = undefined
    feature?.remove()
    feature = undefined
    screen = undefined
    window.clearInterval(timer)
    window.removeEventListener('online', refresh)
    window.removeEventListener('offline', refresh)
    window.removeEventListener('focus', refresh)
    window.removeEventListener('storage', refresh)
  }

  // Retry only the requested feature. Preserve the already resolved lesson,
  // turn and reference, with no second navigation or progress decision.
  function attach(bundle: Screen, container: HTMLElement, ready: (shell: Shell, target: HTMLElement) => void) {
    if (!root) return false
    const shell = root
    screen = bundle
    const request = ++generation
    const target = feature = document.createElement(bundle === 'dashboard' ? 'studio-learn' : 'studio-' + bundle)
    container.replaceChildren(target)
    function fail() {
      if (request !== generation) return
      hide()
      // Keep the destination available for a back/forward cache restoration.
      screen = bundle
      const failed = generation
      const retry = () => {
        if (failed !== generation) return
        hide()
        attach(bundle, container, ready)
      }
      showFailure(container, 'This screen could not load. Check your connection and try again.',
        retry, () => controller.go('learn'), 'retry-feature')
    }
    function start() {
      if (request !== generation) return
      clearMessage?.()
      clearMessage = undefined
      target.replaceChildren()
      try {
        ready(shell, target)
      } catch (error) {
        console.error(error)
        fail()
      }
    }
    // Preserve the original tap for audio when a bundle is already warm.
    if (loaded.has(bundle)) start()
    else {
      showLoading(target, 'Loading…')
      void load(bundle).then(start, fail)
    }
    return true
  }

  function show(container: HTMLElement, name: Exclude<Page['name'], 'idle'>) {
    if (child && (screen === 'dashboard' || screen === 'study')) {
      refresh()
      return true
    }
    const bundle = name === 'learn' ? 'dashboard' : 'study'
    return attach(bundle, container, (shell, target) => {
      child = bundle === 'study' ? LearningStudy.mount(shell.app, target, currentPage)
        : LearningDashboard.mountLearn(shell.app, target)
      refresh()
      window.addEventListener('online', refresh)
      window.addEventListener('offline', refresh)
      window.addEventListener('focus', refresh)
      window.addEventListener('storage', refresh)
      timer = window.setInterval(refresh, 60000)
    })
  }
  function showReader(container: HTMLElement, read: () => ReaderApi) {
    return attach('reader', container, (shell, target) => {
      child = LearningReader.mount(shell.app, target, read)
      child.refresh()
    })
  }

  // An overlay never navigates. A detached dialog cannot claim a late bundle.
  function openShelf(container: HTMLElement, ready: (view: ReturnType<typeof Shelf.mount>) => void,
                     onFailure: () => void) {
    if (!root) return false
    const shell = root
    const target = document.createElement('studio-shelf')
    target.textContent = 'Loading…'
    container.replaceChildren(target)
    function mount() {
      if (!target.isConnected) return
      try {
        ready(LearningShelf.mount(shell.app, target))
      } catch (error) {
        console.error(error)
        onFailure()
      }
    }
    if (loaded.has('shelf')) mount()
    else void load('shelf').then(mount, () => { if (target.isConnected) onFailure() })
    return true
  }
  function showPractice(container: HTMLElement, page: Practice.PracticePage, ready: () => void) {
    return attach('practice', container, (shell, target) => {
      practice = LearningPractice.mount(shell.app, target, page)
      ready()
    })
  }
  function warmPlayer() {
    if (root) void load('player').catch(() => {})
  }
  function showPlayer(container: HTMLElement, page: PlayerPage, start: (update: Player.Update) => void) {
    return attach('player', container, (shell, target) => {
      const current = player = LearningPlayer.mount(shell.app, target, page)
      start((state, boundary) => {
        if (player === current) current.update(state, boundary)
      })
    })
  }
  return {
    enabled, show, showPlayer, warmPlayer, showPractice, showReader, showNavigation, showStatus,
    showLoading, showFailure, openDialog, openWordCard, openShelfDialog, openShelf, openLearner, hide, refresh,
    get renderRecording() { return practice?.renderRecording },
    get highlightClip() { return player?.highlight ?? practice?.highlight },
    get reading() { return screen === 'reader' },
    get visible() { return screen === 'dashboard' || screen === 'study' }
  }
}
