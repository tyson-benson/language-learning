import {Component, computed, inject, signal, type ApplicationRef, type OnDestroy} from '@angular/core'
import {attachFeature} from '../shared/feature.ts'
import {LearnerDashboard} from '../dashboard/dashboard.ts'
import type {AobaneReader} from '../aobane/adapter.ts'
import type {RecoveryContext} from '../aobane/recovery.ts'
import type {DemoSession, DemoView} from '../sync/demo.ts'
import type {Candidate, GuestSyncSource, Recovery, WrappedStore} from '../guest-store.ts'
import {LearnerProfile, type ProfileContext} from '../profile/profile.ts'
import type {ProfileIdentity, ProfileProvider} from '../identity/session.ts'
import type {GuestPreview} from './guest-preview.ts'

export type Panel = 'profile' | 'recovery'
export type Context = RecoveryContext & {
  store: WrappedStore
  profile: ProfileContext
  content: Pick<AobaneReader, 'sessions'>
}
type Verification = typeof import('./verification.ts')
type Verify = () => Promise<Verification>
type Summary = Awaited<ReturnType<Verification['inspectProgress']>>
type Preview = {
  candidate: Candidate; label: string; summary: Summary; same: boolean
  before?: Summary; beforeLabel: string; afterLabel: string
}
type Authenticate = () => Promise<ProfileProvider>

@Component({
  selector: 'learner-panel',
  imports: [LearnerProfile],
  templateUrl: './panel.html',
  styleUrl: './panel.css'
})
class LearnerPanel implements OnDestroy {
  readonly dashboard = inject(LearnerDashboard)
  readonly busy = signal(false)
  readonly error = signal('')
  readonly sources = signal<Recovery | undefined>(undefined)
  readonly preview = signal<Preview | undefined>(undefined)
  verify!: Verify
  private inspect?: Verification['inspectProgress']
  private current?: Summary
  private backup?: Summary
  readonly identity = signal<ProfileIdentity | undefined>(undefined)
  readonly provider = signal<ProfileProvider | undefined>(undefined)
  readonly guest = signal<GuestPreview | {status:'loading'} | undefined>(undefined)
  trial?: DemoSession
  readonly devices = signal<DemoView>([])
  readonly syncAction = signal<'idle' | 'opening' | 'confirm' | 'clearing'>('idle')
  readonly syncError = signal('')
  readonly syncing = computed(() => this.devices().some(device => device.busy))
  readonly copyStatus = signal('')
  readonly copying = signal(false)
  source?: GuestSyncSource
  readonly profile = computed<ProfileContext>(() => {
    const identity = this.identity()
    const {courseId} = this.context.profile
    // Pass the authored ID and title only, never guest playback or practice state.
    const catalog = this.context.profile.catalog.map(course => course.id === courseId
      ? {...course, resumeSessions:[...this.context.content.sessions.values()].map(({id,title}) => ({id,title}))}
      : course)
    return identity ? {catalog,courseId,identity} : {...this.context.profile,catalog}
  })
  readonly metrics = [
    ['completed','Sessions complete'], ['cards','Saved cards'],
    ['reviews','Review attempts'], ['bookmarks','Audio bookmarks']
  ] as const
  panel!: Panel
  context!: Context
  dialog!: HTMLDialogElement
  applying = false
  private disposed = false
  private authenticate?: Authenticate
  remember = false
  readonly waitingForAccount = signal(false)
  readonly checking = signal(false)

  formatted(ms: number) { return new Date(ms).toLocaleString() }

  async start(authenticate?: Authenticate) {
    if (this.panel === 'profile') {
      if (!authenticate) return
      this.authenticate = authenticate
      this.checking.set(true)
      try {
        const client = await authenticate()
        if (this.disposed) return client.dispose()
        this.provider.set(client)
        const identity = !client.demoNames && client.resume?.()
        if (identity) this.select(identity)
        else this.dialog.removeAttribute('data-auto-study')
      } catch { this.error.set('Sign-in is unavailable. You can still edit this device’s profile.') }
      finally { this.checking.set(false) }
      return
    }
    this.dashboard.message.set('')
    this.busy.set(true)
    try {
      const {inspectProgress, InvalidProgress} = await this.verify()
      if (this.disposed) return
      this.inspect = inspectProgress
      const inspect = (state: object) => inspectProgress(state,this.context)
      const options = await this.context.store.recovery(async (state,source) => {
        try {
          if (this.disposed) return true
          const summary = await inspect(state)
          if (this.disposed) return true
          if (source === 'local') this.current = summary
          else this.backup = summary
          return true
        } catch (error) {
          // A missing package can be retried when previewing the save.
          return !(error instanceof InvalidProgress)
        }
      })
      if (this.disposed) return
      if (options.current && !options.local)
        this.current = await inspect(options.current).catch(() => undefined)
      if (!this.disposed) this.sources.set(options)
    } catch {
      if (!this.disposed) this.error.set('Unable to check this save. Check your connection and browser storage, then reopen this course.')
    } finally { this.busy.set(false) }
  }

