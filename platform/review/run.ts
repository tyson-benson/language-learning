import type {LearningEvent} from '../learning-events.ts'
import type {ReviewCard} from './model.ts'

export const limits = [1, 5, 10, 20, 30, 50]
export function reviewLimit(value: string | null) {
  return limits.includes(Number(value)) ? Number(value) : 0
}

// Rebuild today's total from real rating events only. Legacy summaries have
// no day, and revealing, pausing and retrying are never rating events.
export class ReviewRun {
  private readonly date: Intl.DateTimeFormat
  private readonly totals = new Map<string, number>()
  private bonusDay = ''
  private bonus = 0
  readonly missed = new Map<string, ReviewCard>()
  paused: string[] = []
  limit = 0

  constructor(timeZone?: string) {
    this.date = new Intl.DateTimeFormat('en-CA',{timeZone})
  }

  load(events: readonly LearningEvent[]) {
    const seen = new Set<string>()
    const counts = new Map<string, number>()
    for (const event of events) {
      if (event.type !== 'review' || seen.has(event.eventId)) continue
      seen.add(event.eventId)
      const key = this.date.format(event.occurredAt)
      counts.set(key, (counts.get(key) ?? 0) + 1)
    }
    // A limit may have been turned on after a rating in this same visit.
    for (const [day,count] of counts) this.totals.set(day, Math.max(count, this.totals.get(day) ?? 0))
  }

  progress(now = Date.now()) {
    const day = this.date.format(now)
    const done = this.totals.get(day) ?? 0
    const target = this.limit + (day === this.bonusDay ? this.bonus : 0)
    return {done, target, full: this.limit > 0 && done >= target}
  }

  extend(now = Date.now()) {
    this.bonus = this.progress(now).done + 5 - this.limit
    this.bonusDay = this.date.format(now)
  }

  record(card: ReviewCard, again: boolean, now = Date.now()) {
    const day = this.date.format(now)
    this.totals.set(day, (this.totals.get(day) ?? 0) + 1)
    if (again) this.missed.set(card.id, card)
    else this.missed.delete(card.id)
  }

  setLimit(value: string | null) {
    this.bonus = 0
    this.limit = reviewLimit(value)
  }

  // Undo applies to the most recent pause visible in this track.
  restore(held: readonly string[], all: boolean) {
    const visible = new Set(held)
    const last = [...this.paused].reverse().find(id => visible.has(id))
    this.paused = this.paused.filter(id => all ? !visible.has(id) : id !== last)
    return last
  }
}
