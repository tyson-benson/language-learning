import {Component, Directive, ElementRef, inject, input, InjectionToken, type OnChanges} from '@angular/core'
import {paths} from '../shared/icon.ts'

const marks = {
  ...paths,
  check:'m4 12 5 5L20 6',
  close:'M5 5l14 14M19 5 5 19',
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

type Kind = 'japanese' | 'english' | 'pair' | 'controls'
type Settings = {furigana?: boolean; optional?: boolean; showEnglish?: boolean; context?: string}
export type RenderWords = (host: HTMLElement, kind: Kind, clip: string, settings: Settings) => void
export const RENDER_WORDS = new InjectionToken<RenderWords>('Course word renderer')

// Let the same dictionary, aligned text and audio highlighter own the contents
// of these nodes in both views. Inputs are clip IDs, never arbitrary markup.
@Directive({selector:'[practiceWords]'})
export class PracticeWords implements OnChanges {
  private readonly host = inject(ElementRef<HTMLElement>)
  private readonly render = inject(RENDER_WORDS)
  readonly kind = input.required<Kind>()
  readonly practiceWords = input.required<string>()
  readonly settings = input<Settings>({})
  ngOnChanges() {
    this.render(this.host.nativeElement, this.kind(), this.practiceWords(), this.settings())
  }
}
