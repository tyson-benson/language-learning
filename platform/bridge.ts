export {resolveCourseLink, resolveTrack} from './aobane/routes.ts'
export {courseLink} from './navigation.ts'
export {observePractice} from './practice-clock.ts'
export {openGuestStore} from './guest-store.ts'
export {guestLanguage} from './profile/model.ts'
import type * as Guide from './shared/word-guide.ts'
import type * as Learner from './learner/panel.ts'
import {aobane, type AobaneController} from './aobane/adapter.ts'
import type {PlayerPage} from './player/model.ts'
import type * as Player from './player/player.ts'
import type {Page} from './pages.ts'
import type {DashboardView, StudyTool} from './studio.ts'
import {capture} from './dictionary/capture.ts'
import type {Encounter} from './dictionary/contract.ts'
import {observeLesson} from './insights/listening.ts'
import {studyPreferences} from './evidence.ts'
import type * as Dashboard from './shell.ts'
import type {DialogModel} from './controls.ts'
import type {Navigation, Status} from './frame.ts'
import type * as Practice from './practice/practice.ts'
import type * as Study from './study.ts'
import type * as Shelf from './shelf/shelf.ts'
import type * as Reader from './reader/mount.ts'
import type {ReaderApi} from './reader/reader.ts'

declare const LearningCast: typeof import('./cast/cast.ts')
declare const LearningTravel: typeof import('./travel/panel.ts')
declare const LearningDictionary: typeof import('./dictionary/mount.ts')
declare const LearningInsights: typeof import('./insights/insights.ts')
declare const LearningMilestones: typeof import('./insights/milestones.ts')
declare const LearningTools: typeof import('./tools.ts')
declare const LearningGuide: typeof Guide
declare const LearningShelf: typeof Shelf
declare const LearningLearner: typeof Learner
declare const LearningVerification: typeof import('./learner/verification.ts')
declare const LearningIdentity: typeof import('./identity/browser.ts') | typeof import('./identity/demo.ts')
declare const LearningReader: typeof Reader
declare const LearningDashboard: typeof Dashboard
declare const LearningPractice: typeof Practice
declare const LearningPlayer: typeof Player
declare const LearningStudy: typeof Study

type Shell = Awaited<ReturnType<typeof Dashboard.start>>
type Screen = 'dashboard' | 'player' | 'study' | 'practice' | 'reader'
type Bundle = Screen | 'cast' | 'dictionary' | 'insights' | 'milestones' | 'travel' | 'tools' | 'guide' | 'shelf' | 'learner' | 'verification' | 'identity'
const tag = document.currentScript as HTMLScriptElement
export const revision = tag.dataset['revision']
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
    case 'cast': return typeof LearningCast !== 'undefined' && typeof LearningCast.mount === 'function'
    case 'travel': return typeof LearningTravel !== 'undefined' && typeof LearningTravel.mount === 'function'
    case 'dictionary': return typeof LearningDictionary !== 'undefined' && typeof LearningDictionary.mount === 'function'
    case 'insights': return typeof LearningInsights !== 'undefined' && typeof LearningInsights.mount === 'function'
    case 'milestones': return typeof LearningMilestones !== 'undefined' && typeof LearningMilestones.studyMilestones === 'function'
    case 'tools': return typeof LearningTools !== 'undefined' && typeof LearningTools.mount === 'function'
    case 'guide': return typeof LearningGuide !== 'undefined' && typeof LearningGuide.mount === 'function'
    case 'shelf': return typeof LearningShelf !== 'undefined' && typeof LearningShelf.mount === 'function'
    case 'learner': return typeof LearningLearner !== 'undefined' && typeof LearningLearner.mount === 'function'
    case 'verification': return typeof LearningVerification !== 'undefined' &&
      typeof LearningVerification.inspectProgress === 'function' &&
      typeof LearningVerification.InvalidProgress === 'function' &&
      typeof LearningVerification.previewGuest === 'function'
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
// root never starts the course or writes progress.
export async function prepare() {
  await load('dashboard')
  return async () => { live = await LearningDashboard.start() }
}

function downloadJson(name: string, json: string) {
  const url = URL.createObjectURL(new Blob([json], {type:'application/json'}))
  try {
    const link = document.createElement('a')
    link.href = url
    link.download = name + '-' + new Date().toISOString().slice(0,10) + '.json'
    link.click()
  } finally { setTimeout(() => URL.revokeObjectURL(url), 30000) }
}

