import {Component, computed, input, output, signal, type ApplicationRef} from '@angular/core'
import type {StudyEvidence} from '../evidence.ts'
import type {Studio} from '../studio.ts'
import {attachFeature} from '../shared/feature.ts'
import {relatedGoal} from './references.ts'
import type {studyTotals} from './totals.ts'
import type {studyInsights, Period} from './model.ts'

// The bridge loads the course's growing list of skills alongside this view.
declare const LearningMilestones: typeof import('./milestones.ts')

@Component({
  selector: 'studio-insights',
  templateUrl: './insights.html',
  styleUrl: './insights.css'
})
export class InsightsComponent {
  readonly studio = input.required<Studio>()
  readonly dismiss = output<void>()
  analyse!: typeof studyInsights
  combine!: typeof studyTotals
  readonly scope = signal('course')
  readonly totals = computed(() => {
    const source = this.source()
    if (!source || this.scope()==='course') return
    const days = this.days(), zone = this.zone()
    const full = this.analyse(source,[],this.now,days,zone,true)
    const {all,rows,missing,localOnly} = this.combine(source,full,this.now,days,zone)
    const language = source.baseline.language.toLowerCase()
    const single = this.scope()==='language'
    const selected = single ? rows.filter(r=>r.language===language) : rows
    return {summary:single ? selected[0]! : all, rows:selected, localOnly,
      partial:single ? missing.has(language) : missing.size>0}
  })
  readonly periods = [30,90,180] as const
  readonly visible = signal(3)
  readonly more = (n: number) => n + 6
  readonly paces = [
    {key:'natural',label:'Natural'}, {key:'clear',label:'Clear'},
    {key:'practice',label:'Sound it out'}, {key:'guided',label:'Guided'}
  ] as const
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
    try { return this.analyse(source, list, this.now, this.days(), this.zone(), !this.track()) }
    catch { return null }
  })
  readonly attempts = computed(() => {
    const rows = this.result()?.skills ?? []
    return {independent:rows.reduce((n,row) => n + row.independent,0), total:rows.reduce((n,row) => n + row.total,0)}
  })
  readonly milestones = computed(() => {
    const report = this.result(), source = this.source()
    if (!report || !source) return []
    return LearningMilestones.studyMilestones(source.baseline, this.sessions(), report.independent, report.finished)
      .map(row => ({...row, goal:relatedGoal(row)}))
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
      const source = await this.studio().progress.evidence?.('enrolled')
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

// The report and its authored examples load only when requested. The daily
// plan and this view use the same replay and first-attempt rules.
export function mount(app: ApplicationRef, host: HTMLElement, studio: Studio, close: () => void, analyse: typeof studyInsights,
  combine: typeof studyTotals) {
  const target = document.createElement('studio-insights')
  host.append(target)
  const view = attachFeature(app, target, InsightsComponent)
  try {
    view.instance.analyse = analyse
    view.instance.combine = combine
    view.setInput('studio', studio)
    view.instance.dismiss.subscribe(close)
    view.changeDetectorRef.detectChanges()
    return () => view.destroy()
  } catch (error) {
    view.destroy()
    throw error
  }
}
