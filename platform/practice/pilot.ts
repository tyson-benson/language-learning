import {ChangeDetectorRef, Component, inject, input, signal} from '@angular/core'
import {PracticeIcon, PracticeLinks, PracticeGuide, PracticePair, type PracticeReferences} from './shared.ts'
import {RecordButton, RecordingClip} from './recording.ts'

type Quiz = {
  q: string
  context: string
  lines?: readonly string[]
  opts: readonly string[]
  ja?: boolean
}
type Reply = {
  clip: string
  speaker: string
  follow: string
  alternate: boolean
  example: string
  criteria: readonly string[]
}
type Result = {correct: boolean; message: string}
type Activity =
  | {kind:'expression'; speaker: string; phrase: string; about: string; romaji?: string; notice: string; ways: PracticeReferences}
  | {kind:'quiz'; question: Quiz; reply?: string}
  | {kind:'speaking'; prompt: string; model: string}
  | {kind:'complete'; summary: string; checkpoint: string}

export interface PilotApi {
  level: string
  ref: string
  episode: number
  title: string
  subtitle: string
  step: number
  activity: Activity
  links: PracticeReferences
  leave(): void
  review(): void
  move(step: number): void
  play(slot: 'phrase' | 'reply' | 'answer' | 'last', slow?: boolean): void
  listen(slow: boolean): void
  markTranscript(): void
  choose(index: number): Result
  focusAnswer(): void
  record(): void
  markModel(): void
  turn(swap: boolean): Reply
  hearReply(): void
  compare(): void
  rate(result: 'independent' | 'supported' | 'later'): void
}

@Component({
  selector:'studio-pilot',
  imports:[RecordButton, RecordingClip, PracticeIcon, PracticeLinks, PracticeGuide, PracticePair],
  host:{style:'display:contents'},
  templateUrl:'./pilot.html'
})
export class PilotComponent {
  readonly api = input.required<PilotApi>()
  private readonly changes = inject(ChangeDetectorRef)
  readonly roman = signal(false)
  readonly attempts = new Map<number,boolean>()
  readonly result = signal<Result | undefined>(undefined)
  readonly reply = signal<Reply | undefined>(undefined)
  readonly comparing = signal(false)
  readonly transcriptVisible = signal(false)
  readonly modelVisible = signal(false)

  choose(index: number) {
    if (this.result()?.correct || this.attempts.has(index)) return
    const result = this.api().choose(index)
    this.attempts.set(index, result.correct)
    this.result.set(result)
    this.changes.detectChanges()
    this.api().focusAnswer()
  }

  nextTurn(swap: boolean) {
    this.comparing.set(false)
    this.reply.set(this.api().turn(swap))
    // Register the new word nodes before the first playback callback.
    this.changes.detectChanges()
    this.api().hearReply()
  }

  compare() {
    this.comparing.set(true)
    this.changes.detectChanges()
    this.api().compare()
  }
}
