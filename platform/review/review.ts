import {Component, ElementRef, Injector, afterNextRender, inject, input, signal, viewChild} from '@angular/core'
import {STUDIO} from '../dashboard/dashboard.ts'
import {StudioIcon} from '../shared/icon.ts'
import type {Rating, ReviewApi, ReviewCard} from './model.ts'
import {skillReview} from './skills.ts'
import {ReviewRun} from './run.ts'
import {limits, reviewLimitKey} from './preference.ts'

@Component({
  selector: 'studio-review',
  imports: [StudioIcon],
  host: {style: 'display:contents'},
  templateUrl: './review.html',
  styles: [`
    .pace{display:flex;flex-wrap:wrap;align-items:center;gap:6px 18px;margin:0 0 14px}
    .pace label,.pace .link{display:inline-flex;align-items:center;gap:7px;min-height:42px;font-size:15px}
    .pace select{font:inherit;color:var(--ink);padding:8px;background:white;border:1px solid var(--line);border-radius:9px}
    .pace input{accent-color:var(--teal);width:18px;height:18px;margin:0}
    .pace .small{flex-basis:100%}
    .pause{display:flex;justify-content:center;gap:14px;flex-wrap:wrap;align-items:center}
    .pause .link{min-height:44px}
    .skills{margin-top:16px}
    .skills summary,.skills .link{cursor:pointer;min-height:44px;font-weight:700;color:var(--teal);overflow-wrap:anywhere}
    .skills summary{padding:12px 0}
    .skills li{padding:10px 0;border-bottom:1px solid var(--line)}
    .skills ul{padding:0;list-style:none}
    .held{padding:10px 14px;background:var(--tint);border-radius:12px;margin-bottom:14px}
  `]
})
export class ReviewComponent {
  readonly api = input.required<ReviewApi>()
  private readonly injector = inject(Injector)
  private readonly nextAction = viewChild<ElementRef<HTMLButtonElement>>('nextAction')
  private readonly studio = inject(STUDIO)
  private readonly confirmRating = viewChild<ElementRef<HTMLButtonElement>>('confirmRating')
  private readonly firstRating = viewChild<ElementRef<HTMLButtonElement>>('firstRating')
  private readonly progress = this.studio.progress
  private readonly key = reviewLimitKey(this.studio)
  readonly account = !!this.progress.accountKey
  readonly run = new ReviewRun(this.progress.preferences?.().timeZone)
  readonly limits = limits
  readonly loading = signal(false)
  private loaded = false
  localOnly = false
  temporary = false
  confirm = false
  pending?: Rating
  retry?: ReviewCard
  retryShown = false
  readonly names = ['Again','Hard','Good']

  readonly canReviewSkills = !!this.progress.evidence
  readonly skills = signal<ReturnType<typeof skillReview> | null | undefined>(undefined)
  private request = 0

  async loadSkills(open: boolean) {
    const request = ++this.request
    this.skills.set(undefined)
    if (!open) return
    try {
      const history = await this.progress.evidence?.()
      if (request !== this.request) return
      const {reader} = this.studio
      if (!history || history.baseline.courseId !== reader.course.id || history.baseline.language !== reader.course.language) {
        this.skills.set(null)
        return
      }
      const sessions = reader.tracks.flatMap(t => reader.sessions(t.id))
      this.skills.set(skillReview(history,sessions,Date.now()))
    } catch {
      if (request === this.request) this.skills.set(null)
    }
  }

  practise(id: string) { this.studio.practice(id) }

  constructor() {
    if (!this.progress.openTool) return
    if (!this.key) { this.temporary = true; return }
    try { this.run.setLimit(localStorage.getItem(this.key)) } catch { this.temporary = true }
    if (this.run.limit) void this.countToday()
  }

  private async countToday() {
    if (this.loaded || this.loading()) return
    this.loading.set(true)
    try {
      const history = await this.progress.evidence?.()
      if (history) this.run.load(history.events)
      else this.localOnly = true
    } catch { this.localOnly = true }
    this.loaded = true
    this.loading.set(false)
  }

  setLimit(value: string) {
    if (!this.progress.openTool) return
    this.run.setLimit(value)
    this.pending = undefined
    if (this.run.limit) void this.countToday()
    if (!this.key) return
    try {
      if (this.run.limit) localStorage.setItem(this.key, String(this.run.limit))
      else localStorage.removeItem(this.key)
      this.temporary = false
    } catch { this.temporary = true }
  }

  extend(event: MouseEvent) {
    this.focusNext(event)
    this.run.extend()
  }

  undo(event: MouseEvent) {
    this.pending = undefined
    this.focusNext(event, this.firstRating)
  }

  select(id: number) {
    this.retry = undefined
    this.pending = undefined
    this.api().selectFilter(id)
  }

  pause(event: MouseEvent, id: string) {
    this.focusNext(event)
    this.run.paused.push(id)
    this.api().queue?.draw(this.run.paused)
  }

  restore(event: MouseEvent, all: boolean) {
    const queue = this.api().queue
    if (!queue) return
    this.focusNext(event)
    this.pending = undefined
    const id = this.run.restore(queue.held, all)
    queue.draw(this.run.paused, id)
  }

  startRetry(event: MouseEvent) {
    this.focusNext(event)
    this.api().queue?.stop()
    this.retryShown = false
    this.retry = this.run.missed.values().next().value
  }

  endRetry(event: MouseEvent, finished: boolean) {
    if (finished && this.retry) this.run.missed.delete(this.retry.id)
    this.startRetry(event)
    if (!finished) this.retry = undefined
  }

  // Saving the first card replaces the Explore button while the shelf is
  // still open. Resolve the current action when the learner returns.
  readonly returnTarget = () => this.nextAction()?.nativeElement

  private focusNext(event: MouseEvent, action = this.nextAction) {
    if (event.detail === 0) {
      afterNextRender(() => action()?.nativeElement.focus(), {injector: this.injector})
    }
  }

  advance(event: MouseEvent, rating?: Rating) {
    const deck = this.api()
    if (rating !== undefined && deck.queue && this.confirm && this.pending === undefined) {
      this.pending = rating
      this.focusNext(event, this.confirmRating)
      return
    }
    this.focusNext(event)
    if (this.retry) { this.retryShown = true; return }
    if (rating === undefined) deck.reveal()
    else if (!deck.queue) deck.grade(rating)
    else if (deck.card && deck.revealed) {
      this.pending = undefined
      this.run.record(deck.card, rating === 0)
      deck.queue.rate(rating)
    }
  }
}
