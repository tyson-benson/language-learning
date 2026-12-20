import {Component, input, signal, type ApplicationRef} from '@angular/core'
import {attachFeature} from './shared/feature.ts'
import {StudioIcon} from './shared/icon.ts'

const pages = [
  ['learn', 'Learn'], ['curriculum', 'Curriculum'], ['review', 'Review'], ['progress', 'Progress']
] as const
export type Navigation = {page: typeof pages[number][0]; due: number}

// The shared nav element delegates clicks to the same course router in both views.
@Component({
  selector: 'studio-navigation',
  host: {style:'display:contents'},
  template: `
    @let current = state();
    @for (item of pages; track item[0]) {
      <button [attr.data-page]="item[0]" [attr.aria-current]="current.page === item[0] ? 'page' : null">{{item[1]}}@if (item[0] === 'review' && current.due) {<span class="badge">{{current.due}}</span>}</button>
    }
  `
})
class NavigationComponent {
  readonly pages = pages
  readonly state = input.required<Navigation>()
}

export function mountNavigation(app: ApplicationRef, container: HTMLElement) {
  const target = document.createElement('studio-navigation')
  const view = attachFeature(app, target, NavigationComponent)
  container.replaceChildren(target)
  return {
    update(state: Navigation) {
      view.setInput('state', state)
      view.changeDetectorRef.detectChanges()
    },
    destroy: () => view.destroy()
  }
}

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
