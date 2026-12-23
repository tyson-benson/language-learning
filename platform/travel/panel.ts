import {Component, Injector, afterNextRender, inject, signal, type ApplicationRef, type OnDestroy} from '@angular/core'
import {attachFeature} from '../shared/feature.ts'
import {lessons, type Lesson, type Manifest} from './contract.ts'
import {estimate, install, loadManifest, readTravel, remove} from './store.ts'

const titles: Record<Lesson,string> = {'meet-ren':'Meet Ren', 'badge-mix-up':'The badge mix-up'}
type Selection = Lesson | 'all'
type Action = 'Download' | 'Download all' | 'Update' | 'Resume' | 'Repair'
type Offer = {action: Action; title: string; packs: Lesson[]; bytes: number; tooLarge: boolean}
type Inventory = Awaited<ReturnType<typeof readTravel>>

async function choices(state: Inventory, manifest?: Manifest) {
  const {current, pending, missing, available} = state
  const offer = async (action: Action, title: string, packs: Lesson[]): Promise<Offer | undefined> => {
    if (!manifest) return
    const bytes = await estimate(manifest, packs, state.invalid)
    return {action, title, packs, bytes, tooLarge: available !== null && bytes > available}
  }
  // An interrupted update still has a working edition. Keep it available until
  // the whole replacement has passed verification.
  let primary: Offer | undefined
  if (pending) primary = await offer('Resume', 'Download paused', pending.packs)
  else if (current && missing.length) primary = await offer('Repair', 'Missing or damaged files', current.packs)
  else if (current && manifest &&
      (current.manifest.revision !== manifest.revision || current.manifest.worker !== manifest.worker))
    primary = await offer('Update', 'Update available', current.packs)
  else if (current?.packs.length !== lessons.length)
    primary = await offer('Download all', 'All published lessons', lessons)
  const rows = await Promise.all(lessons.map(async id => {
    const saved = current?.packs.includes(id)
    const paused = pending?.packs.includes(id)
    const damaged = missing.includes(id)
    const download = !saved && primary?.action === 'Download all' ? await offer('Download', titles[id], [id]) : undefined
    return {id, title:titles[id], download, removable:saved || paused, ready:saved && !damaged,
      status:damaged ? 'Needs repair' : saved ? 'Ready offline' : paused ? 'Paused' : 'Not downloaded'}
  }))
  return {available, primary, rows, installed:!!current, ready:rows.some(row => row.ready),
    damaged:!!missing.length, stored:state.stored, limited:primary?.tooLarge || rows.some(row => row.download?.tooLarge)}
}

function failure(error: unknown, fallback: string) {
  switch ((error as Error)?.name) {
    case 'QuotaExceededError': return 'Not enough storage. Free space on this device and try again.'
    case 'InvalidStateError': return 'Another tab is managing downloads. Wait for it to finish and try again.'
    case 'DataError': return 'A file failed verification. Check your connection and try again.'
    case 'SecurityError': return 'Allow site storage in this browser and try again.'
    default: return fallback
  }
}

@Component({
  selector:'travel-panel',
  templateUrl:'./panel.html',
  styleUrl:'./panel.css'
})
class TravelPanel implements OnDestroy {
  dialog!: HTMLDialogElement
  play?: (id: Lesson) => void
  readonly supported = 'serviceWorker' in navigator && 'caches' in globalThis && !!globalThis.crypto?.subtle &&
    typeof globalThis.Response?.json === 'function' && typeof globalThis.AbortSignal?.prototype.throwIfAborted === 'function'
  readonly library = signal<Awaited<ReturnType<typeof choices>> | undefined>(undefined)
  readonly busy = signal('')
  readonly notice = signal('')
  readonly error = signal('')
  readonly progress = signal<{title:string; done:number; total:number} | undefined>(undefined)
  readonly confirming = signal<Selection | undefined>(undefined)
  readonly titles = titles
  private readonly injector = inject(Injector)
  private manifest?: Manifest
  private task?: AbortController
  private closed = false

  size(bytes: number) {
    if (bytes < 1000) return bytes + ' B'
    if (bytes < 1e6) return (bytes / 1e3).toFixed(1) + ' KB'
    if (bytes < 1e9) return (bytes / 1e6).toFixed(1) + ' MB'
    return (bytes / 1e9).toFixed(1) + ' GB'
  }

