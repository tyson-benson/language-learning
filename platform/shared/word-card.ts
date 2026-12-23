import {ChangeDetectorRef, Component, DestroyRef, inject, Renderer2, signal, type OnDestroy} from '@angular/core'
import {StudioIcon} from './icon.ts'
import type {ClipHighlights} from './words.ts'
import type {Entry, GuideAdapter, GuideFrame, Preferences} from './word-guide.ts'

type Anchor = {button: HTMLElement; model: string; slot: number; matches: HTMLElement[]}

@Component({
  selector:'studio-word-card',
  imports:[StudioIcon],
  host:{
    style:'display:contents',
    '(window:keydown.escape)':'escape()',
    '(window:pointerdown)':'outside($event)',
    '(window:resize)':'place()',
    '(window:scroll)':'place()'
  },
  template:`
    @if (entry(); as word) {
      <div class="wg-setting">
        <span class="wg-class" [attr.data-role]="word.role">{{word.label}}</span>
        @if (adapter.dictionary) {
          <button type="button" data-wg="save" (click)="saveWord()" [attr.aria-disabled]="saved()">
            <svg studioIcon="book"></svg>{{saved() ? 'Saved' : 'Save word'}}
          </button>
        }
        <button type="button" data-wg="close" aria-label="Close word guide" (click)="hideAndReturn()"><svg studioIcon="close"></svg></button>
      </div>
      <div class="wg-head">
        <strong lang="ja">{{word.text}}</strong>
        <span>@if (word.kana !== word.text) {<span lang="ja">{{word.kana}}</span> · }{{word.roman}}</span>
      </div>
      <div id="wg-description">
        <b>{{word.meaning}}</b><p>{{word.usage}}</p><p>{{word.note}}</p>
      </div>
      <div class="wg-setting wg-actions">
        <button type="button" data-wg="listen" [attr.aria-busy]="listening() === 'word' ? 'true' : null"
                (click)="listen()"><svg studioIcon="audio"></svg> Hear word</button>
        <button type="button" data-wg="resume" [hidden]="!canResume()" (click)="resume()">
          <svg studioIcon="play"></svg> {{adapter.transport.practice ? 'Resume line' : 'Resume lesson'}}
        </button>
      </div>
      <span role="status" id="wg-status">
        @if (warning()) { {{warning()}} }
        @else if (saved()) {<span style="color:var(--teal)">{{adapter.dictionary?.account ? 'Saved to My words.' : 'Saved to My words in this browser.'}}</span>}
      </span>
    }
  `
})
export class WordCard implements OnDestroy {
  private readonly changes = inject(ChangeDetectorRef)
  private readonly renderer = inject(Renderer2)
  private readonly lifetime = inject(DestroyRef)
  private root!: HTMLElement
  private card!: HTMLElement
  private clips!: ClipHighlights
  private active?: Anchor
  private pinned = false
  private returning?: HTMLElement
  private dismiss?: number
  private playback = 0
  private clipRequest = 0
  adapter!: GuideAdapter
  readonly entry = signal<Entry | undefined>(undefined)
  readonly preferences = signal<Preferences>({follow:true,english:false,colours:'inspect'})
  readonly bilingual = signal(false)
  readonly expanded = signal(false)
  readonly listening = signal<string | undefined>(undefined)
  readonly canResume = signal(false)
  readonly warning = signal('')
  readonly saved = signal(false)

  connect(root: HTMLElement, card: HTMLElement, clips: ClipHighlights, adapter: GuideAdapter) {
    this.root = root
    this.card = card
    this.clips = clips
    this.adapter = adapter
    this.preferences.set(adapter.preferences)
    root.classList.add('wg-scope')
    this.lifetime.onDestroy(this.renderer.listen(root,'focusin',event => this.focus(event)))
    this.lifetime.onDestroy(this.renderer.listen(root,'focusout',event => this.blur(event)))
    this.lifetime.onDestroy(this.renderer.listen(card,'pointerenter',() => window.clearTimeout(this.dismiss)))
    this.lifetime.onDestroy(this.renderer.listen(card,'pointerleave',() => this.later()))
    this.apply()
  }

