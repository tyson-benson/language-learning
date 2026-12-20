import {Component, input, type ApplicationRef} from '@angular/core'
import {attachFeature} from './feature.ts'
import {StudioIcon} from './icon.ts'

type Entry = {
  role: string
  text: string
  kana: string
  roman: string
  meaning: string
  usage: string
  note: string
}

@Component({
  selector:'studio-word-card',
  imports:[StudioIcon],
  host:{style:'display:contents'},
  template:`
    @let word = entry();
    <div class="wg-setting">
      <span class="wg-class" [attr.data-role]="word.role">{{label()}}</span>
      <button type="button" data-wg="close" aria-label="Close word guide"><svg studioIcon="close"></svg></button>
    </div>
    <div class="wg-head">
      <strong lang="ja">{{word.text}}</strong>
      <span>@if (word.kana !== word.text) {<span lang="ja">{{word.kana}}</span> · }{{word.roman}}</span>
    </div>
    <div id="wg-description">
      <b>{{word.meaning}}</b><p>{{word.usage}}</p><p>{{word.note}}</p>
    </div>
    <div class="wg-setting wg-actions">
      <button type="button" data-wg="listen"><svg studioIcon="audio"></svg> Hear word</button>
      <button type="button" data-wg="resume" hidden><svg studioIcon="play"></svg> {{practice() ? 'Resume line' : 'Resume lesson'}}</button>
    </div>
    <span role="status" id="wg-status"></span>
  `
})
class WordCard {
  readonly entry = input.required<Entry>()
  readonly label = input.required<string>()
  readonly practice = input.required<boolean>()
}

// One view per guide. Complete the render before the controller measures
// available space, synchronises the translations and moves keyboard focus.
export function mountWordCard(app: ApplicationRef, host: HTMLElement, practice: boolean) {
  const target = document.createElement('studio-word-card')
  const view = attachFeature(app, target, WordCard)
  view.setInput('practice', practice)
  host.replaceChildren(target)
  return {
    show(entry: Entry, label: string) {
      view.setInput('entry', entry)
      view.setInput('label', label)
      view.changeDetectorRef.detectChanges()
    },
    destroy() { view.destroy(); target.remove() }
  }
}
