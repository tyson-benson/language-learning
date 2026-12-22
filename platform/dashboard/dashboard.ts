import {Component, ElementRef, Injectable, InjectionToken, computed, effect, inject, signal} from '@angular/core'
import {TrackSwitcherComponent, type TrackPicker} from '../shared/track-switcher.ts'
import {dashboard, type Session, type Studio} from '../studio.ts'

export const STUDIO = new InjectionToken<Studio>('Learning studio')

@Injectable()
export class LearnerDashboard {
  readonly studio = inject(STUDIO)
  readonly model = signal(dashboard(this.studio, Date.now()))
  readonly online = signal(navigator.onLine)
  readonly message = signal('')

  refresh() {
    this.online.set(navigator.onLine)
    this.model.set(dashboard(this.studio, Date.now()))
  }

  async download() {
    const {backup, downloadJson} = this.studio.progress
    if (!backup || !downloadJson) return
    this.message.set('Preparing backup…')
    try {
      downloadJson(this.studio.reader.course.id + '-progress', await backup())
      this.message.set('Backup prepared. Keep the downloaded file somewhere safe.')
    } catch {
      this.message.set('Backup unavailable. Check that your progress is saved on this device.')
    }
  }
}

@Component({
  selector: 'studio-learn',
  imports: [TrackSwitcherComponent],
  templateUrl: './dashboard.html',
  styleUrl: './dashboard.css'
})
export class DashboardComponent {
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

  readonly picker = computed<TrackPicker>(() => ({
    options:this.reader.tracks,
    selected:this.model().track.id,
    select:id => this.chooseTrack(id)
  }))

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