  private apply() {
    const {follow,english,colours} = this.preferences()
    this.root.dataset['follow'] = String(follow)
    this.root.dataset['english'] = String(english || this.bilingual())
    this.root.dataset['colours'] = colours
  }

  private change(prefs: Preferences) {
    this.preferences.set(prefs)
    this.apply()
    this.adapter.save(prefs)
  }

  colours(value: string) {
    if (value === 'inspect' || value === 'always' || value === 'off')
      this.change({...this.preferences(), colours:value})
  }

  toggle(key: 'follow' | 'english') {
    const prefs = this.preferences()
    if (key === 'english' && this.bilingual()) return
    this.change({...prefs, [key]:!prefs[key]})
  }

  options() {
    this.expanded.update(open => !open)
  }

  // The player binds its own word marks. Only refresh dictionary controls
  // at a chapter or take boundary, never on individual media clock ticks.
  update(frame: GuideFrame, changed: boolean) {
    if (changed) {
      this.bilingual.set(frame.track.cues.some(cue => !!cue.translation))
      this.apply()
    }
    if (changed || frame.finished || (this.active && !this.active.button.isConnected)) this.clear()
    if (frame.playing && this.listening()) this.stopSound()
  }

  follow(id: string) {
    const cuts = this.adapter.cuts(id)
    if (!cuts || !this.root.querySelector('[data-word-clip="'+id+'"]')) return undefined
    this.clear()
    this.stopSound()
    const request = ++this.clipRequest
    let previous: number | undefined
    return (seconds: number | null) => {
      if (request !== this.clipRequest) return
      const ms = seconds == null ? -1 : seconds * 1000
      const slot = cuts.findIndex(([start,end]) => start <= ms && ms < end)
      if (slot === previous) return
      previous = slot
      this.clips.follow(id,slot)
    }
  }

  stopSound() {
    this.playback++
    this.adapter.sound.stop()
    const sample = this.listening()
    if (sample && sample !== 'word') this.clips.follow(sample,-1)
    this.listening.set(undefined)
  }

  listen(sample?: string) {
    const {transport,sound} = this.adapter
    const current = this.active
    if (sample) {
      this.clear()
      transport.pause()
    } else if (current) {
      this.show(current.button,true)
      this.warning.set('')
    } else return
    transport.beforeListen?.()
    this.stopSound()
    const request = this.playback
    this.listening.set(sample ?? 'word')
    sound.play(sample ?? current!.model,sample ? -1 : current!.slot,error => {
      if (request !== this.playback) return
      this.stopSound()
      if (!error) return
      if (sample) this.adapter.unavailable()
      else this.warning.set('Audio unavailable. Try again.')
    },slot => {
      if (sample && request === this.playback) this.clips.follow(sample,slot)
    })
  }

  saveWord() {
    const {dictionary} = this.adapter
    const current = this.active
    const word = this.entry()
    if (!dictionary || !current || !word || this.saved()) return
    this.show(current.button,true)
    try {
      const source = dictionary.source(current.model,current.slot)
      const {text,kana,roman,role,label,meaning,usage,note} = word
      dictionary.save(dictionary.language,{word:{text,kana,roman,role,label,meaning,usage,note},source,savedAt:Date.now()})
      this.saved.set(true)
      this.warning.set('')
    } catch {
      this.warning.set('Could not save this word. Check browser storage and try again.')
    }
    this.changes.detectChanges()
    this.place()
  }

  private clear() {
    window.clearTimeout(this.dismiss)
    if (!this.active) return
    this.stopSound()
    this.active.button.removeAttribute('aria-describedby')
    for (const match of this.active.matches) match.classList.remove('wg-match')
    this.active = undefined
    this.card.hidden = true
    this.pinned = false
    this.canResume.set(false)
  }

