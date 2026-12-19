import {Component, input} from '@angular/core'
import {ShelfIcon, ShelfLinks, type TopicLink} from './shared.ts'

type Skill = 'compare' | 'notice' | 'say'
type Version = {
  index: number
  audience: string
  style: string
  label: string
  text: string
  reading?: string
  roman?: string
  saved: boolean
}
type Panel =
  | {view:'compare'; versions: readonly Version[]; roman?: boolean; detail: string; hint: string; related: readonly TopicLink[]}
  | {view:'notice'; index: number; text: string; audiences: readonly string[]}
  | {view:'say'; audience: string}
  | {view:'answer'; version: Version; note: string; feedback?: string}

export type WaysPage = {
  kind: 'ways'
  ref: string
  title: string
  gloss: string
  active: Skill
  modes: readonly (readonly [Skill, string])[]
  panel: Panel
}

@Component({
  selector:'section[wayVersion]',
  imports:[ShelfIcon],
  host:{class:'way-line'},
  template:`
    @let line = wayVersion();
    <div class="way-context"><b>{{line.audience}}</b><span class="ways-badge ways-{{line.style}}">{{line.label}}</span></div>
    <p class="jp" lang="ja">{{line.text}}</p>
    @if (line.reading) { <p class="way-sound" lang="ja">{{line.reading}}</p> }
    @if (line.roman) { <p class="way-roman">{{line.roman}}</p> }
    <div class="way-buttons">
      <button type="button" data-fd="way-hear" [attr.data-i]="line.index" [attr.aria-label]="'Listen · ' + line.audience">
        <svg shelfIcon="audio"></svg> Listen
      </button>
      <button type="button" data-fd="way-slow" [attr.data-i]="line.index" [attr.aria-label]="'Slow · ' + line.audience">Slow</button>
      <button type="button" data-fd="way-save" [attr.data-i]="line.index" [disabled]="line.saved"
              [attr.aria-label]="(line.saved ? 'In review · ' : 'Add to review · ') + line.audience">
        <svg [shelfIcon]="line.saved ? 'check' : 'plus'"></svg>{{line.saved ? 'In review' : 'Review'}}
      </button>
    </div>
  `
})
class WayVersion {
  readonly wayVersion = input.required<Version>()
}

@Component({
  selector:'studio-ways',
  imports:[WayVersion, ShelfIcon, ShelfLinks],
  host:{style:'display:contents'},
  templateUrl:'./ways.html'
})
export class WaysComponent {
  readonly api = input.required<WaysPage>()
}
