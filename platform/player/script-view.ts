import {Component, input} from '@angular/core'
import {StudioIcon} from '../shared/icon.ts'
import {WordLine} from '../shared/words.ts'
import type {ScriptFrame} from './script.ts'

@Component({
  selector:'[studioCaption]',
  imports:[WordLine],
  host:{studioCaption:'', '[attr.data-caption]':'studioCaption()?.layout'},
  template:`
    @if (studioCaption(); as frame) {
      @let cue = frame.caption;
      <span id="pod-who">{{cue.who}}</span>
      <p id="pod-words" [attr.lang]="cue.japanese ? 'ja' : 'en'" [studioWords]="cue.words" [spoken]="frame.slot"></p>
      <span id="pod-beats" lang="ja" aria-hidden="true" [hidden]="!cue.beats.length">
        @for (beat of cue.beats; track $index) {
          @if (beat[1]) {<span [attr.data-mark]="$index" [class.sounding]="$index === frame.mark">{{beat[1]}}</span>}
        }
      </span>
      <span id="pod-reading">{{cue.reading}}</span>
      <span id="pod-gloss" class="wg-en" [studioWords]="cue.gloss" [spoken]="frame.slot"></span>
    }
  `
})
export class Caption {
  readonly studioCaption = input<ScriptFrame>()
}

@Component({
  selector:'[studioTranscript]',
  host:{studioTranscript:''},
  imports:[StudioIcon, WordLine],
  templateUrl:'./transcript.html'
})
export class Transcript {
  readonly studioTranscript = input<ScriptFrame>()
  readonly playLine = input.required<(index: number) => void>()

  activate(event: MouseEvent, index: number) {
    // The dictionary owns word buttons. The timestamp, speaker and row body
    // all point to the same cue, including translated speech.
    if (event.target instanceof Element && event.target.closest('.wg-token')) return
    this.playLine()(index)
  }
}
