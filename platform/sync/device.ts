import {validateEvent, type LearningEvent, type LearningScope, type LegacySummary} from '../learning-events.ts'
import {batchLimit, checkSeed, fingerprint, same, SyncError, type Ack, type Issue, type Page, type Partition,
  type Seed, type Transport, type WireEvent} from './protocol.ts'
import {project} from './projection.ts'

// Capture against a shared clock sample plus elapsed time. A wall clock change
// after connecting must not move an offline review to another day.
export function studyClock(sample: number, elapsed: () => number) {
  const start = elapsed()
  return () => Math.floor(sample + Math.max(0, elapsed() - start))
}

export type Schedule = Parameters<typeof project>[3]
export type LocalJournal = {
  scope: LearningScope
  device: string
  generation: number
  confirmed: Map<string, LearningEvent>
  receiptIds: string[]
  queue: Map<string, LearningEvent>
  seed?: Seed
  words?: import('./words.ts').WordState
  pendingSeed?: Seed
  lastSync?: number
  retired?: boolean
}

export function journal(scope: LearningScope, device: string, generation: number): LocalJournal {
  return {scope:{...scope}, device, generation, confirmed:new Map(), receiptIds:[], queue:new Map()}
}

function check(ok: boolean): asserts ok {
  if (!ok) throw new SyncError('invalid')
}

function wire({learnerId, ...event}: LearningEvent): WireEvent { return event }

export function progress(state: LocalJournal, now: number, schedule: Schedule) {
  const seed = state.seed ?? state.pendingSeed
  const legacy: LegacySummary | undefined = seed && {...state.scope, completed:seed.completed,
    cards:seed.cards, reviewCount:seed.reviewCount}
  return project([...state.confirmed.values(), ...state.queue.values()],state.scope,now,schedule,legacy)
}

// The UI owns the lifetime of the journal. Closing a login cancels network
// work without discarding the local outbox. Never rebind it to another owner.
export class Device {
  private readonly state: LocalJournal
  private readonly partition: Partition
  private readonly transport: Transport
  private readonly session: AbortSignal
  private readonly notify: () => void
  private readonly now: () => number
  private readonly retry: () => void
  private flight?: Promise<void>
  private timer?: ReturnType<typeof setTimeout>
  private failures = 0
  issue?: Issue
  online = true

  constructor(state: LocalJournal, transport: Transport, session: AbortSignal, notify = () => {},
    now = Date.now, retry?: () => void) {
    check(state.scope.learnerId === transport.learnerId)
    this.state = state
    this.transport = transport
    this.session = session
    this.notify = notify
    this.now = now
    this.retry = retry ?? (() => void this.sync())
    const {language,courseId} = state.scope
    this.partition = {version:1, language, courseId, generation:state.generation}
    session.addEventListener('abort', () => clearTimeout(this.timer), {once:true})
  }

  get pending() { return this.state.queue.size + (this.state.pendingSeed ? 1 : 0) }
  get status() {
    if (this.session.aborted) return 'expired'
    if (this.state.retired) return 'deleted'
    if (this.flight) return 'syncing'
    if (this.issue) return this.issue
    if (this.pending) return 'queued'
    return this.state.lastSync === undefined ? 'device' : 'synced'
  }

  private guard(connected = true) {
    if (connected && !this.online) throw new SyncError('offline')
    if (this.session.aborted) throw new SyncError('expired')
    if (this.state.retired) throw new SyncError('deleted')
  }

  // Stage a complete set or nothing. Only enqueue locally created events.
  queue(items: readonly LearningEvent[], seed?: Seed) {
    this.guard(false)
    const {scope, device, confirmed, queue} = this.state
    if (seed) {
      checkSeed(seed, scope, device)
      const previous = this.state.seed ?? this.state.pendingSeed
      if (previous && fingerprint(previous) !== fingerprint(seed)) throw new SyncError('conflict')
    }
    const staged = new Map<string,LearningEvent>()
    for (const event of items) {
      validateEvent(event)
      check(event.deviceId === device && event.learnerId === scope.learnerId &&
        event.language === scope.language && event.courseId === scope.courseId)
      const prior = confirmed.get(event.eventId) ?? queue.get(event.eventId) ?? staged.get(event.eventId)
      if (!prior) staged.set(event.eventId,{...event})
      else if (!same(prior,event)) throw new SyncError('conflict')
    }
    if (seed && !this.state.seed) this.state.pendingSeed = structuredClone(seed)
    for (const [id,e] of staged) queue.set(id,e)
    this.notify()
  }

  private verify(message: Partition) {
    this.guard()
    check(message.version === 1 && message.language === this.partition.language &&
      message.courseId === this.partition.courseId && message.generation === this.partition.generation)
  }

