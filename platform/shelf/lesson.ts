import {Component, input} from '@angular/core'
import {
  ShelfHear, ShelfIcon, ShelfLinks, ShelfReading, ShelfSave,
  type TopicLink, type Word
} from './shared.ts'

type Guide = {
  screen: 'guide'
  intro: string
  point: string
  example: Word
  tip: string
  cue?: {question: string; line: string; detail: string}
  count: number
  related: readonly TopicLink[]
}
type Sheet = {
  screen: 'sheet'
  dictionary: boolean
  rows: readonly (Word & {colour?: string})[]
}
type Skills = {
  screen: 'skills'
  skills: readonly {label: string; description: string}[]
}
type Question = {
  screen: 'question'
  label: string
  task: string
  prompt: 'read' | 'listen' | 'say'
  text: string
  answer?: Word
}
type Summary = {
  screen: 'summary'
  recalled: number
  skill: string
  rows: readonly Word[]
}

export type LessonPage = {
  kind: 'lesson'
  group: string
  title: string
  roman: boolean
  views: readonly {id: string; label: string; active: boolean}[]
} & (Guide | Sheet | Skills | Question | Summary)

@Component({
  selector:'studio-topic',
  imports:[ShelfHear, ShelfIcon, ShelfLinks, ShelfReading, ShelfSave],
  host:{style:'display:contents'},
  styles:[`
    [data-word-save]{display:inline-flex;align-items:center;justify-content:center;gap:5px;color:var(--teal)}
    button[data-word-save]{width:40px;height:40px;border-radius:50%;background:var(--tint)}
    button[data-word-save]:hover{background:#cde9dd}
  `],
  templateUrl:'./lesson.html'
})
export class LessonComponent {
  readonly api = input.required<LessonPage>()
}
