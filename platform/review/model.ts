export interface ReviewCard {
  readonly id: string
  readonly track: string
  readonly ref: string
  readonly title: string
  readonly level: string
  readonly prompt: string
  readonly text: string
  readonly reading?: string
  readonly style?: string
  readonly note?: string
  readonly interval: number
  readonly due: number
}

export type Rating = 0 | 1 | 2

// The player owns the queue, its current card and the review schedule.
// Angular renders one snapshot and sends actions back to the same deck.
export interface ReviewApi {
  readonly filters: readonly {id: number; label: string; due: number}[]
  readonly filter: number
  readonly foundations: boolean
  readonly total: number
  readonly next: string
  readonly card?: ReviewCard
  readonly revealed: boolean
  selectFilter(id: number): void
  reveal(): void
  listen(): void
  grade(value: Rating): void
  startLesson(): void
  browse(): void
  explore(returnTarget: () => HTMLButtonElement | undefined): void
}