  private accept(page: Page) {
    this.verify(page)
    const {confirmed, scope, queue, seed, pendingSeed} = this.state
    check(Array.isArray(page.events) && page.events.length <= batchLimit &&
      page.after === confirmed.size && page.next === page.after + page.events.length &&
      typeof page.more === 'boolean' && (!page.more || page.events.length > 0))
    if (page.seed) {
      checkSeed(page.seed, scope)
      const prior = seed ?? pendingSeed
      if (prior && fingerprint(prior) !== fingerprint(page.seed)) throw new SyncError('conflict')
    } else check(!seed)
    const additions = new Map<string,LearningEvent>()
    for (const item of page.events) {
      check(!Object.hasOwn(item,'learnerId') && item.language === scope.language &&
        item.courseId === scope.courseId && !confirmed.has(item.eventId) && !additions.has(item.eventId))
      const event = {...item, learnerId:scope.learnerId}
      validateEvent(event)
      const local = queue.get(event.eventId)
      if (local && !same(local,event)) throw new SyncError('conflict')
      additions.set(event.eventId,event)
    }
    // The cursor is the count of fully validated, contiguous receipts.
    if (page.seed) this.state.seed = structuredClone(page.seed)
    for (const [id,event] of additions) {
      confirmed.set(id,event)
      this.state.receiptIds.push(id)
    }
  }

  private async refresh() {
    let page: Page
    do {
      this.guard()
      page = await this.transport.pull({...this.partition,after:this.state.confirmed.size,limit:batchLimit})
      this.accept(page)
    } while (page.more)
  }

  private verifyAck(ack: Ack, events: LearningEvent[], seed?: Seed) {
    this.verify(ack)
    check(ack.seedKey === seed?.key && Array.isArray(ack.receipts) && ack.receipts.length === events.length)
    for (const [index, receipt] of ack.receipts.entries()) {
      check(receipt.eventId === events[index]!.eventId &&
        Number.isSafeInteger(receipt.receivedAt) && receipt.receivedAt >= 0 &&
        typeof receipt.cursor === 'string' && /^[1-9]\d*$/.test(receipt.cursor) && Number.isSafeInteger(+receipt.cursor))
    }
  }

  private async exchange() {
    const state = this.state
    let races = 0
    do {
      this.guard()
      const events: LearningEvent[] = []
      for (const event of state.queue.values()) {
        events.push(event)
        if (events.length === batchLimit) break
      }
      const seed = state.pendingSeed
      let ack: Ack | undefined
      if (events.length || seed) {
        try {
          ack = await this.transport.push({...this.partition,after:state.confirmed.size,
            events:events.map(wire), ...(seed ? {seed:structuredClone(seed)} : {})})
        } catch (error) {
          if (!(error instanceof SyncError) || error.issue !== 'stale' || ++races > 3) throw error
          await this.refresh()
          continue
        }
        this.verifyAck(ack,events,seed)
      }
      await this.refresh()
      this.guard()
      if (ack) {
        // Never jump the pull cursor to the last acknowledgement. There may
        // be intervening work from another device, or a lost response.
        for (const receipt of ack.receipts) check(state.receiptIds[Number(receipt.cursor)-1] === receipt.eventId)
        if (seed) {
          check(state.seed?.key === seed.key)
          delete state.pendingSeed
        }
        for (const e of events) state.queue.delete(e.eventId)
        races = 0
      }
    } while (this.pending)
    state.lastSync = this.now()
  }

  setOnline(value: boolean) {
    this.online = value
    this.issue = undefined
    if (value) return this.sync()
    clearTimeout(this.timer)
    this.notify()
    return Promise.resolve()
  }

  sync(): Promise<void> {
    if (this.flight) return this.flight
    clearTimeout(this.timer)
    if (!this.online || this.session.aborted || this.state.retired) return Promise.resolve()
    this.issue = undefined
    this.flight = Promise.resolve().then(() => this.exchange()).then(() => {
      this.failures = 0
    }).catch(error => {
      if (this.session.aborted || !this.online) return
      this.issue = error instanceof SyncError ? error.issue : 'invalid'
      if (this.issue === 'deleted') {
        this.state.retired = true
        this.state.queue.clear()
        this.state.confirmed.clear()
        this.state.receiptIds.length = 0
        delete this.state.words
        delete this.state.lastSync
        delete this.state.seed
        delete this.state.pendingSeed
      }
      if (this.online && (this.issue === 'offline' || this.issue === 'stale')) {
        const backoff = 1000 * 2 ** Math.min(this.failures++, 5)
        this.timer = setTimeout(this.retry, backoff)
      }
    }).finally(() => {
      this.flight = undefined
      if (!this.session.aborted) this.notify()
    })
    this.notify()
    return this.flight
  }
}
