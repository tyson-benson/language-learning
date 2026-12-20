import {Component, input, type ApplicationRef} from '@angular/core'
import {createApplication} from '@angular/platform-browser'
import {DashboardComponent, LearnerDashboard, STUDIO} from './dashboard/dashboard.ts'
import {StudioRoot, type Navigation, type Status, type FrameActions} from './frame.ts'
import {attachFeature} from './shared/feature.ts'
import type {Studio} from './studio.ts'

export {mountDialog} from './controls.ts'
export {mountShelfDialog} from './shelf-dialog.ts'
export {mountWordCard} from './shared/word-card.ts'

export async function start() {
  let studio: Studio
  const app = await createApplication({
    providers: [{provide: STUDIO, useFactory: () => studio}, LearnerDashboard]
  })
  try {
    const root = app.bootstrap(StudioRoot, document.body)
    const render = () => root.changeDetectorRef.detectChanges()
    return {
      app,
      connect(actions: FrameActions, services: Studio) {
        studio = services
        root.instance.actions.set(actions)
        render()
      },
      navigate(state: Navigation) {
        root.instance.navigation.set(state)
        render()
      },
      report(status: Status) {
        root.instance.status.set(status)
        render()
      }
    }
  } catch (error) {
    app.destroy()
    throw error
  }
}

export function mountLearn(app: ApplicationRef, host: HTMLElement) {
  const view = attachFeature(app, host, DashboardComponent)
  return {
    refresh() {
      view.instance.state.refresh()
      view.changeDetectorRef.detectChanges()
    },
    destroy: () => view.destroy()
  }
}

type Message = {text: string; controls?: {id: string; retry(): void; back(): void}}
@Component({
  selector:'studio-message',
  template:`
    <section class="narrow">
      @if (message().controls; as controls) {
        <p role="alert">{{message().text}}</p>
        <button class="btn" [id]="controls.id" (click)="controls.retry()">Try again</button>
        <button class="link" (click)="controls.back()">All lessons</button>
      } @else {
        <p role="status">{{message().text}}</p>
      }
    </section>
  `
})
class ScreenMessage {
  readonly message = input.required<Message>()
}

export function mountMessage(app: ApplicationRef, host: HTMLElement, message: Message) {
  const view = attachFeature(app, host, ScreenMessage)
  view.setInput('message', message)
  view.changeDetectorRef.detectChanges()
  return () => view.destroy()
}

// The isolated rendering benchmark and the optional classic profile editor
// have no course root. Neither can replace the page's active application.
export async function mount(host: HTMLElement, studio: Studio) {
  const app = await createApplication({
    providers: [{provide: STUDIO, useValue: studio}, LearnerDashboard]
  })
  const view = mountLearn(app, host)
  view.refresh()
  return {app, refresh:view.refresh, destroy:() => app.destroy()}
}
export const toolsApplication = () => createApplication()
