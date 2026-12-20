import {Component, ElementRef, Injector, afterNextRender, inject, input, viewChild} from '@angular/core'
import {StudioIcon} from '../shared/icon.ts'
import type {Rating, ReviewApi} from './model.ts'

@Component({
  selector: 'studio-review',
  imports: [StudioIcon],
  host: {style: 'display:contents'},
  templateUrl: './review.html'
})
export class ReviewComponent {
  readonly api = input.required<ReviewApi>()
  private readonly injector = inject(Injector)
  private readonly nextAction = viewChild<ElementRef<HTMLButtonElement>>('nextAction')

  // Saving the first card replaces the Explore button while the shelf is
  // still open. Resolve the current action when the learner returns.
  readonly returnTarget = () => this.nextAction()?.nativeElement

  advance(event: MouseEvent, rating?: Rating) {
    // Reveal and grade remove the activated button. Keep keyboard users at
    // the next action, and leave the scroll position alone on a touch reveal.
    if (event.detail === 0) {
      afterNextRender(() => this.nextAction()?.nativeElement.focus(), {injector: this.injector})
    }
    if (rating === undefined) this.api().reveal()
    else this.api().grade(rating)
  }
}
