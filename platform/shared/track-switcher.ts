import {Component, input} from '@angular/core'
import {StudioIcon, type Icon} from './icon.ts'

export interface TrackPicker {
  options: readonly {id: string; title: string; icon: Icon}[]
  selected: string
  select(id: string): void
}

@Component({
  selector: 'studio-tracks',
  imports: [StudioIcon],
  host: {style:'display:contents'},
  template: `
    <div class="routes tracks" role="group" aria-label="Course track">
      @for (track of api().options; track track.id) {
        <button class="route" [attr.aria-pressed]="track.id === api().selected" (click)="api().select(track.id)">
          <svg [studioIcon]="track.icon"></svg><span>{{track.title}}</span>
        </button>
      }
    </div>
  `
})
export class TrackSwitcherComponent {
  readonly api = input.required<TrackPicker>()
}
