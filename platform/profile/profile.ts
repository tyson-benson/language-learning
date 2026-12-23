import {Component, input, signal, type OnChanges, type OnDestroy} from '@angular/core'
import type {ProfileIdentity} from '../identity/session.ts'
import type {Course} from '../studio.ts'
import {courseLink} from '../navigation.ts'
import {enrol, languageSettings, resumeLink, type Language, type Profile, type ProfileCourse} from './model.ts'
import {exportProfile, maxProfileBytes, previewProfile, type ProfilePreview} from './portable.ts'
import {guestProfiles, profileError, SessionError, type ProfileStore} from './store.ts'

export type ProfileContext = {
  catalog: readonly ProfileCourse[]
  courseId: string
  identity?: ProfileIdentity
  slow?: boolean
  readingAid?: Language['readingAid']
  onSaved?: (settings: Language) => void
}

@Component({
  selector:'learner-profile',
  templateUrl:'./profile.html',
  styleUrl:'./profile.css'
})
export class LearnerProfile implements OnChanges, OnDestroy {
  readonly context = input.required<ProfileContext>()
  readonly draft = signal<Profile | undefined>(undefined)
  // A successful popup alone does not confirm that the API accepted this account.
  readonly verifiedSession = signal<AbortSignal | undefined>(undefined)
  readonly busy = signal(false)
  readonly retrying = signal(false)
  readonly error = signal('')
  readonly message = signal('')
  readonly dirty = signal(false)
  languages: Course[] = []
  courses: readonly ProfileCourse[] = []
  zones: string[] = []
  settings!: Language
  current!: Course
  private readonly enrolled = signal(new Set<string>())
  private store?: ProfileStore
  private session?: AbortSignal

  // Keep an exact copy before the editor adds defaults for the visible language.
  private snapshot?: Profile
  readonly importing = signal<ProfilePreview | undefined>(undefined)
  readonly undo = signal<Profile | undefined>(undefined)
  private clearBackup() {
    this.snapshot = undefined
    this.importing.set(undefined)
    this.undo.set(undefined)
  }

  private readonly expire = () => {
    this.clearBackup()
    this.verifiedSession.set(undefined)
    this.store = undefined
    this.draft.set(undefined)
    this.busy.set(false)
    this.message.set('')
    this.error.set(new SessionError().message)
  }
  private detach() {
    this.clearBackup()
    this.verifiedSession.set(undefined)
    this.store = undefined
    this.session?.removeEventListener('abort', this.expire)
  }
  ngOnDestroy() { this.detach() }
  ngOnChanges() { this.reload() }
  reload() {
    this.detach()
    this.draft.set(undefined)
    this.message.set('')
    this.dirty.set(false)
    void this.open()
  }

  offline() { return this.store?.offline }

  canRetry() {
    return this.store && this.session && !this.session.aborted && !this.draft() && !this.busy()
  }

  retryLoad() {
    if (this.canRetry()) void this.open()
  }

  private async open() {
    const {catalog, courseId, identity, slow, readingAid} = this.context()
    this.retrying.set(false)
    this.error.set('')
    this.busy.set(true)
    let store: ProfileStore | undefined
    try {
      this.session = identity?.session
      if (this.session?.aborted) return this.expire()
      this.session?.addEventListener('abort', this.expire, {once:true})
      store = this.store ??= !identity ? guestProfiles()
        : identity.demo !== undefined ? identity.store : identity.profiles!()
      const profile = await store.load(() => {
        if (store === this.store) this.retrying.set(true)
      })
      if (store !== this.store) return
      this.current = catalog.find(item => item.id === courseId)!
      this.languages = catalog.filter((item, i) => catalog.findIndex(c => c.language === item.language) === i)
      this.edit(profile)
      if (!identity && slow !== undefined) this.settings.speechSpeed = slow ? 'slow' : 'natural'
      if (!identity && readingAid) this.settings.readingAid = readingAid
      this.verifiedSession.set(identity?.session)
    } catch (error) {
      if (store !== this.store) return
      if (this.session?.aborted || (profileError(error) && error.name==='SessionError')) return this.expire()
      this.error.set(profileError(error) ? error.message : identity ? 'Could not load your account.'
        : 'Could not read this profile. Check browser storage. Your existing data is unchanged.')
    } finally {
      if (store === this.store) this.busy.set(false)
    }
  }

  private edit(profile: Profile) {
    this.snapshot = structuredClone(profile)
    this.zones = [...new Set([profile.timeZone, 'UTC', ...(Intl.supportedValuesOf?.('timeZone') ?? [])])]
    this.enrolled.set(new Set(profile.enrolments.map(item => item.course)))
    this.selectLanguage(profile, this.current.language)
    this.draft.set(profile)
  }