  private async fetchManifest() {
    const controller = this.task = new AbortController()
    const timeout = setTimeout(() => controller.abort(), 10000)
    try { return await loadManifest(controller.signal) }
    catch (error) {
      this.error.set(failure(error, this.play && (!navigator.onLine || window.frameElement?.hasAttribute('data-offline'))
        ? 'Offline. Open a ready lesson below or reconnect to download another.'
        : 'Reconnect to check for downloads and updates.'))
      return undefined
    } finally { clearTimeout(timeout) }
  }

  async refresh(verify = false, reload = true) {
    if (!this.supported || this.closed) return
    this.busy.set(verify ? 'Verifying downloads…' : 'Checking downloads…')
    if (reload) {
      this.error.set('')
      this.notice.set('')
    }
    try {
      // Recheck known damage on retry, even when the file is present but corrupt.
      const [state, manifest] = await Promise.all([
        readTravel(verify || this.library()?.damaged), reload ? this.fetchManifest() : this.manifest
      ])
      if (this.closed) return
      this.manifest = manifest
      this.library.set(await choices(state, manifest))
      if (verify) this.notice.set(state.missing.length ? 'Some files need repair.' : 'Downloads verified.')
      if (!manifest && !this.error()) this.error.set('Reconnect to check for downloads and updates.')
    } catch (error) {
      this.library.set(undefined)
      this.error.set(failure(error, 'Cannot check downloads. Allow site storage and try again.'))
    } finally { this.busy.set('') }
  }

  async download(offer: Offer) {
    if (!this.manifest || this.busy() || offer.tooLarge) return
    const controller = this.task = new AbortController()
    this.error.set('')
    this.notice.set('')
    this.busy.set('Preparing download…')
    const title = offer.packs.length === lessons.length ? 'All published lessons' : titles[offer.packs[0]!]
    try {
      await install(this.manifest, offer.packs, controller.signal, (done, total) => {
        if (controller.signal.aborted) return
        // The first progress event means the resumable record is on disk.
        if (!this.progress()) this.focus('[data-pause]')
        this.busy.set(total > done ? 'Downloading…' : 'Verifying downloads…')
        this.progress.set({title, done, total})
      })
      this.notice.set('Download complete.')
    } catch (error) {
      if (controller.signal.aborted) this.notice.set('Resume when you’re ready.')
      else this.error.set(failure(error, 'Download interrupted. Check your connection and try again.'))
    } finally {
      this.progress.set(undefined)
      await this.refresh(false, false)
    }
  }

  pause() {
    this.busy.set('Pausing…')
    this.task?.abort()
  }

  confirm(selection?: Selection) {
    const previous = this.confirming()
    this.confirming.set(selection)
    this.focus(selection ? '[data-cancel]' : '[data-remove="' + previous + '"]')
  }

  private focus(selector: string) {
    afterNextRender(() => this.dialog.querySelector<HTMLButtonElement>(selector)?.focus(), {injector:this.injector})
  }

  async remove(selection: Selection) {
    this.confirming.set(undefined)
    this.error.set('')
    this.notice.set('')
    this.busy.set('Removing downloads…')
    try {
      await remove(selection === 'all' ? undefined : selection)
      this.notice.set(selection === 'all' ? 'Downloads removed.' : 'Download removed.')
    } catch (error) {
      this.error.set(failure(error, 'Could not remove the download. Check browser storage and try again.'))
    }
    await this.refresh(false, false)
  }

  ngOnDestroy() {
    this.closed = true
    this.task?.abort()
  }
}

// Check the active edition before opening an offline account bookmark.
// Short dialogues are shared across all packs.
export async function available(id: string) {
  const pack = lessons.find(item => item === id)
  const {current,missing} = await readTravel()
  return !!current && (!pack || current.packs.includes(pack) && !missing.includes(pack))
}

export function mount(app: ApplicationRef, dialog: HTMLDialogElement, play?: (id: Lesson) => void): () => void {
  const host = document.createElement('travel-panel')
  dialog.replaceChildren(host)
  const view = attachFeature(app, host, TravelPanel)
  try {
    view.instance.dialog = dialog
    view.instance.play = play
    void view.instance.refresh()
    view.changeDetectorRef.detectChanges()
    host.querySelector('button')?.focus()
    return () => view.destroy()
  } catch (error) {
    view.destroy()
    throw error
  }
}
