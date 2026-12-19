import {Component, input} from '@angular/core'
import {StudioIcon} from '../shared/icon.ts'
import type {PlayerApi, PlayerState} from './model.ts'

@Component({
  selector: 'studio-player',
  imports: [StudioIcon],
  host: {style:'display:contents'},
  templateUrl: './player.html'
})
export class PlayerComponent {
  readonly api = input.required<PlayerApi>()
  readonly state = input.required<PlayerState>()
}
