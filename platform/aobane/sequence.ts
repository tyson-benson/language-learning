import type {Evidence} from '../learning-events.ts'

export type SequenceEvidence = Extract<Evidence, {type:'help' | 'attempt'}>

// A sequence is identified by its authored session ID. Indexing the stored
// attempt by legacy slot and mapping it to that ID belongs to the adapter.
type Rating = 'independent' | 'supported' | 'later'
type Outcome = 'First try' | 'Retried' | 'Transcript used'

export type SequenceAction =
  | {kind: 'choose'; choice: number}
  | {kind: 'example'; clip: string}
  | {kind: 'prev' | 'play' | 'text' | 'next' | 'hint' | 'reply' | 'check' | 'swap' | Rating}

export interface SequenceStep {
  readonly id: string
  readonly options?: readonly string[]
  readonly answer?: number
  readonly clips?: readonly string[]
  readonly prompts?: readonly string[]
  readonly models?: readonly string[]
  readonly model?: string
  readonly alternate?: Partial<Omit<SequenceStep, 'id' | 'alternate'>>
}

interface Turn {
  heard?: boolean
  text?: boolean
  hint?: boolean
}
export interface SequenceRound extends Turn {
  activityId?: string
  misses: number[]
  turn: 0 | 1
  second?: Turn
  correct?: boolean
  checked?: boolean
  help?: boolean
  alternate?: boolean
  rating?: Rating
}

export interface SequenceProgress {
  step: number
  inProgress: boolean
  attempt: {
    stepId?: string
    rounds: (SequenceRound | null)[]
    retiredRounds?: Record<string, SequenceRound>
  }
  read?: Outcome
  listen?: Outcome
  spoke?: Rating
  recall?: Rating
  visits?: number
  done?: boolean
}

// The runtime owns the player, save format, review deck and presentation.
// Effects are synchronous so advancing to a reply retains the user's tap.
export interface SequencePorts {
  resume(progress: SequenceProgress, steps: readonly SequenceStep[]): void
  checkpoint(progress: SequenceProgress, steps: readonly SequenceStep[], action?: SequenceEvidence): void
  addReviews(): void
  play(clip: string, ended?: () => void): void
  heard(exchange: boolean): void
  changed(focus?: 'play' | 'retry' | 'next' | 'model'): void
}