  private select(identity: ProfileIdentity) {
    this.identity.set(identity)
    identity.session.addEventListener('abort', () => {
      this.dialog.removeAttribute('data-auto-study')
      this.guest.set(undefined)
      this.trial = undefined
      this.source = undefined
      this.devices.set([])
      this.syncAction.set('idle')
      this.syncError.set('')
      this.copyStatus.set('')
      this.copying.set(false)
      this.identity.set(undefined)
      if (!this.busy()) this.error.set(identity.demo ? 'Demo session ended. Choose a profile to try again.'
        : 'Session ended. Sign in with the same account to sync saved work.')
    }, {once:true})
  }

  canStudy() {
    return this.identity()?.history?.enrolled() && this.context.profile.courseId === 'ja-aobane'
  }

  // A verified profile is rendered asynchronously in a nested Angular view.
  // Observe this dialog only until the account check completes or it closes.
  resumeStudy() {
    const dialog = this.dialog
    if (!dialog.hasAttribute('data-auto-study')) return undefined
    const observer = new MutationObserver(() => {
      if (!dialog.hasAttribute('data-auto-study') || !dialog.open) { observer.disconnect(); return }
      if (!dialog.querySelector('[data-account-verified]')) return
      observer.disconnect()
      dialog.removeAttribute('data-auto-study')
      if (this.canStudy()) this.close()
    })
    observer.observe(dialog,{childList:true,subtree:true})
    return observer
  }

  close() {
    if (this.applying) return
    const account = this.identity()
    const host = this.dialog.querySelector<HTMLElement>('[data-account-host]')
    if (!host || !account?.history || !this.canStudy()) return this.dialog.close()
    account.useAccountDashboard?.(true)
    host.focus()
    host.scrollIntoView({block:'center'})
    void account.history.open(host,this.context,true)
  }

  async signIn(client: ProfileProvider, prompt: 'login' | 'create' = 'login', demoName?: string) {
    if (this.busy() || this.identity() || this.provider() !== client) return
    this.busy.set(true)
    this.waitingForAccount.set(!client.demoNames)
    this.error.set('')
    try {
      const identity = client.demoNames ? await client.login(demoName) : await client.login(prompt, this.remember)
      if (this.disposed || this.provider() !== client) return
      this.remember = false
      this.select(identity)
    } catch {
      if (!this.disposed && this.provider() === client)
        this.error.set('Sign-in did not finish. Your guest profile is still available.')
    } finally {
      if (this.provider() === client) {
        this.waitingForAccount.set(false)
        this.busy.set(false)
      }
    }
  }

  // The popup bridge can keep waiting after the window closes. Discard this
  // client so a late reply cannot switch profiles or interrupt the next attempt.
  cancelSignIn() {
    const client = this.provider()
    if (!client || !this.waitingForAccount()) return
    this.remember = false
    this.provider.set(undefined)
    client.dispose()
    this.waitingForAccount.set(false)
    this.busy.set(false)
    void this.start(this.authenticate)
  }

  async signOut(client: ProfileProvider) {
    this.busy.set(true)
    this.error.set('')
    try { await client.logout() }
    catch { this.error.set('Your profile is closed. Your browser may still be signed in to Microsoft.') }
    finally { this.busy.set(false) }
  }

  async simulate(account: ProfileIdentity, saved = false) {
    const active = () => !this.disposed && account === this.identity() && !account.session.aborted
    if (account.demo === undefined || !active() || this.trial || this.syncAction() !== 'idle') return
    const refresh = () => {
      if (!active() || !this.trial) return
      this.devices.set(this.trial.read())
      this.syncError.set(this.trial.error())
    }
    this.syncAction.set('opening')
    this.syncError.set('')
    try {
      const demo = saved ? await account.openSavedSync(refresh) : account.openSync(refresh)
      if (!active()) return
      this.trial = demo
      if (saved) this.source = undefined
      refresh()
    } catch {
      if (active()) this.syncError.set(saved
        ? 'Couldn’t open saved reviews. Close other demo tabs, allow browser storage and try again.'
        : 'Couldn’t start device sync. Save your enrolment and try again.')
    } finally {
      if (active()) this.syncAction.set('idle')
    }
  }

  async clearReviews(demo: DemoSession) {
    if (demo !== this.trial || !demo.saved || this.syncAction() !== 'confirm' || this.syncing()) return
    this.syncAction.set('clearing')
    try { await demo.clear() }
    catch {
      if (demo === this.trial) this.syncError.set('Couldn’t clear sample reviews. Reopen this profile and try again.')
    } finally {
      if (demo === this.trial) this.syncAction.set('idle')
    }
  }

