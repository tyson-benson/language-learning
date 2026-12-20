import {Component, input} from '@angular/core'
import {StudioIcon} from '../shared/icon.ts'
import type {PracticeReferences} from '../practice/shared.ts'

type SceneGroup = {
  level: string
  options: readonly {slot: number; label: string}[]
}
type Line = {
  speaker: string
  mine: boolean
  japanese?: string
  reading?: string
  english?: string
  card: string
  saved: boolean
}

// Scene order and persistent slots are distinct. The adapter supplies the
// display labels, visible cues and stable review IDs for this reading mode.
export interface ReaderApi {
  slot: number
  groups: readonly SceneGroup[]
  completed: string
  heading: string
  title: string
  setting: string
  roles: readonly string[]
  role: string
  playing: boolean
  recorded: boolean
  english: boolean
  kana?: boolean
  lines: readonly Line[]
  note: string
  links: PracticeReferences
  lessons: {index:number, title:string}[]
  previous?: number
  nextLabel: string
  leave(): void
  open(slot: string | number): void
  chooseRole(role: string): void
  play(): void
  setEnglish(checked: boolean): void
  setKana(checked: boolean): void
  reveal(index: number): void
  listen(index: number): void
  translate(index: number): void
  save(index: number): void
  practise(index: number): void
  next(): void
}

@Component({
  selector:'studio-reader',
  imports:[StudioIcon],
  host:{style:'display:contents'},
  templateUrl:'./reader.html'
})
export class ReaderComponent {
  readonly api = input.required<ReaderApi>()
}
