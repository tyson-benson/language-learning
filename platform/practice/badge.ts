import {Component, ElementRef, input, output, signal, viewChild} from '@angular/core'
import {PracticeIcon, PracticeLinks, PracticeGuide, PracticePair, type PracticeReferences} from './shared.ts'
import type {SequenceAction, SequencePorts} from '../aobane/sequence.ts'
import {RecordButton, RecordingClip} from './recording.ts'

type Example = {clip: string; speaker: string}
type Option = {
  text: string
  japanese: boolean
  mark: 'check' | 'close' | null
  disabled: boolean
}
type Question = {
  kind: 'question'
  stamp: string
  stampIcon: 'bus' | 'mic'
  slip?: readonly string[]
  badges: boolean
  options: readonly Option[]
  hint?: string
  answer?: {feedback: string; model?: Example; next: string}
}
type Speaking = {
  kind: 'speaking'
  checked: boolean
  hint: boolean
  supported: boolean
  alternate: boolean
  examples: readonly Example[]
  feedback: string
  first: boolean
}
type Task = {
  locked: boolean
  label: string
  title: string
  prompt: string
  audio?: {label: string; status: string; transcript?: readonly Example[]}
} & (Question | Speaking)
type Summary = {
  kind: 'summary'
  title: string
  scores: readonly (readonly [string, string])[]
  deferred: boolean
  ending: string
  next: string
}

type RouteCheck = {
  kind: 'route'
  label: string
  title: string
  card?: readonly [string, string]
  prompt: string
  transcript?: string
  results?: readonly {name: string; feedback: string; scores: readonly (readonly [string, string])[]}[]
  actions: readonly {label: string; japanese?: boolean; style: 'choice' | 'link' | 'btn'; run(): void}[]
}

// One snapshot per decision or speaking turn. The controller owns the attempts,
// the recording and the audio completion event that unlocks the next action.
export interface BadgeApi {
  readonly id: string
  readonly title: string
  readonly stage: number
  readonly labels: readonly string[]
  readonly screen: Task | Summary | RouteCheck
  readonly beginCheck?: () => void
  closeCheck(): void
  readonly focus?: Parameters<SequencePorts['changed']>[0]
  readonly previous: boolean
  readonly showTools: boolean
  readonly links: PracticeReferences
  menu(): void
  review(): void
  continue(): void
  onAudioComplete(notify: (message: string) => void): void
  act(action: SequenceAction | {kind: 'record' | 'audio'}): void
}

@Component({
  selector: 'div[badgeExample]',
  imports: [PracticePair, PracticeIcon],
  template: `
    @let item = badgeExample();
    <div class="ar-speaker">{{item.speaker}}</div>
    <div [practicePair]="item.clip" [furigana]="true" style="display:contents"></div>
    <button type="button" class="link" #button data-bd="example" (click)="listen.emit(item.clip)" [attr.data-clip]="item.clip"><svg practiceIcon="audio"></svg> Listen</button>
  `
})
class BadgeExample {
  readonly button = viewChild.required<ElementRef<HTMLButtonElement>>('button')
  readonly badgeExample = input.required<Example>()
  readonly listen = output<string>()
}

@Component({
  selector: 'studio-badge',
  imports: [BadgeExample, PracticePair, RecordButton, RecordingClip, PracticeIcon, PracticeLinks, PracticeGuide],
  host: {style:'display:contents'},
  templateUrl: './badge.html'
})
export class BadgeComponent {
  readonly api = input.required<BadgeApi>()
  readonly completion = signal('')

  private readonly guide = viewChild.required<ElementRef<HTMLElement>>('guide')
  private readonly play = viewChild<ElementRef<HTMLButtonElement>>('play')
  private readonly next = viewChild<ElementRef<HTMLButtonElement>>('next')
  private readonly choices = viewChild<ElementRef<HTMLElement>>('choices')
  private readonly answerStatus = viewChild<ElementRef<HTMLElement>>('answerStatus')
  private readonly help = viewChild<BadgeExample>('help')

  guideRoot() { return this.guide().nativeElement }

  focusFeedback() {
    const focus = this.api().focus
    if (!focus) return false
    const target = focus === 'play' ? this.play()?.nativeElement
      : focus === 'next' ? this.next()?.nativeElement
      : focus === 'model' ? this.help()?.button().nativeElement
      : this.choices()?.nativeElement.querySelector<HTMLButtonElement>('button:enabled')
    target?.focus({preventScroll:true})
    target?.scrollIntoView({block:'nearest'})
    if (focus === 'next' || focus === 'retry') this.answerStatus()?.nativeElement.scrollIntoView({block:'nearest'})
    return true
  }

  ngOnInit() {
    this.api().onAudioComplete(message => this.completion.set(message))
  }
}