  selectLanguage(profile: Profile, language: string) {
    this.courses = this.context().catalog.filter(item => item.language === language)
    this.settings = languageSettings(profile, language)
  }
  saved(id: string) { return this.enrolled().has(id) }
  readonly resumeLink = resumeLink
  enrolment(profile: Profile, id: string) { return profile.enrolments.find(item => item.course === id) }
  add(profile: Profile, course: Course) {
    enrol(profile, course)
    this.changed()
  }
  // Account bookmarks are editable here. Opening a local course is an
  // explicit choice under device options, never a route into account study.
  deviceLinks() {
    if (this.busy() || this.dirty() || this.importing()) return []
    return this.courses.flatMap(course => {
      const entry = this.snapshot && this.enrolment(this.snapshot,course.id)
      if (!entry || entry.language.toLowerCase() !== course.language.toLowerCase()) return []
      const href = resumeLink(course,entry) ?? (course.id !== this.current.id && this.link(course.id))
      return href ? [{title:course.title,href}] : []
    })
  }
  link(id: string) { return courseLink(this.context().catalog, id) }
  changed() {
    this.dirty.set(true)
    this.message.set('')
    this.error.set('')
  }

  useLesson(id: string) {
    const draft = this.draft()
    const {courseId, catalog, identity} = this.context()
    if (!draft || !identity || identity.session !== this.verifiedSession() || identity.session.aborted ||
        this.busy() || this.importing() || !this.saved(courseId)) return
    const entry = this.enrolment(draft, courseId)
    const course = catalog.find(item => item.id === courseId)
    if (!course || !entry || !resumeLink(course, {...entry, resume:id})) return
    entry.resume = id
    this.selectLanguage(draft, course.language)
    this.changed()
    this.message.set('Choose Save profile to keep this lesson link.')
  }

  download() {
    if (!this.snapshot || this.dirty() || this.busy()) return
    this.error.set('')
    try {
      const url = URL.createObjectURL(new Blob([exportProfile(this.snapshot)], {type:'application/json'}))
      const link = document.createElement('a')
      link.href = url
      link.download = 'learner-profile-' + new Date().toISOString().slice(0,10) + '.json'
      setTimeout(() => URL.revokeObjectURL(url), 30000)
      link.click()
    } catch { this.error.set('Could not prepare the profile download.') }
  }

  async choose(input: HTMLInputElement) {
    const file = input.files?.[0], store = this.store
    input.value = ''
    if (!file || !store || !this.snapshot || this.dirty() || this.busy()) return
    this.importing.set(undefined)
    this.message.set('')
    this.error.set('')
    this.busy.set(true)
    try {
      if (file.size > maxProfileBytes) throw Error('File too large')
      const text = await file.text()
      if (store === this.store) this.importing.set(previewProfile(text,this.snapshot,this.context().catalog))
    } catch {
      if (store === this.store) this.error.set('Could not read this profile file. Choose an unedited profile download up to 256 KB.')
    } finally {
      if (store === this.store) this.busy.set(false)
    }
  }

  cancelImport() {
    if (this.busy()) return
    this.importing.set(undefined)
    this.error.set('')
  }

  async save(profile: Profile, action: 'save' | 'import' | 'undo' = 'save') {
    const store = this.store
    if (!store || !this.snapshot || this.busy()) return
    const view = this.importing()
    if (action === 'import') {
      if (!view || view.profile !== profile || view.same || view.unknown.length || this.dirty()) return
    } else if (view || (action === 'undo' && (profile !== this.undo() || this.dirty()))) return
    this.busy.set(true)
    this.error.set('')
    this.message.set('')
    try {
      if (action === 'save') profile.displayName = profile.displayName.trim()
      await store.save(profile)
      if (store !== this.store) return
      this.undo.set(action === 'import' ? this.snapshot : undefined)
      this.importing.set(undefined)
      this.dirty.set(false)
      if (action !== 'save') {
        this.edit(structuredClone(profile))
        this.message.set(action === 'import' ? 'Profile imported.' : 'Previous profile restored.')
        return
      }
      this.snapshot = structuredClone(profile)
      this.enrolled.set(new Set(profile.enrolments.map(item => item.course)))
      const {identity, onSaved} = this.context()
      this.message.set(!identity ? 'Profile saved in this browser.'
        : identity.demo ? 'Demo profile saved in this tab.' : 'Profile saved to your test account.')
      if (!identity) onSaved?.({...languageSettings(profile, this.current.language)})
    } catch (error) {
      if (store !== this.store) return
      if (this.session?.aborted || (profileError(error) && error.name==='SessionError')) return this.expire()
      this.error.set(profileError(error) ? error.message : this.context().identity
        ? 'Could not confirm the save. Check your connection and reopen your profile.'
        : 'Could not save the profile. Check browser storage and available space.')
    } finally {
      if (store === this.store) this.busy.set(false)
    }
  }
}
