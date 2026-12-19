import {Component, inject, input, type ApplicationRef} from '@angular/core'
import {attachFeature} from '../shared/feature.ts'
import {ArrivalComponent, type ArrivalApi} from './arrival.ts'
import {BadgeComponent, type BadgeApi} from './badge.ts'
import {PilotComponent, type PilotApi} from './pilot.ts'
import {RENDER_WORDS, type RenderWords} from './shared.ts'

export type PracticePage = {words: RenderWords} & (
  | {kind:'arrival'; api: ArrivalApi}
  | {kind:'badge'; api: BadgeApi}
  | {kind:'pilot'; api: PilotApi}
)

@Component({
  selector:'studio-practice',
  imports:[ArrivalComponent, BadgeComponent, PilotComponent],
  host:{style:'display:contents'},
  providers:[{provide:RENDER_WORDS, useFactory:(): RenderWords => inject(Practice).page().words}],
  template:`
    @if (page(); as current) {
      @switch (current.kind) {
        @case ('arrival') { <studio-arrival [api]="current.api" /> }
        @case ('badge') { <studio-badge [api]="current.api" /> }
        @case ('pilot') { <studio-pilot [api]="current.api" /> }
      }
    }
  `
})
class Practice {
  readonly page = input.required<PracticePage>()
}

// Each exercise has its own lifetime, but shares the shell's application.
export function mount(app: ApplicationRef, host: HTMLElement, page: PracticePage) {
  const view = attachFeature(app, host, Practice)
  try {
    view.setInput('page', page)
    view.changeDetectorRef.detectChanges()
    return () => view.destroy()
  } catch (error) {
    view.destroy()
    throw error
  }
}
