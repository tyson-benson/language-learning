import {Component, ElementRef, inject, input, type ApplicationRef} from '@angular/core'
import {attachFeature} from '../shared/feature.ts'
import {StudioIcon} from '../shared/icon.ts'
import {ClipHighlights, WordSettings} from '../shared/words.ts'
import type {PlayerApi, PlayerPage, PlayerState} from './model.ts'
import {script, type Boundary, type ScriptFrame} from './script.ts'
import {timeline, type Playhead} from './playhead.ts'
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
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement

  readonly playLine = (index: number) => {
    this.api().playLine(index)
    this.reveal()
  }

  recordingError(message: string) {
    // A failed tap deserves guidance. A speculative preload stays silent.
    if (message && navigator.serviceWorker?.controller &&
        (!navigator.onLine || window.frameElement?.hasAttribute('data-offline') ||
          new URLSearchParams(location.search).get('travel') === '1'))
      return 'Recording unavailable offline. Follow the transcript or reconnect and check Downloads on Learn.'
    return message
  }

  reveal() {
    const player = this.host.querySelector<HTMLElement>('.pod-main')!
    if (player.getBoundingClientRect().top < 0) player.scrollIntoView({block:'start'})
  }

  // Bind once to the controls in this player instance. No document-wide IDs
  // or old image callbacks can update a subsequent lesson.
  bindPlayhead() {
    const stage = this.host.querySelector<HTMLElement>('.pod-art')!
    const tick = timeline(this.host.querySelector<HTMLInputElement>('#pod-seek')!,
      this.host.querySelector<HTMLElement>('#pod-elapsed')!, this.api().script.clock)
    const slides = this.api().slides((...images) => {
      if (stage.isConnected) stage.replaceChildren(...images)
    })
    return (frame: Playhead) => {
      tick(frame)
      slides(frame)
    }
  }
}

export type Update = (state?: PlayerState, boundary?: Boundary, playhead?: Playhead) => void

export function mount(app: ApplicationRef, host: HTMLElement, page: PlayerPage) {
  const view = attachFeature(app, host, PlayerComponent)
  const project = script(page.api.script)
  try {
    view.setInput('api', page.api)
    view.setInput('state', page.state)
    view.changeDetectorRef.detectChanges()
    const tick = view.instance.bindPlayhead()
    const guide = view.injector.get(ClipHighlights)
    const update: Update = (state, boundary, playhead) => {
      if (state) view.setInput('state', state)
      if (boundary) view.setInput('frame', project(boundary))
      if (state || boundary) view.changeDetectorRef.detectChanges()
      if (playhead) tick(playhead)
    }
    return {update, guide, destroy:() => view.destroy()}
  } catch (error) {
    view.destroy()
    throw error
  }
}
