import {Component, input, type ApplicationRef} from '@angular/core'
import {attachFeature} from '../shared/feature.ts'
import {StudioIcon} from '../shared/icon.ts'
import {ClipHighlights, WordSettings} from '../shared/words.ts'
import type {PlayerApi, PlayerPage, PlayerState} from './model.ts'
import {script, type Boundary, type ScriptFrame} from './script.ts'
import {Caption, Transcript} from './script-view.ts'

@Component({
  selector: 'studio-player',
  providers: [ClipHighlights],
  imports: [StudioIcon, WordSettings, Caption, Transcript],
  host: {style:'display:contents'},
  templateUrl: './player.html'
})
class PlayerComponent {
  readonly api = input.required<PlayerApi>()
  readonly state = input.required<PlayerState>()
  readonly frame = input<ScriptFrame>()
}

export type Update = (state?: PlayerState, boundary?: Boundary) => void

export function mount(app: ApplicationRef, host: HTMLElement, page: PlayerPage) {
  const view = attachFeature(app, host, PlayerComponent)
  const project = script(page.api.script)
  const update: Update = (state, boundary) => {
    if (state) view.setInput('state', state)
    if (boundary) view.setInput('frame', project(boundary))
    view.changeDetectorRef.detectChanges()
  }
  try {
    view.setInput('api', page.api)
    update(page.state)
    return {update, highlight:view.injector.get(ClipHighlights).follow, destroy:() => view.destroy()}
  } catch (error) {
    view.destroy()
    throw error
  }
}
