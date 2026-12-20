import {Component, input, signal, type ApplicationRef} from '@angular/core'
import {attachFeature} from './shared/feature.ts'
import {StudioIcon} from './shared/icon.ts'

export type DialogModel = {
  kind: 'audio'
  language: string
  slow: boolean
  samples: readonly {name: string; clip: string}[]
  example: {name: string; clip: string}
  play(clip: string): void
  setSlow(slow: boolean): void
  close(): void
} | {
  kind: 'reset'
  confirm(): void
  close(): void
}

@Component({
  selector: 'studio-dialog',
  imports: [StudioIcon],
  host: {style:'display:contents'},
  templateUrl: './dialog.html'
})
class DialogComponent {
  readonly model = input.required<DialogModel>()
  readonly warning = signal('')
}

export function mountDialog(app: ApplicationRef, dialog: HTMLDialogElement, model: DialogModel) {
  const target = document.createElement('studio-dialog')
  const view = attachFeature(app, target, DialogComponent)
  try {
    view.setInput('model', model)
    view.changeDetectorRef.detectChanges()
    dialog.replaceChildren(target)
  } catch (error) {
    view.destroy()
    throw error
  }
  return {
    warn: (message: string) => view.instance.warning.set(message),
    destroy() { view.destroy(); target.remove() }
  }
}
