import {Component, computed, inject, signal, type ApplicationRef, type OnDestroy} from '@angular/core'
import {attachFeature} from '../shared/feature.ts'
import {LearnerDashboard} from '../dashboard/dashboard.ts'
import {inspectProgress, type RecoveryContext} from '../aobane/recovery.ts'
import type {Candidate, Recovery, WrappedStore} from '../guest-store.ts'
import {LearnerProfile, type ProfileContext} from '../profile/profile.ts'
import type {Identity, SignIn} from '../identity/session.ts'

export type Panel = 'profile' | 'recovery'
export type Context = RecoveryContext & {store:WrappedStore; profile:ProfileContext}
type Summary = Awaited<ReturnType<typeof inspectProgress>>
type Preview = {candidate: Candidate; label: string; summary: Summary; same: boolean}
type Authenticate = () => Promise<SignIn>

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
  readonly current = signal<Summary | undefined>(undefined)
  readonly identity = signal<Identity | undefined>(undefined)
  readonly provider = signal<SignIn | undefined>(undefined)
  readonly profile = computed<ProfileContext>(() => {
    const identity = this.identity()
    const {catalog,courseId} = this.context.profile
    return identity ? {catalog,courseId,identity} : this.context.profile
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

  formatted(ms: number) { return new Date(ms).toLocaleString() }

  async start(authenticate?: Authenticate) {
    if (this.panel === 'profile') {
      if (!authenticate) return
      try {
        const client = await authenticate()
        if (this.disposed) client.dispose()
        else this.provider.set(client)
      } catch { this.error.set('Sign-in is unavailable. You can still edit this device’s profile.') }
      return
    }
    this.dashboard.message.set('')
    this.busy.set(true)
    try {
      const options = await this.context.store.recovery()
      if (options.current) {
        try { this.current.set(await inspectProgress(options.current,this.context)) }
        catch { /* Only the source being restored must be readable. */ }
      }
      this.sources.set(options)
    } catch {
      this.error.set('Unable to check this save. Close other tabs, allow site storage and reopen this course.')
    } finally { this.busy.set(false) }
  }

  async signIn(client: SignIn) {
    this.busy.set(true)
    this.error.set('')
    try {
      const identity = await client.login()
      if (this.disposed) return
      this.identity.set(identity)
      identity.session.addEventListener('abort', () => {
        this.identity.set(undefined)
        if (!this.busy()) this.error.set('Session ended. Sign in again to reopen your test profile.')
      }, {once:true})
    } catch { this.error.set('Sign-in did not finish. Your guest profile is still available.') }
    finally { this.busy.set(false) }
  }
  async signOut(client: SignIn) {
    this.busy.set(true)
    this.error.set('')
    try { await client.logout() }
    catch { this.error.set('Your profile is closed. Your browser may still be signed in to Microsoft.') }
    finally { this.busy.set(false) }
  }

  async choose(label: string, source: Candidate | File) {
    if (this.busy()) return
    this.error.set('')
    this.busy.set(true)
    try {
      if (source instanceof File && source.size > 5 * 1024 * 1024) throw Error('File too large')
      const candidate = source instanceof File ? this.sources()?.file?.(await source.text()) : source
      if (!candidate) throw Error('No backup')
      const summary = await inspectProgress(candidate.state,this.context)
      const normalize = (state: object) => JSON.stringify(this.context.progressIds.restore({...this.context.fresh(), ...state}))
      const same = source instanceof File && !!this.current() && !this.sources()?.local &&
        normalize(candidate.state) === normalize(this.sources()!.current!)
      this.preview.set({candidate, label, summary, same})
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
    this.provider()?.dispose()
  }
}

export function mount(app: ApplicationRef, dialog: HTMLDialogElement, panel: Panel,
                      context: Context, authenticate?: Authenticate) {
  const host = document.createElement('learner-panel')
  dialog.replaceChildren(host)
  const view = attachFeature(app,host,LearnerPanel)
  const instance = view.instance
  Object.assign(instance,{dialog,panel,context})
  dialog.oncancel = event => { if (instance.applying) event.preventDefault() }
  void instance.start(authenticate)
  view.changeDetectorRef.detectChanges()
  dialog.querySelector('button')?.focus()
  return () => view.destroy()
}
