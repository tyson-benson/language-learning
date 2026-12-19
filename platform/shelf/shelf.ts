import {Component, input, type ApplicationRef} from '@angular/core'
import {attachFeature} from '../shared/feature.ts'
import {KanaComponent, type KanaPage} from './kana.ts'
import {LibraryComponent, type LibraryPage} from './library.ts'
import {LessonComponent, type LessonPage} from './lesson.ts'
import {WaysComponent, type WaysPage} from './ways.ts'

export type ShelfPage = {
  revision: number
  back: boolean
  content: KanaPage | LibraryPage | LessonPage | WaysPage
}

@Component({
  selector:'studio-shelf',
  imports:[KanaComponent, LibraryComponent, LessonComponent, WaysComponent],
  host:{style:'display:contents'},
  template:`
    @if (page().back) { <button type="button" class="link ways-back" data-fd="back-ways">Return to Ways to say it</button> }
    @for (snapshot of [page()]; track snapshot.revision) {
      @let screen = snapshot.content;
      @switch (screen.kind) {
        @case ('kana') { <studio-kana [api]="screen"/> }
        @case ('library') { <studio-library [api]="screen"/> }
        @case ('lesson') { <studio-topic [api]="screen"/> }
        @case ('ways') { <studio-ways [api]="screen"/> }
      }
    }
  `
})
class ShelfComponent {
  readonly page = input.required<ShelfPage>()
}

// Navigation starts a fresh set of native details, prompts and focus targets.
// In-place updates keep the search input, its selection and the scroll offset.
export function mount(app: ApplicationRef, host: HTMLElement) {
  const view = attachFeature(app, host, ShelfComponent)
  return {
    update(page: ShelfPage) {
      view.setInput('page', page)
      view.changeDetectorRef.detectChanges()
    },
    destroy: () => view.destroy()
  }
}
