import {Component, input} from '@angular/core'
import {PracticeIcon, PracticeLinks, PracticeWords, type PracticeReferences} from './shared.ts'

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
  locked: boolean
}
type Task = {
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

// One snapshot per decision or speaking turn. The controller owns the attempts,
// the recording and the audio completion event that unlocks the next action.
export interface BadgeApi {
  readonly id: string
  readonly title: string
  readonly stage: number
  readonly labels: readonly string[]
  readonly screen: Task | Summary
  readonly previous: boolean
  readonly showTools: boolean
  readonly links: PracticeReferences
  menu(): void
  review(): void
  continue(): void
  act(event: MouseEvent): void
}

@Component({
  selector: 'div[badgeExample]',
  imports: [PracticeWords, PracticeIcon],
  template: `
    @let item = badgeExample();
    <div class="ar-speaker">{{item.speaker}}</div>
    <div [practiceWords]="item.clip" kind="pair" [settings]="{furigana:true}" style="display:contents"></div>
    <button type="button" class="link" data-bd="example" [attr.data-clip]="item.clip"><svg practiceIcon="audio"></svg> Listen</button>
  `
})
class BadgeExample {
  readonly badgeExample = input.required<Example>()
}

@Component({
  selector: 'studio-badge',
  imports: [BadgeExample, PracticeIcon, PracticeLinks, PracticeWords],
  host: {style:'display:contents'},
  templateUrl: './badge.html'
})
export class BadgeComponent {
  readonly api = input.required<BadgeApi>()
}
