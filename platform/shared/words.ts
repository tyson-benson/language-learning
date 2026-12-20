import {Component, Injectable, computed, inject, input, signal} from '@angular/core'
import {StudioIcon} from './icon.ts'
import type {WordCard} from './word-card.ts'

type Token = {
  model: string
  slot: number
  text: string
  lang: 'ja' | 'en'
  role: string
  label: string
  suffix?: string
  ruby?: readonly {base: string; reading?: string}[]
}

// Negative slots are context supplied by the translation. They follow the
// audio but do not open a dictionary entry for a Japanese word.
export type WordPart = string | {slot: number; text: string} | Token
export interface WordParts {
  japanese(clip: string, furigana?: boolean, practice?: boolean): readonly WordPart[]
  english(clip: string, context?: string): readonly WordPart[]
  host(cue: {text: string; mentions?: readonly string[]}): readonly WordPart[]
}

@Component({
  selector: 'button[studioToken]',
  host: {
    type:'button', class:'wg-token',
    '(click)':'guide()?.pin($event)',
    '(pointerenter)':'guide()?.hover($event)',
    '(pointerleave)':'guide()?.later()',
    '[attr.lang]':'word().lang', '[attr.aria-label]':'word().label',
    '[attr.data-model]':'word().model', '[attr.data-slot]':'word().slot', '[attr.data-role]':'word().role'
  },
  template: `
    @if (word().ruby; as parts) {
      @for (part of parts; track $index) {
        @if (part.reading) {<ruby>{{part.base}}<rt>{{part.reading}}</rt></ruby>}
        @else {{{part.base}}}
      }
    } @else {{{word().text}}}
  `
})
class WordButton {
  readonly guide = inject(ClipHighlights).guide
  readonly word = input.required<Token>({alias:'studioToken'})
}

// Each mounted player or exercise owns its short clips. A late callback
// from a previous exercise can only update that exercise's signal.
@Injectable()
export class ClipHighlights {
  readonly guide = signal<WordCard | undefined>(undefined)
  close?: () => void
  ngOnDestroy() { this.close?.() }

  readonly current = signal<{clip: string; slot: number} | null>(null)
  readonly follow = (clip: string, slot: number) => {
    this.current.set(slot < 0 ? null : {clip, slot})
  }
}

@Component({
  selector:'[studioWords]',
  imports:[WordButton],
  host:{studioWords:''},
  template:`
    @for (part of studioWords(); track identity($index, part)) {
      @if (typeof part === 'string') {{{part}}}
      @else if ('model' in part) {
        @if (part.suffix) {
          <span class="wg-tied"><button [studioToken]="part" [class.wg-spoken]="part.slot === active()"></button>{{part.suffix}}</span>
        } @else {
          <button [studioToken]="part" [class.wg-spoken]="part.slot === active()"></button>
        }
      } @else {
        <span class="wg-context" [attr.data-slot]="part.slot" [class.wg-spoken]="part.slot === active()">{{part.text}}</span>
      }
    }
  `
})
export class WordLine {
  readonly studioWords = input.required<readonly WordPart[]>()
  readonly spoken = input<number | null>(null)
  readonly clip = input<string>()
  private readonly clips = inject(ClipHighlights)
  readonly active = computed(() => {
    const clip = this.clip()
    if (!clip) return this.spoken()
    const current = this.clips.current()
    return current?.clip === clip ? current.slot : null
  })

  // Do not recycle a pinned or focused button into a different sentence.
  // Each word keeps the same object while only the playback position moves.
  identity(index: number, part: WordPart) {
    return typeof part === 'string' ? index : part
  }
}

export type GuideSample = {
  id: string
  title: string
  japanese: readonly WordPart[]
  english: readonly WordPart[]
}

// The shared guide controller owns preferences and sample playback. Keep the
// inputs in place when switching delivery, chapter or language visibility.
@Component({
  selector:'[studioGuide]',
  host:{studioGuide:''},
  imports:[StudioIcon, WordLine],
  templateUrl:'./word-settings.html'
})
export class WordSettings {
  readonly guide = inject(ClipHighlights).guide
  readonly studioGuide = input.required<readonly (readonly [string, string])[]>()
  readonly showEnglish = input(true)
  readonly samples = input<readonly GuideSample[]>([])
}