  private show(button: HTMLElement, pin: boolean) {
    window.clearTimeout(this.dismiss)
    if (this.pinned && !pin) return
    if (this.active?.button !== button) {
      this.clear()
      const model = button.dataset['model']!
      const slot = Number(button.dataset['slot'])
      const pair = button.closest('.wg-pair')!
      const matches = Array.from(pair.querySelectorAll<HTMLElement>('[data-slot="'+slot+'"]'))
      this.active = {button,model,slot,matches}
      for (const match of matches) match.classList.add('wg-match')
      this.entry.set(this.adapter.entry(model,slot))
      this.saved.set(false)
      this.warning.set('')
      this.card.hidden = false
      this.card.scrollTop = 0
      button.setAttribute('aria-describedby','wg-description')
    }
    if (pin) {
      this.pinned = true
      const {transport} = this.adapter
      if (transport.playing) transport.pause()
      this.canResume.set(transport.active)
    }
    // Place the newly rendered explanation before keyboard focus enters it.
    this.changes.detectChanges()
    this.place()
  }

  pin(event: MouseEvent) {
    this.show(event.currentTarget as HTMLElement,true)
    if (event.detail !== 0) return
    const first = this.card.classList.contains('wg-compact') ? 'close' : 'listen'
    this.card.querySelector<HTMLElement>('[data-wg="'+first+'"]')?.focus({preventScroll:true})
  }

  hover(event: PointerEvent) {
    if (event.pointerType !== 'touch') this.show(event.currentTarget as HTMLElement,false)
  }

  later() {
    window.clearTimeout(this.dismiss)
    if (!this.pinned) this.dismiss = window.setTimeout(() => this.clear(),180)
  }

  outside(event: PointerEvent) {
    const el = event.target as Node
    if (!this.card.contains(el) && !this.active?.button.contains(el)) {
      this.clear()
      this.stopSound()
    }
  }

  private focus(event: FocusEvent) {
    const el = event.target
    if (!(el instanceof HTMLElement) || el === this.returning) return
    if (this.card.contains(el)) return window.clearTimeout(this.dismiss)
    if (el !== this.active?.button) this.clear()
    if (el.matches('.wg-token:focus-visible')) this.show(el,false)
  }

  private blur(event: FocusEvent) {
    const next = event.relatedTarget
    if (this.active && (!(next instanceof Node) || !this.root.contains(next))) this.later()
  }

  escape() {
    if (this.pinned || this.card.contains(document.activeElement)) this.hideAndReturn()
    else this.clear()
  }

  hideAndReturn() {
    this.returning = this.active?.button
    this.clear()
    this.returning?.focus({preventScroll:true})
    this.returning = undefined
  }

  resume() {
    this.hideAndReturn()
    this.adapter.transport.resume()
  }

  place() {
    if (!this.active) return
    const {button,matches} = this.active
    const box = button.getBoundingClientRect()
    const rects = matches.map(el => el.getBoundingClientRect()).filter(rect => rect.height)
    let start = Math.min(box.top,...rects.map(rect => rect.top))
    let end = Math.max(box.bottom,...rects.map(rect => rect.bottom))
    const top = Math.max(10,(document.querySelector('body > header')?.getBoundingClientRect().bottom || 0)+6)
    // Keep both translations visible unless a wrapped line leaves room for
    // only the selected word. In landscape, scroll the actions with the card.
    const stickyHeight = 180
    if (Math.max(start-top-6,innerHeight-end-16) < stickyHeight) {
      start = box.top
      end = box.bottom
    }
    const card = this.card
    const above = start-top-6, below = innerHeight-end-16
    const up = above >= card.scrollHeight+2 || above >= below
    const space = Math.min(innerHeight-20,up ? above : below)
    card.classList.toggle('wg-compact',space < stickyHeight)
    card.style.maxHeight = Math.max(0,space)+'px'
    const {width,height} = card.getBoundingClientRect()
    const y = up ? start-height-6 : end+6
    card.style.top = Math.max(10,Math.min(Math.max(top,y),innerHeight-height-10))+'px'
    card.style.left = Math.max(10,Math.min(box.left+(box.width-width)/2,innerWidth-width-10))+'px'
  }

  ngOnDestroy() {
    this.clipRequest++
    this.clear()
    this.stopSound()
    this.adapter.sound.close()
    this.clips.guide.set(undefined)
    this.clips.close = undefined
  }
}