export function connect(controller: AobaneController, currentPage: () => Page) {
  if (!live) throw Error('Missing Angular root')
  const root = live
  const studio = aobane(controller)
  const account = tag.hasAttribute('data-account-study')
  if (account && controller.guestTools) throw Error('Unexpected guest tools in account study')
  if (account && controller.accountTools) {
    studio.progress.downloadJson = downloadJson
    studio.progress.openTool = tool=>{ if (tool!=='conversation') openTool(tool) }
  } else if (controller.guestTools) {
    studio.progress.downloadJson = downloadJson
    studio.progress.preferences = () => studyPreferences(studio.reader.course.language)
    studio.progress.openTool = openTool
  }
  // A saved account lesson stays inside its authenticated frame. Never
  // follow a local guest link or give the account a guest store.
  if (tag.dataset['worker'] && !tag.dataset['identity'] && (account || controller.guestTools) &&
      location.protocol !== 'file:' && window.isSecureContext) {
    studio.progress.downloads = () => void showPanel('travel', 'Downloads',
      dialog => LearningTravel.mount(root.app, dialog, account ? id => controller.openLesson(false,id) : undefined))
  }
  studio.openCast = () => void showPanel('cast', 'Meet the cast',
    dialog => LearningCast.mount(root.app, dialog, studio, controller))
  root.connect(controller, studio)
  let timer: number | undefined
  let player: ReturnType<typeof Player.mount> | undefined
  let generation = 0
  let feature: HTMLElement | undefined
  let screen: Screen | undefined
  let child: DashboardView | undefined
  let practice: ReturnType<typeof Practice.mount> | undefined
  let clearMessage: (() => void) | undefined

  function showNavigation(state: Navigation) {
    root.navigate(state)
  }
  function showStatus(state: Status) {
    root.report(state)
  }
  function openDialog(dialog: HTMLDialogElement, model: DialogModel) {
    return LearningDashboard.mountDialog(root.app, dialog, model)
  }
  function openWordGuide(host: HTMLElement, adapter: Guide.GuideAdapter) {
    return LearningGuide.mount(root.app, host, player?.guide ?? practice?.guide, adapter)
  }
  function openShelfDialog(model: import('./shelf-dialog.ts').ShelfDialogModel) {
    return LearningDashboard.mountShelfDialog(root.app, model)
  }

  function openTool(tool: StudyTool) {
    const title = {plan:'Today’s plan', dictionary:'My words', conversation:'Conversations', insights:'Study insights'}[tool]
    const extra: Bundle[] = tool === 'insights' ? ['insights','milestones'] : tool === 'dictionary' ? ['dictionary'] : []
    void showPanel('tools', title, dialog => LearningTools.mount(root.app, dialog, studio, tool, title,
      tool === 'insights' ? LearningInsights.mount : tool === 'dictionary' ? LearningDictionary.mount : undefined), extra)
  }

  function openLearner(panel: Learner.Panel, context: Learner.Context, autoStudy = false) {
    return showPanel('learner', panel === 'profile' ? 'Learner profile' : 'Restore progress', dialog => {
      if (autoStudy) dialog.dataset['autoStudy'] = ''
      const authenticate = panel === 'profile' && tag.dataset['identity'] && location.protocol === 'https:'
        ? async () => { await load('identity'); return LearningIdentity.prepare() } : undefined
      const verify = async () => { await load('verification'); return LearningVerification }
      return LearningLearner.mount(root.app, dialog, panel, context, verify, authenticate)
    })
  }

  async function showPanel(bundle: 'learner' | 'tools' | 'travel' | 'cast', title: string, mount: (dialog: HTMLDialogElement) => () => void, extra: Bundle[] = []) {
    const dialog = document.createElement('dialog')
    dialog.className = 'learner-dialog'
    if (bundle === 'tools') dialog.classList.add('study-dialog')
    if (bundle === 'cast') dialog.classList.add('cast-dialog')
    if (bundle === 'travel') dialog.classList.add('travel-dialog')
    dialog.setAttribute('aria-label', title)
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
      await Promise.all([bundle, ...extra].map(load))
      if (!dialog.isConnected || !dialog.open) return
      destroy = mount(dialog)
    } catch {
      if (!dialog.isConnected || !dialog.open) return
      const button = document.createElement('button')
      button.className = 'link'
      button.textContent = 'Close'
      button.addEventListener('click', () => dialog.close())
      dialog.replaceChildren('Could not load these tools. Reconnect and try again. ', button)
      button.focus()
    }
  }

  function message(container: HTMLElement, text: string, controls?: {id: string; retry(): void; back(): void}) {
    clearMessage?.()
    const host = document.createElement('studio-message')
    container.replaceChildren(host)
    clearMessage = LearningDashboard.mountMessage(root.app, host, {text, controls})
    if (controls && !document.querySelector('dialog[open]')) host.querySelector('button')?.focus()
  }
  function showLoading(container: HTMLElement, text: string) {
    message(container, text)
  }
  function showFailure(container: HTMLElement, text: string, retry: () => void, back: () => void, id: string) {
    message(container, text, {id, retry, back})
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

  // Download the shared word controls only for an exercise or listening page.
  // Warm navigation must remain synchronous for the browser's user gesture.
  function dependencies(bundle: Screen): Bundle[] {
    return bundle === 'player' || bundle === 'practice' ? [bundle, 'guide'] : [bundle]
  }

  // Retry only the requested feature. Preserve the already resolved lesson,
  // turn and reference, with no second navigation or progress decision.
  function attach(bundle: Screen, container: HTMLElement, ready: (shell: Shell, target: HTMLElement) => void) {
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
        ready(root, target)
      } catch (error) {
        console.error(error)
        fail()
      }
    }
    // Preserve the original tap for audio when a bundle is already warm.
    const required = dependencies(bundle)
    if (required.every(name => loaded.has(name))) start()
    else {
      showLoading(target, 'Loading…')
      void Promise.all(required.map(load)).then(start, fail)
    }
  }

  function show(container: HTMLElement, name: Exclude<Page['name'], 'idle'>) {
    if (child && (screen === 'dashboard' || screen === 'study')) {
      refresh()
      return
    }
    const bundle = name === 'learn' ? 'dashboard' : 'study'
    attach(bundle, container, (shell, target) => {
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
    attach('reader', container, (shell, target) => {
      child = LearningReader.mount(shell.app, target, read)
      child.refresh()
    })
  }

  // An overlay never navigates. A detached dialog cannot claim a late bundle.
  function openShelf(container: HTMLElement, ready: (view: ReturnType<typeof Shelf.mount>) => void,
                     onFailure: () => void) {
    const target = document.createElement('studio-shelf')
    target.textContent = 'Loading…'
    container.replaceChildren(target)
    function mount() {
      if (!target.isConnected) return
      try {
        ready(LearningShelf.mount(root.app, target))
      } catch (error) {
        console.error(error)
        onFailure()
      }
    }
    if (loaded.has('shelf')) mount()
    else void load('shelf').then(mount, () => { if (target.isConnected) onFailure() })
  }
  function showPractice(container: HTMLElement, page: Practice.PracticePage, ready: (ui: Practice.Activation) => void) {
    attach('practice', container, (shell, target) => {
      practice = LearningPractice.mount(shell.app, target, page)
      ready(practice.activation())
    })
  }
  function checkDownload(id: string, open: () => void) {
    if (!account || !studio.progress.downloads ||
        (navigator.onLine && !window.frameElement?.hasAttribute('data-offline'))) return false
    const request = generation
    void load('travel').then(() => LearningTravel.available(id)).catch(() => false).then(ready => {
      if (generation !== request || !window.frameElement?.isConnected) return
      if (ready) open()
      else {
        controller.go('learn')
        studio.progress.downloads?.()
      }
    })
    return true
  }
  function warmPlayer() {
    void Promise.all(dependencies('player').map(load)).catch(() => {})
  }
  function showPlayer(container: HTMLElement, page: PlayerPage, start: (update: Player.Update) => void) {
    attach('player', container, (shell, target) => {
      const current = player = LearningPlayer.mount(shell.app, target, page)
      start((state, boundary, playhead) => {
        if (player === current) current.update(state, boundary, playhead)
      })
    })
  }
  return {
    show, showPlayer, warmPlayer, checkDownload, showPractice, showReader, showNavigation, showStatus,
    showLoading, showFailure, openDialog, openWordGuide, openShelfDialog, openShelf, openLearner, hide, refresh,
    observeLesson: controller.guestTools || controller.accountTools ? observeLesson : undefined,
    saveWord: controller.guestTools || controller.accountTools ? (language: string, entry: Encounter) =>
      capture(account ? controller.accountTools!.words : localStorage, language, entry) : undefined,
    get renderRecording() { return practice?.renderRecording },
    get reading() { return screen === 'reader' },
    get visible() { return screen === 'dashboard' || screen === 'study' }
  }
}
