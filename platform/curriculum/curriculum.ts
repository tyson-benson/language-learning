import {Component, computed, input, linkedSignal} from '@angular/core'
import {StudioIcon} from '../shared/icon.ts'
import {TrackSwitcherComponent} from '../shared/track-switcher.ts'
import {curriculum, filterArcs, moduleDetails, type CurriculumApi} from './model.ts'

@Component({
  selector: 'studio-curriculum',
  imports: [TrackSwitcherComponent, StudioIcon],
  host: {style: 'display:contents'},
  templateUrl: './curriculum.html'
})
export class CurriculumComponent {
  readonly api = input.required<CurriculumApi>()
  readonly plan = computed(() => curriculum(this.api()))
  // A new level resets filters. Adding a card or returning from the shelf must
  // preserve the current story, open modules and the learner's scroll position.
  private readonly path = computed(() => this.plan().path)
  readonly choice = linkedSignal({source: this.path, computation: (): string => ''})
  readonly list = computed(() => filterArcs(this.plan(), this.choice()))
  readonly details = moduleDetails
  readonly tips = [
    'Start by recognising what sounds familiar and what suits a first meeting.',
    'Try each idea with a different listener. Notice how the relationship changes your choice of words.',
    'Listen for changes in role, distance and intent. Try to explain the choice before checking the note.'
  ]

  // Native details toggles outside Angular. Re-evaluate the open state on
  // that event so only visible modules build their episode controls.
  onToggle(panel: HTMLDetailsElement) {
    if (!panel.open) this.api().stopAudio()
  }

  filter(choice: string) {
    this.api().stopAudio()
    this.choice.set(choice)
  }
}
