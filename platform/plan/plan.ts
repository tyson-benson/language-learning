import {Component, computed, input, output, signal} from '@angular/core'
import {ConversationComponent} from '../conversation/conversation.ts'
import type {Scene} from '../conversation/scenes.ts'
import type {Studio} from '../studio.ts'
import {reviewLimitKey, reviewLimit} from '../review/preference.ts'
import {dailyPlan, fitPlan, type Suggestion} from './model.ts'

type Changes = {
  mode: 'goal' | 'short' | 'custom'
  custom: number
  skipped: string[]
  order: string[]
}
const defaults = (): Changes => ({mode:'goal', custom:10, skipped:[], order:[]})
// Editing a plan never changes course history. Keep choices in this tab
// while returning from activities, and forget them at the next local day.
const choices = new WeakMap<Studio,{scope:string; edits:Changes}>()

@Component({
  selector: 'studio-plan',
  imports: [ConversationComponent],
  templateUrl: './plan.html',
  styleUrl: './plan.css'
})
export class DailyPlanComponent {
  readonly revision = signal<Scene | undefined>(undefined)
  readonly studio = input.required<Studio>()
  readonly dismiss = output<void>()
  readonly model = signal<ReturnType<typeof dailyPlan> | undefined>(undefined)
  readonly edits = signal(defaults())
  private scope = ''

  readonly minutes = computed(() => {
    const {mode,custom} = this.edits()
    if (mode === 'goal') return this.model()?.remaining ?? 0
    if (mode === 'short') return 5
    return Number.isInteger(custom) && custom >= 1 && custom <= 120 ? custom : 0
  })
  readonly options = computed(() => {
    const {order,skipped} = this.edits()
    const available = (this.model()?.items ?? []).filter(step => !skipped.includes(step.id))
    if (!order.length) return available
    const rank = (item: Suggestion) => order.includes(item.id) ? order.indexOf(item.id) : order.length
    return available.sort((a,b) => rank(a) - rank(b))
  })
  readonly plan = computed(() => fitPlan(this.options(), this.minutes()))

  async ngOnInit() {
    const studio = this.studio()
    const history = await studio.progress.evidence?.('enrolled').catch(() => undefined)
    let limit = 0
    if (studio.progress.accountKey) {
      const key = reviewLimitKey(studio)
      try { if (key) limit = reviewLimit(localStorage.getItem(key)) } catch { /* Use the normal queue. */ }
    }
    const model = dailyPlan(studio, Date.now(), history, limit)
    const previous = choices.get(studio)
    this.scope = JSON.stringify([studio.progress.accountKey ?? history?.baseline.learnerId, studio.reader.course.id, model.track.id, model.today, model.zone])
    if (previous?.scope === this.scope) this.edits.set(previous.edits)
    this.model.set(model)
  }

  change(update: Partial<Changes>) {
    const edits = {...this.edits(), ...update}
    choices.set(this.studio(), {scope:this.scope, edits})
    this.edits.set(edits)
  }
  reset() { this.change(defaults()) }
  skip(item: Suggestion) {
    this.change({skipped:[...this.edits().skipped, item.id]})
  }
  swap(index: number) {
    const order = this.options().map(item => item.id)
    const visible = this.plan().steps.length
    // Draw the first alternative, then cycle the old step to the end.
    const old = order[index]!
    if (visible < order.length) {
      order[index] = order.splice(visible,1)[0]!
      order.push(old)
    } else {
      const next = (index + 1) % order.length
      order[index] = order[next]!
      order[next] = old
    }
    this.change({order})
  }

  launch(kind: Suggestion['kind'], session?: string) {
    const studio = this.studio()
    this.dismiss.emit()
    if (kind === 'review') studio.reviews.open()
    else if (kind === 'audio' && session) studio.media.play(session)
    else if (session) studio.practice(session)
  }
}