  async copyGuest(account: ProfileIdentity) {
    const trial = this.trial, source = this.source
    if (!trial || trial.saved || !source || this.copying() || account !== this.identity() || account.session.aborted) return
    this.copying.set(true)
    this.copyStatus.set('Checking the preview…')
    try {
      const current = await this.context.store.syncSource()
      if (trial !== this.trial || source !== this.source || account.session.aborted) return
      if (JSON.stringify(current) !== JSON.stringify(source)) {
        this.source = undefined
        this.copyStatus.set('The guest save changed. Hide and preview it again.')
        return
      }
      await trial.copy(current)
      if (trial === this.trial) this.copyStatus.set('Copied to this demo. Reconnecting will update offline devices.')
    } catch {
      if (trial === this.trial) this.copyStatus.set('Copy unavailable. Check the guest save or reload to reset the demo.')
    } finally {
      if (trial === this.trial) this.copying.set(false)
    }
  }

  async toggleGuest(account: ProfileIdentity) {
    if (account !== this.identity() || account.session.aborted || this.disposed) return
    this.source = undefined
    this.copyStatus.set('')
    if (this.guest()) {
      this.guest.set(undefined)
      return
    }
    // Hiding, reopening or switching accounts invalidates a pending preview.
    const request = {status:'loading'} as const
    this.guest.set(request)
    const active = () => !this.disposed && this.guest() === request && this.identity() === account && !account.session.aborted
    try {
      const {previewGuest} = await this.verify()
      if (!active()) return
      const {reader,progress} = this.dashboard.studio
      const id = progress.currentTrack()
      const result = await previewGuest(this.context, account.session, {id, lessons:reader.sessions(id)})
      if (!active()) return
      const source = result?.status === 'ready' && account.demo && !this.trial?.saved
        ? await this.context.store.syncSource().catch(() => undefined) : undefined
      if (!active()) return
      this.source = this.trial?.saved ? undefined : source
      this.guest.set(result)
    } catch {
      if (active()) this.guest.set({status:'unavailable'})
    }
  }

  async choose(label: string, source: Candidate | File) {
    if (this.busy() || this.disposed || !this.inspect) return
    this.error.set('')
    this.busy.set(true)
    try {
      if (source instanceof File && source.size > 5 * 1024 * 1024) throw Error('File too large')
      const options = this.sources()!
      const candidate = source instanceof File ? options.file?.(await source.text()) : source
      if (this.disposed) return
      if (!candidate) throw Error('No backup')
      const local = candidate === options.local, mirror = candidate === options.mirror
      const cached = local ? this.current : mirror ? this.backup : undefined
      const summary = cached ?? await this.inspect(candidate.state,this.context)
      if (this.disposed) return
      const normalize = (state: object) => JSON.stringify(this.context.progressIds.restore({...this.context.fresh(), ...state}))
      const same = source instanceof File && !!this.current && !options.local &&
        normalize(candidate.state) === normalize(options.current!)
      const compareBackup = local || (!mirror && !options.current && !!options.mirror)
      this.preview.set({candidate, label, summary, same,
        before:compareBackup ? this.backup : this.current,
        beforeLabel:compareBackup ? 'Backup' : mirror ? 'Local' : 'Now',
        afterLabel:local ? 'Local' : mirror ? 'Backup' : 'After'
      })
    } catch {
      this.error.set('Cannot verify this backup. Choose an unedited JSON download for this course (up to 5 MB) and check that its lessons are available.')
    } finally {
      this.busy.set(false)
      if (!this.disposed) this.dialog.scrollTop = 0
    }
  }

  async apply(view: Preview) {
    if (this.applying || view !== this.preview() || view.summary.unknown.length || view.same) return
    this.busy.set(true)
    this.applying = true
    try {
      await view.candidate.apply()
    } catch {
      this.error.set('Could not restore. Check available storage and reopen the course to compare the latest saves.')
      this.busy.set(false)
      this.applying = false
      return
    }
    // Drop any deep link that would otherwise change the recovered track or bookmark.
    const url = new URL(location.href)
    for (const name of ['lesson','reference']) url.searchParams.delete(name)
    url.hash = ''
    try { history.replaceState(null,'',url) }
    catch { /* Some file: contexts disallow history changes. */ }
    location.reload()
  }

  ngOnDestroy() {
    this.disposed = true
    this.guest.set(undefined)
    this.provider()?.dispose()
  }
}

export function mount(app: ApplicationRef, dialog: HTMLDialogElement, panel: Panel,
                      context: Context, verify: Verify, authenticate?: Authenticate) {
  const host = document.createElement('learner-panel')
  dialog.replaceChildren(host)
  const view = attachFeature(app,host,LearnerPanel)
  const instance = view.instance
  Object.assign(instance,{dialog,panel,context,verify})
  dialog.oncancel = event => { event.preventDefault(); instance.close() }
  const resume = instance.resumeStudy()
  void instance.start(authenticate)
  view.changeDetectorRef.detectChanges()
  dialog.querySelector('button')?.focus()
  return () => { resume?.disconnect(); view.destroy() }
}
