import {Component, input, signal, type OnChanges, type OnDestroy} from '@angular/core'
import type {ProfileIdentity} from '../identity/session.ts'
import type {Course} from '../studio.ts'
import {courseLink} from '../navigation.ts'
import {enrol, languageSettings, resumeLink, type Language, type Profile, type ProfileCourse} from './model.ts'
import {accountProfiles, guestProfiles, ProfileError, SessionError, type ProfileStore} from './store.ts'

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

  private readonly expire = () => {
    this.verifiedSession.set(undefined)
    this.store = undefined
    this.draft.set(undefined)
    this.busy.set(false)
    this.message.set('')
    this.error.set(new SessionError().message)
  }
  private detach() {
    this.verifiedSession.set(undefined)
    this.store = undefined
    this.session?.removeEventListener('abort', this.expire)
  }
  ngOnDestroy() { this.detach() }
  ngOnChanges() {
    this.detach()
    this.retrying.set(false)
    this.draft.set(undefined)
    this.error.set('')
    this.message.set('')
    this.dirty.set(false)
    void this.open()
  }

  private async open() {
    const {catalog, courseId, identity, slow, readingAid} = this.context()
    this.busy.set(true)
    let store: ProfileStore | undefined
    try {
      this.session = identity?.session
      if (this.session?.aborted) return this.expire()
      this.session?.addEventListener('abort', this.expire, {once:true})
      store = this.store = !identity ? guestProfiles()
        : identity.demo !== undefined ? identity.store : accountProfiles(identity)
      const profile = await store.load(() => {
        if (store === this.store) this.retrying.set(true)
      })
      if (store !== this.store) return
      this.current = catalog.find(item => item.id === courseId)!
      this.languages = catalog.filter((item, i) => catalog.findIndex(c => c.language === item.language) === i)
      this.zones = [...new Set([profile.timeZone, 'UTC', ...(Intl.supportedValuesOf?.('timeZone') ?? [])])]
      this.enrolled.set(new Set(profile.enrolments.map(item => item.course)))
      this.selectLanguage(profile, this.current.language)
      if (!identity && slow !== undefined) this.settings.speechSpeed = slow ? 'slow' : 'natural'
      if (!identity && readingAid) this.settings.readingAid = readingAid
      this.draft.set(profile)
      this.verifiedSession.set(identity?.session)
    } catch (error) {
      if (store !== this.store) return
      if (error instanceof SessionError) return this.expire()
      this.error.set(identity ? 'Could not load your account. Reopen your profile to try again.'
        : 'Could not read this profile. Check browser storage. Your existing data is unchanged.')
    } finally {
      if (store === this.store) this.busy.set(false)
    }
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
  link(id: string) { return courseLink(this.context().catalog, id) }
  changed() {
    this.dirty.set(true)
    this.message.set('')
    this.error.set('')
  }

  async save(profile: Profile) {
    const store = this.store
    if (!store || this.busy()) return
    this.busy.set(true)
    this.error.set('')
    this.message.set('')
    try {
      profile.displayName = profile.displayName.trim()
      await store.save(profile)
      if (store !== this.store) return
      this.enrolled.set(new Set(profile.enrolments.map(item => item.course)))
      this.dirty.set(false)
      const {identity, onSaved} = this.context()
      this.message.set(!identity ? 'Profile saved in this browser.'
        : identity.demo ? 'Demo profile saved in this tab.' : 'Profile saved to your test account.')
      if (!identity) onSaved?.({...languageSettings(profile, this.current.language)})
    } catch (error) {
      if (store !== this.store) return
      if (error instanceof SessionError) return this.expire()
      this.error.set(error instanceof ProfileError ? error.message : this.context().identity
        ? 'Could not confirm the save. Check your connection and reopen your profile.'
        : 'Could not save the profile. Check browser storage and available space.')
    } finally {
      if (store === this.store) this.busy.set(false)
    }
  }
}
