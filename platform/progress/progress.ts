import {Component, computed, input} from '@angular/core'
import {StudioIcon} from '../shared/icon.ts'
import {TrackSwitcherComponent} from '../shared/track-switcher.ts'
import {practiceSummary, type ProgressApi} from './model.ts'

@Component({
  selector: 'studio-progress',
  imports: [TrackSwitcherComponent, StudioIcon],
  host: {style: 'display:contents'},
  templateUrl: './progress.html'
})
export class ProgressComponent {
  readonly api = input.required<ProgressApi>()
  readonly summary = computed(() => practiceSummary(this.api()))
}
