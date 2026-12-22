import {Component, computed, input, output, signal} from '@angular/core'
import type {StudyEvidence} from '../evidence.ts'
import type {Studio} from '../studio.ts'
import {periods, studyInsights, type Period} from './model.ts'

@Component({
  selector: 'studio-insights',
  templateUrl: './insights.html',
  styleUrl: './insights.css'
})
export class InsightsComponent {
  readonly studio = input.required<Studio>()
  readonly dismiss = output<void>()
  readonly periods = periods
  readonly days = signal<Period>(30)
  readonly track = signal('')
  readonly episode = signal('')
  readonly course = computed(() => this.studio().reader)
  readonly sessions = computed(() => this.course().tracks
    .filter(t => !this.track() || t.id === this.track())
    .flatMap(t => this.course().sessions(t.id)))
  readonly episodes = computed(() => [...new Set(this.sessions().map(s => s.episode))])
  private readonly source = signal<StudyEvidence | null | undefined>(undefined)
  private readonly now = Date.now()
  readonly zone = computed(() => this.studio().progress.preferences?.().timeZone ||
    Intl.DateTimeFormat().resolvedOptions().timeZone)
  readonly result = computed(() => {
    const source = this.source()
    if (!source) return source
    const list = this.sessions().filter(s => !this.episode() || s.episode === this.episode())
    try { return studyInsights(source, list, this.now, this.days(), this.zone(), !this.track()) }
    catch { return null }
  })
  readonly due = computed(() => this.studio().reviews.summary(this.now).due)
  readonly wholeMinutes = (ms: number) => ms < 60_000 ? '<1' : Math.floor(ms / 60_000)
  readonly tip = new Map([
    ['Reading', 'Read the whole line once before checking individual words.'],
    ['Listening', 'Listen once before opening the transcript.'],
    ['Speaking', 'Try saying your reply before you reveal the model.'],
    ['Recall', 'Say the line from memory before checking the model.']
  ])
  readonly start = computed(() => {
    const list = this.sessions().filter(s => !this.episode() || s.episode === this.episode())
    return list.find(s => s.started && !s.done) ?? list.find(s => !s.done) ?? list[0]
  })

  async ngOnInit() {
    try {
      const source = await this.studio().progress.evidence?.()
      this.source.set(source && source.baseline.courseId === this.course().course.id &&
        source.baseline.language === this.course().course.language ? source : null)
    } catch { this.source.set(null) }
  }

  practise(id: string) {
    const studio = this.studio()
    this.dismiss.emit()
    studio.practice(id)
  }

  review() {
    const studio = this.studio()
    this.dismiss.emit()
    studio.reviews.open()
  }
}
