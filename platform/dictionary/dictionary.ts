import {Component, computed, EventEmitter, input, Output, signal, type OnDestroy, type OnInit} from '@angular/core'
import type {Studio} from '../studio.ts'
import {StudioIcon} from '../shared/icon.ts'
import type {Book, Encounter, Source} from './contract.ts'
import type {editorial} from './lexicon.ts'
import {annotate, conflicts, includesWord, readWithGlossary, sourceLink, wordExport, type SavedWord} from './entries.ts'

@Component({
  selector:'studio-dictionary',
  imports:[StudioIcon],
  templateUrl:'./dictionary.html',
  styleUrl:'./dictionary.css'
})
export class DictionaryComponent implements OnInit, OnDestroy {
  readonly glossary = input.required<typeof editorial>()
  readonly studio = input.required<Studio>()
  @Output() readonly dismiss = new EventEmitter<void>()
  readonly account = computed(()=>!!this.studio().progress.accountKey || this.studio().sync.status()==='account')
  readonly collisions = signal<ReturnType<typeof conflicts>>([])
  readonly words = signal<SavedWord[]>([])
  // Keep unsaved text in this dialog only. A background pull may replace
  // the synced item, but only a deliberate choice can replace a draft.
  readonly drafts = signal(new Map<string,{notes:string; tags:string; base:string|null; archived:boolean}>())
  readonly query = signal('')
  readonly archived = signal(false)
  readonly savedCount = computed(()=>this.words().filter(item=>!item.archived).length)
  readonly matches = computed(()=>this.words().filter(item=>
    (this.drafts().get(item.annotationId)?.archived ?? item.archived)===this.archived() && includesWord(item,this.query())))
  readonly error = signal('')
  readonly notice = signal('')
  readonly playing = signal<{source: Source; action: string} | undefined>(undefined)
  readonly sourceLink = sourceLink
  private readonly sessions = new Map<string,boolean>()
  private player?: ReturnType<NonNullable<Studio['progress']['wordAudio']>>
  private language = ''
  private store?: Book
  private unsubscribe?: ()=>void

  ngOnInit() {
    const {reader,progress} = this.studio()
    if (!progress.openTool) return
    this.language = reader.course.language
    for (const track of reader.tracks) {
      for (const session of reader.sessions(track.id)) this.sessions.set(session.id,!!session.audio)
    }
    try {
      const store: Book | undefined = this.account() ? progress.words : localStorage
      if (!store || (this.account() && store.accountWords!==true)) throw Error('Account storage unavailable')
      this.store = store
      if (this.account()) this.unsubscribe = store.subscribe?.(()=>this.refresh())
      this.refresh()
    } catch {
      this.error.set(this.account() ? 'Reopen your account to load My words.' : 'Could not open My words. Check your browser storage settings.')
    }
  }

  private refresh() {
    if (!this.store) return
    try {
      const {words,damaged} = readWithGlossary(this.store,this.language,this.glossary())
      this.collisions.set(conflicts(this.store,this.language))
      this.words.set(words)
      this.error.set(damaged ? 'Some entries could not be read. Only readable words are shown and exported.' : '')
    } catch {
      this.words.set([])
      this.collisions.set([])
      this.error.set('Could not open My words. Reopen your profile and try again.')
    }
  }

  resolve(key: string, local: boolean) {
    if (!this.store?.resolve) return
    try {
      this.store.resolve(key,local)
      this.refresh()
      this.notice.set(local ? 'Kept your changes.' : 'Used the synced version.')
    } catch {
      this.error.set('Could not apply this choice. Reopen My words to check for changes.')
    }
  }

  filter(archived: boolean) {
    this.stop()
    this.archived.set(archived)
    this.notice.set('')
  }

  edit(item: SavedWord, notes:string, tags:string) {
    if (!this.account()) return
    const edits = new Map(this.drafts())
    const current = edits.get(item.annotationId)
    if (notes===item.personal.notes && tags===item.personal.tags.join(', ')) edits.delete(item.annotationId)
    else edits.set(item.annotationId,{notes,tags,base:current ? current.base : item.personal.revision,
      archived:current?.archived ?? item.archived})
    this.drafts.set(edits)
    this.notice.set('')
  }

  discard(item: SavedWord) {
    const edits = new Map(this.drafts())
    if (edits.delete(item.annotationId)) this.drafts.set(edits)
  }

  save(item: SavedWord, notes: string, tags: string, move = false) {
    if (!this.store) return
    this.notice.set('')
    if (this.collisions().some(c=>c.id===item.annotationId)) {
      this.error.set('Choose which version of your notes to keep first.')
      return
    }
    try {
      annotate(this.store,this.language,item,notes,tags,move ? !item.archived : item.archived)
      this.discard(item)
      this.stop()
      this.refresh()
      const result = move ? item.archived ? 'restored' : 'archived' : 'updated'
      this.notice.set(item.word.text + ' ' + result + '.')
    } catch (e) {
      this.error.set(e instanceof RangeError ? e.message : 'Could not save changes. Copy your notes before reopening My words to check for changes in another tab.')
    }
  }

  available(source: Source) {
    const {course,catalog} = this.studio().reader
    if (source.course!==course.id)
      return !this.account() && catalog.some(item=>item.id===source.course && item.language===this.language)
    if (source.kind==='reference') return !this.account() || !!this.studio().progress.openReference
    return this.sessions.has(source.session) && (source.kind==='practice' || this.sessions.get(source.session))
  }

  open(event: MouseEvent, source: Source) {
    const studio = this.studio()
    if (!this.available(source) || source.course!==studio.reader.course.id) return
    if (!this.account() && (source.kind==='reference' || event.metaKey || event.ctrlKey || event.shiftKey)) return
    event.preventDefault()
    this.stop()
    if (source.kind==='reference') {
      if (!studio.progress.openReference?.(source.reference)) {
        this.notice.set('The original topic is unavailable. Your example is still here.')
        return
      }
      this.dismiss.emit()
      return
    }
    this.dismiss.emit()
    if (source.kind==='practice') studio.practice(source.session)
    else studio.media.play(source.session)
  }

  play(encounter: Encounter, action: 'word' | 'line' | 'slow') {
    const {source} = encounter
    if (source.kind==='reference' || !this.available(source)) return
    const current = this.playing()
    this.stop()
    if (current?.source===source && current.action===action) return
    const player = this.studio().progress.wordAudio?.()
    if (!player) return
    this.player = player
    this.playing.set({source,action})
    this.notice.set('')
    try {
      player.play(source.model,action==='word' ? source.slot : -1,error=>{
        if (this.player!==player) return
        this.stop()
        if (error) this.notice.set('This recording is unavailable. Your saved text is still here.')
      },action==='slow',encounter)
    } catch {
      this.stop()
      this.notice.set('This recording is unavailable. Your saved text is still here.')
    }
  }

  stop() {
    this.player?.close()
    this.player = undefined
    this.playing.set(undefined)
  }

  download() {
    if (!this.language) return
    this.refresh()
    if (!this.words().length) return
    try {
      const page = this.account() ? new URL('./',location.href) : new URL(location.href)
      const json = wordExport(this.words(),this.language,page)
      const {downloadJson} = this.studio().progress
      if (!downloadJson) throw Error('Unavailable')
      downloadJson('my-words-' + this.language, json)
      this.notice.set('Export prepared. Keep your downloaded notes private.')
    } catch {
      this.error.set('Could not export your words. Try again.')
    }
  }

  ngOnDestroy() { this.unsubscribe?.(); this.stop() }
}
