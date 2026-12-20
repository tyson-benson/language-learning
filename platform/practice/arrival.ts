import {ChangeDetectorRef, Component, ElementRef, inject, input, output, signal, viewChild} from '@angular/core'
import {WordLine} from '../shared/words.ts'
import {focusAfterAnswer, PracticeIcon, PracticeLinks, PracticeEnglish, PracticeGuide, PracticeJapanese, type PracticeReferences} from './shared.ts'
import {RecordButton, RecordingClip} from './recording.ts'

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

type StationClip = {kind:'hear' | 'slow' | 'noise'; line:number}
type StationAction =
  | StationClip
  | {kind:'print' | 'tap' | 'choose' | 'badge'; index:number}
  | {kind:'prev' | 'next' | 'continue' | 'text' | 'shuffle' | 'swap' | 'record' | 'model' | 'independent' | 'supported' | 'later'}

interface StationFeedback {
  unlock(transcript: boolean): void
  beatCount(): number
  showBeats(count: number, message: string): void
  showName(index: number, name: string): void
  showVowels(vowels: string): void
  showMatch(message: string): void
  swapRoles(): void
  showModel(): void
}

export type ArrivalApi =
  | {
      kind: 'menu'
      heading: string
      title: string
      intro: string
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
      choice?: number
      act(action: StationAction, feedback: StationFeedback): void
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
      <button class="btn" data-ar="hear" (click)="listen.emit({kind:'hear',line:line.index})" [attr.data-line]="line.index"><svg practiceIcon="audio"></svg> Listen</button>
      <button class="btn outline" data-ar="slow" (click)="listen.emit({kind:'slow',line:line.index})" [attr.data-line]="line.index">Slow</button>
    </div>
  `
})
class StationExample {
  readonly stationExample = input.required<Line>()
  readonly listen = output<StationClip>()
}

@Component({
  selector: 'studio-arrival',
  imports: [RecordButton, RecordingClip, PracticeIcon, PracticeLinks, PracticeGuide, WordLine, PracticeJapanese, StationExample, StationLine],
  host: {style:'display:contents'},
  templateUrl: './arrival.html'
})
export class ArrivalComponent {
  readonly api = input.required<ArrivalApi>()
  private readonly changes = inject(ChangeDetectorRef)
  private readonly session = viewChild<ElementRef<HTMLElement>>('session')
  private readonly quiz = viewChild<ElementRef<HTMLElement>>('quiz')
  private readonly answers = viewChild<ElementRef<HTMLElement>>('answers')
  private readonly answerStatus = viewChild<ElementRef<HTMLElement>>('answerStatus')
  private readonly swappedRole = viewChild<ElementRef<HTMLElement>>('swappedRole')
  private readonly model = viewChild<ElementRef<HTMLElement>>('model')

  guideRoot() {
    const data = this.api()
    if (data.kind !== 'session') return
    if (data.step === 2) return this.quiz()?.nativeElement
    if (data.step === 0 || data.step === 3) return this.session()?.nativeElement
    return undefined
  }

  focusFeedback() {
    const data = this.api()
    if (data.kind !== 'session' || data.choice === undefined) return false
    focusAfterAnswer(this.answers()!.nativeElement, this.answerStatus()!.nativeElement, data.choice)
    return true
  }

  readonly listening = signal<'heard' | 'transcript' | undefined>(undefined)
  readonly beatCount = signal(0)
  readonly beatMessage = signal('')
  readonly printedNames = signal<Record<number, string>>({})
  readonly shuffledVowels = signal('')
  readonly badgeMatch = signal('')
  readonly swapped = signal(false)
  readonly modelShown = signal(false)
  readonly feedback: StationFeedback = {
    unlock: transcript => this.listening.set(transcript ? 'transcript' : 'heard'),
    beatCount: this.beatCount,
    showBeats: (count, message) => {
      this.beatCount.set(count)
      this.beatMessage.set(message)
    },
    showName: (index, name) => this.printedNames.update(names => ({...names, [index]: name})),
    showVowels: vowels => this.shuffledVowels.set(vowels),
    showMatch: message => this.badgeMatch.set(message),
    swapRoles: () => {
      this.swapped.set(true)
      // Make the visitor's question focusable in this click.
      this.changes.detectChanges()
      this.swappedRole()?.nativeElement.querySelector('button')?.focus()
    },
    showModel: () => {
      this.modelShown.set(true)
      this.changes.detectChanges()
      const model = this.model()?.nativeElement
      model?.focus({preventScroll:true})
      model?.scrollIntoView({block:'nearest'})
    }
  }
}
