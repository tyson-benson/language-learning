import {Component, InjectionToken, inject, signal} from '@angular/core'
import {createApplication} from '@angular/platform-browser'
import {CurriculumComponent} from './curriculum/curriculum.ts'
import {DashboardComponent, LearnerDashboard, STUDIO} from './dashboard/dashboard.ts'
import {PlayerComponent} from './player/player.ts'
import {ProgressComponent} from './progress/progress.ts'
import {ReviewComponent} from './review/review.ts'
import type {Page} from './pages.ts'
import type {Mount} from './studio.ts'

const CURRENT_PAGE = new InjectionToken<() => Page>('Current learning page')

@Component({
  selector: 'learning-dashboard',
  imports: [DashboardComponent, CurriculumComponent, ReviewComponent, ProgressComponent, PlayerComponent],
  host: {style:'display:contents'},
  template: `
    @let current = page();
    @switch (current.name) {
      @case ('player') { <studio-player [api]="current.api" [state]="current.state" /> }
      @case ('learn') { <studio-learn /> }
      @case ('curriculum') { <studio-curriculum [api]="current.api" /> }
      @case ('review') { <studio-review [api]="current.api" /> }
      @case ('progress') { <studio-progress [api]="current.api" /> }
    }
  `
})
class LearnerShell {
  private readonly read = inject(CURRENT_PAGE)
  private readonly dashboard = inject(LearnerDashboard)
  readonly page = signal(this.read())
  refresh() {
    const page = this.read()
    if (page.name === 'learn') this.dashboard.refresh()
    this.page.set(page)
  }
}

export const mount: Mount = async (host, studio, currentPage = () => ({name:'learn'})) => {
  const app = await createApplication({
    providers: [
      {provide: STUDIO, useValue: studio},
      {provide: CURRENT_PAGE, useValue: currentPage},
      LearnerDashboard
    ]
  })
  try {
    const view = app.bootstrap(LearnerShell, host)
    return {
      refresh: immediate => {
        view.instance.refresh()
        if (immediate) view.changeDetectorRef.detectChanges()
      },
      destroy: () => app.destroy()
    }
  } catch (error) {
    app.destroy()
    throw error
  }
}
