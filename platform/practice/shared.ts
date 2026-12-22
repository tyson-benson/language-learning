import {Component, inject, input, InjectionToken, Pipe} from '@angular/core'
import {paths} from '../shared/icon.ts'
import {WordLine, WordSettings, type WordParts} from '../shared/words.ts'

const marks = {
  ...paths,
  check:'m4 12 5 5L20 6',
  bus:'M6 3h12a2 2 0 0 1 2 2v13H4V5a2 2 0 0 1 2-2ZM4 6h16M4 13h16M7 16h1m8 0h1M6 18v3m12-3v3',
  train:'M5 11h14M5 6h14M9 18l-4 4m10-4 4 4M8 21h8M12 6v5M9 14h.4m5.2 0h.4',
  mic:'M5 10v2a7 7 0 0 0 14 0v-2M12 19v3'
}

@Component({
  selector:'svg[practiceIcon]',
  host:{
    viewBox:'0 0 24 24', 'aria-hidden':'true', fill:'none', stroke:'currentColor',
    'stroke-width':'1.8', 'stroke-linecap':'round', 'stroke-linejoin':'round'
  },
  template:`
    @let name = practiceIcon();
    @if (name === 'train') { <svg:rect x="5" y="2" width="14" height="16" rx="4"/> }
    @if (name === 'mic') { <svg:rect x="9" y="2" width="6" height="13" rx="3"/> }
    <svg:path [attr.d]="marks[name]" [attr.stroke]="name === 'play' ? 'none' : null" [attr.fill]="name === 'play' ? 'currentColor' : null"/>
  `
})
export class PracticeIcon {
  readonly marks = marks
  readonly practiceIcon = input.required<keyof typeof marks>()
}

export interface PracticeReferences {
  topics: readonly {id: string; title: string}[]
  way?: {id: string; label: string; style: string}
  open(id: string, trigger: HTMLElement): void
}

@Component({
  selector:'practice-links',
  host:{style:'display:contents'},
  imports:[PracticeIcon],
  template:`
    @let data = api();
    @if (data.way; as way) {
      <button #ways type="button" class="ways-open" aria-haspopup="dialog" (click)="data.open(way.id, ways)">
        <span class="ways-badge ways-{{way.style}}">{{way.label}}</span><span><svg practiceIcon="talk"></svg> Ways to say it</span>
      </button>
    }
    @if (data.topics.length) {
      <div class="fd-links">
        <button #topics class="fd-label" type="button" aria-haspopup="dialog" (click)="data.open('topics', topics)"><svg practiceIcon="book"></svg> Foundations</button>
        @for (topic of data.topics; track topic.id) {
          <button #sheet type="button" aria-haspopup="dialog" (click)="data.open(topic.id, sheet)">{{topic.title}}<svg practiceIcon="chev"></svg></button>
        }
      </div>
    }
  `
})
export class PracticeLinks {
  readonly api = input.required<PracticeReferences>()
}

export type PracticeWords = {
  parts: WordParts
  roles: readonly (readonly [string, string])[]
}
export const PRACTICE_WORDS = new InjectionToken<PracticeWords>('Practice words')

// Pure pipes keep the same word nodes during retries and playback, and
// project a fresh line when the learner switches replies or contexts.
@Pipe({name:'practiceJapanese'})
export class PracticeJapanese {
  private readonly parts = inject(PRACTICE_WORDS).parts
  transform(clip: string, furigana = false) {
    return this.parts.japanese(clip, furigana, true)
  }
}

@Pipe({name:'practiceEnglish'})
export class PracticeEnglish {
  private readonly parts = inject(PRACTICE_WORDS).parts
  transform(clip: string, context?: string) {
    return this.parts.english(clip, context)
  }
}

@Component({
  selector:'[practicePair]',
  imports:[WordLine, PracticeJapanese, PracticeEnglish],
  template:`
    <div class="wg-pair" [attr.data-word-clip]="practicePair()">
      <p class="jp" lang="ja" [class.large]="furigana()" [clip]="practicePair()" [studioWords]="practicePair() | practiceJapanese:furigana()"></p>
      <p class="wg-en" [class.wg-extra]="optional()" [clip]="practicePair()" [studioWords]="practicePair() | practiceEnglish:context()"></p>
    </div>
  `
})
export class PracticePair {
  readonly practicePair = input.required<string>()
  readonly furigana = input(false)
  readonly optional = input(false)
  readonly context = input<string>()
}

@Component({
  selector:'[practiceGuide]',
  imports:[WordSettings],
  template:`
    <div style="display:contents" [studioGuide]="roles" [showEnglish]="showEnglish()"></div>
    <aside id="wg-card" aria-label="Word guide" hidden></aside>
  `
})
export class PracticeGuide {
  readonly roles = inject(PRACTICE_WORDS).roles
  readonly showEnglish = input(false)
}

// Keep the next action visible after the selected answer becomes disabled.
// A station retry at the end of a list stays near the feedback.
export function focusAfterAnswer(answers: HTMLElement, feedback: HTMLElement, from = -1) {
  const options = Array.from(answers.querySelectorAll('button'))
  const target = feedback.querySelector('button')
    ?? options.find((item,i)=>i>from && !item.disabled)
    ?? options.reverse().find(item=>!item.disabled)
  target?.focus({preventScroll:true})
  feedback.scrollIntoView({block:'nearest'})
  target?.scrollIntoView({block:'nearest'})
}
