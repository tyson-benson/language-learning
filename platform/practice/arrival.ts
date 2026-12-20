import {Component, input} from '@angular/core'
import {WordLine} from '../shared/words.ts'
import {PracticeIcon, PracticeLinks, PracticeEnglish, PracticeGuide, PracticeJapanese, type PracticeReferences} from './shared.ts'

type Line = {
  index: number
  speaker: string
  clip: string
  ja: string
  reading?: string
  roman?: string
}

type Activity =
  | {kind: 'discover'; goal: string; lines: readonly Line[]; coach: string; pattern: readonly string[]}
  | {
      kind: 'quiz'
      label: string
      prompt: string
      audio?: Line
      revealed: boolean
      locked: boolean
      options: readonly {label: string; ja: boolean; wrong: boolean; right: boolean; disabled: boolean}[]
      feedback: string
      next: string
    }
  | {kind: 'speak'; prompt: string; check: string; vowels: string; models: readonly Line[]; coach?: string}
  | {kind: 'complete'; scores: readonly (readonly [string,string])[]; deferred: boolean; next: string}

export type ArrivalApi =
  | {
      kind: 'menu'
      done: number
      next: number
      action: string
      sessions: readonly {
        id: string; number: string; title: string; goal: string; time: string; badge: string; done: boolean
      }[]
      leave(): void
      start(index: number): void
    }
  | {
      kind: 'session'
      id: string
      title: string
      position: string
      audioLabel?: string
      stages: readonly string[]
      step: number
      activity: Activity
      links: PracticeReferences
      menu(): void
      listen(): void
      review(): void
      act(event: MouseEvent): void
    }

@Component({
  selector: 'div[stationLine]',
  imports: [WordLine, PracticeJapanese, PracticeEnglish],
  host: {class:'wg-pair', '[attr.data-word-clip]':'stationLine().clip'},
  template: `
    @let line = stationLine();
    <div class="jp" lang="ja" [clip]="line.clip" [studioWords]="line.clip | practiceJapanese"></div>
    @if (line.reading && line.reading !== line.ja) { <div class="ar-reading" lang="ja">{{line.reading}}</div> }
    @if (line.roman) { <div class="ar-roman">{{line.roman}}</div> }
    <p class="wg-en" [clip]="line.clip" [studioWords]="line.clip | practiceEnglish"></p>
  `
})
class StationLine {
  readonly stationLine = input.required<Line>()
}

@Component({
  selector: 'div[stationExample]',
  imports: [StationLine, PracticeIcon],
  host: {class:'ar-example'},
  template: `
    @let line = stationExample();
    <div class="ar-speaker">{{line.speaker}}</div>
    <div [stationLine]="line"></div>
    <div class="ar-controls">
      <button class="btn" data-ar="hear" [attr.data-line]="line.index"><svg practiceIcon="audio"></svg> Listen</button>
      <button class="btn outline" data-ar="slow" [attr.data-line]="line.index">Slow</button>
    </div>
  `
})
class StationExample {
  readonly stationExample = input.required<Line>()
}

@Component({
  selector: 'studio-arrival',
  imports: [PracticeIcon, PracticeLinks, PracticeGuide, WordLine, PracticeJapanese, StationExample, StationLine],
  host: {style:'display:contents'},
  templateUrl: './arrival.html'
})
export class ArrivalComponent {
  readonly api = input.required<ArrivalApi>()
}
