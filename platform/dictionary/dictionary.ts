import {Component, computed, EventEmitter, input, Output, signal, type OnDestroy, type OnInit} from '@angular/core'
import type {Studio} from '../studio.ts'
import {StudioIcon} from '../shared/icon.ts'
import type {Source} from './contract.ts'
import {annotate, includesWord, readWords, sourceLink, wordExport, type SavedWord} from './notebook.ts'

@Component({
  selector:'studio-dictionary',
  imports:[StudioIcon],
  templateUrl:'./dictionary.html',
  styleUrl:'./dictionary.css'
})
export class DictionaryComponent implements OnInit, OnDestroy {
  readonly studio = input.required<Studio>()
  @Output() readonly dismiss = new EventEmitter<void>()
  readonly words = signal<SavedWord[]>([])
  readonly query = signal('')
  readonly archived = signal(false)
  readonly savedCount = computed(()=>this.words().filter(item=>!item.archived).length)
  readonly matches = computed(()=>this.words().filter(item=>
    item.archived===this.archived() && includesWord(item,this.query())))
  readonly error = signal('')
  readonly notice = signal('')
  readonly playing = signal<{source: Source; action: string} | undefined>(undefined)
  readonly sourceLink = sourceLink
  private readonly sessions = new Map<string,boolean>()
  private player?: ReturnType<NonNullable<Studio['progress']['wordAudio']>>
  private language = ''

  ngOnInit() {
    const {reader,progress} = this.studio()
    if (!progress.openTool) return
    this.language = reader.course.language
    for (const track of reader.tracks) {
      for (const session of reader.sessions(track.id)) this.sessions.set(session.id,!!session.audio)
    }
    this.refresh()
  }

  private refresh() {
    if (!this.language) return
    try {
      const {words,damaged} = readWords(localStorage,this.language)
      this.words.set(words)
      this.error.set(damaged ? 'Some entries could not be read. Only readable words are shown and exported.' : '')
    } catch {
      this.error.set('Could not open My words. Check your browser storage settings.')
    }
  }

  filter(archived: boolean) {
    this.stop()
    this.archived.set(archived)
    this.notice.set('')
  }

  save(item: SavedWord, notes: string, tags: string, move = false) {
    if (!this.language) return
    this.notice.set('')
    try {
      annotate(localStorage,this.language,item,notes,tags,move ? !item.archived : item.archived)
      this.stop()
      this.refresh()
      const result = move ? item.archived ? 'restored' : 'archived' : 'updated'
      this.notice.set(item.word.text + ' ' + result + '.')
    } catch {
      this.error.set('Could not save changes. Copy your notes before reopening My words to check for changes in another tab.')
    }
  }

  available(source: Source) {
    const {course,catalog} = this.studio().reader
    if (source.course!==course.id)
      return catalog.some(item=>item.id===source.course && item.language===this.language)
    return this.sessions.has(source.session) && (source.kind==='practice' || this.sessions.get(source.session))
  }

  open(event: MouseEvent, source: Source) {
    const studio = this.studio()
    if (source.course!==studio.reader.course.id || event.metaKey || event.ctrlKey || event.shiftKey) return
    event.preventDefault()
    this.stop()
    this.dismiss.emit()
    if (source.kind==='practice') studio.practice(source.session)
    else studio.media.play(source.session)
  }

  play(source: Source, action: 'word' | 'line' | 'slow') {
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
      },action==='slow')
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
      const json = wordExport(this.words(),this.language,new URL(location.href))
      const url = URL.createObjectURL(new Blob([json],{type:'application/json'}))
      const link = document.createElement('a')
      link.href = url
      link.download = 'my-words-' + this.language + '-' + new Date().toISOString().slice(0,10) + '.json'
      link.click()
      setTimeout(()=>URL.revokeObjectURL(url),30000)
      this.notice.set('Export prepared. Keep your downloaded notes private.')
    } catch {
      this.error.set('Could not export your words. Try again.')
    }
  }

  ngOnDestroy() { this.stop() }
}
