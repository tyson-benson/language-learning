import {Component, ElementRef, Injectable, InjectionToken, effect, inject, signal} from '@angular/core'
import {createApplication} from '@angular/platform-browser'
import {dashboard, type Mount, type Session, type Studio} from '../studio.ts'

const STUDIO = new InjectionToken<Studio>('Learning studio')

@Injectable()
class LearnerDashboard {
  readonly studio = inject(STUDIO)
  readonly model = signal(dashboard(this.studio, Date.now()))
  readonly online = signal(navigator.onLine)
  readonly message = signal('')

  refresh() {
    this.online.set(navigator.onLine)
    this.model.set(dashboard(this.studio, Date.now()))
  }

  async download() {
    const {backup} = this.studio.progress
    if (!backup) return
    this.message.set('Preparing backup…')
    try {
      const json = await backup()
      const url = URL.createObjectURL(new Blob([json], {type:'application/json'}))
      const link = document.createElement('a')
      link.href = url
      link.download = this.studio.reader.course.id + '-progress-' + new Date().toISOString().slice(0,10) + '.json'
      link.click()
      setTimeout(() => URL.revokeObjectURL(url), 30000)
      this.message.set('Backup prepared. Keep the downloaded file somewhere safe.')
    } catch {
      this.message.set('Backup unavailable. Check that your progress is saved on this device.')
    }
  }
}

@Component({
  selector: 'learning-dashboard',
  templateUrl: './dashboard.html',
  styleUrl: './dashboard.css'
})
class DashboardComponent {
  readonly state = inject(LearnerDashboard)
  readonly model = this.state.model
  readonly studio = this.state.studio
  readonly reader = this.studio.reader
  readonly showAll = signal(false)

  constructor() {
    // Touch devices have no hover. Prime only the primary listening action.
    const host = inject(ElementRef<HTMLElement>).nativeElement
    effect(() => {
      const next = this.model().next
      if (host.isConnected && next?.audio && !next.started) {
        this.studio.media.prepare(next.id)
      }
    })
  }

  chooseTrack(track: string) {
    this.showAll.set(false)
    this.studio.selectTrack(track)
    this.state.refresh()
  }
  playLabel(item: Session) {
    return item.audio?.position ? 'Resume audio' : item.audio?.finished ? 'Replay audio' : 'Play audio'
  }
  practiceLabel(item: Session) {
    return item.started ? 'Resume practice' : item.done ? 'Practise again' : 'Start practice'
  }
}

export const mount: Mount = async (host, studio) => {
  const app = await createApplication({
    providers: [{provide: STUDIO, useValue: studio}, LearnerDashboard]
  })
  try {
    const view = app.bootstrap(DashboardComponent, host)
    return {
      refresh: () => view.instance.state.refresh(),
      destroy: () => app.destroy()
    }
  } catch (error) {
    app.destroy()
    throw error
  }
}
