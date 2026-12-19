import {Component, input} from '@angular/core'
import {ShelfIcon, ShelfLinks, ShelfHear, ShelfSave, type TopicLink, type Word} from './shared.ts'

type Cell = {symbol:string; partner:string; index:number; roman:string}

export type KanaPage = {
  kind:'kana'
  tab:string
  label:string
  groups:readonly TopicLink[]
  both:boolean
  roman:boolean
  cells:readonly (Cell|null)[]
  selected?:Word
  hint:string
  related:readonly TopicLink[]
}

@Component({
  selector:'studio-kana',
  host:{style:'display:contents'},
  imports:[ShelfIcon, ShelfLinks, ShelfHear, ShelfSave],
  templateUrl:'./kana.html'
})
export class KanaComponent {
  readonly api = input.required<KanaPage>()
}
