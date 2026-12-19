import {Component, input, type ApplicationRef} from '@angular/core'
import {attachFeature} from './shared/feature.ts'
import {CurriculumComponent} from './curriculum/curriculum.ts'
import {ProgressComponent} from './progress/progress.ts'
import {ReviewComponent} from './review/review.ts'
import type {Page} from './pages.ts'

@Component({
  selector:'studio-study',
  imports:[CurriculumComponent, ReviewComponent, ProgressComponent],
  host:{style:'display:contents'},
  template:`
    @if (page(); as current) {
      @switch (current.name) {
        @case ('curriculum') { <studio-curriculum [api]="current.api" /> }
        @case ('review') { <studio-review [api]="current.api" /> }
        @case ('progress') { <studio-progress [api]="current.api" /> }
      }
    }
  `
})
class Study {
  readonly page = input<Page>()
}

export function mount(app: ApplicationRef, host: HTMLElement, read: () => Page) {
  const view = attachFeature(app, host, Study)
  return {
    refresh() { view.setInput('page',read()) },
    destroy() { view.destroy() }
  }
}
