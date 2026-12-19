// The course owns one media clock. Angular receives control changes only,
// independent of word boundaries, beat highlights and slider position.
export type Delivery = 'natural' | 'clear' | 'practice'
export type PlayerAction = 'back' | 'prev' | 'next' | 'toggle' | 'loop' | 'repeat' | 'line' | 'restart' | 'practice'
export interface PlayerApi {
  readonly title: string
  readonly subtitle: string
  readonly badge: string
  readonly short: boolean
  readonly invitation: string
  readonly practiceLabel: string
  readonly multipleTakes: boolean
  readonly replay: boolean
  readonly options: readonly (readonly [Delivery, string])[]
  readonly chapters: readonly {
    number: string
    title: string
    summary: string
    ways: string
    style: string
    label: string
    topics: readonly {id: string; title: string}[]
  }[]
  control(action: PlayerAction): void
  jump(index: number): void
  take(value: Delivery | 'guided'): void
  replayAs(value: Delivery): void
  seek(seconds: number): void
  openShelf(id: string, button: HTMLButtonElement): void
}

export interface PlayerState {
  readonly index: number
  readonly title: string
  readonly duration: string
  readonly lengths: readonly string[]
  readonly guided: boolean
  readonly mode: Delivery | 'guided'
  readonly hint: string
  readonly playing: boolean
  readonly playLabel: string
  readonly repeat: 'off' | 'line' | 'chapter'
  readonly error: string
  readonly hasWords: boolean
}

export type PlayerPage = {name: 'player'; api: PlayerApi; state: PlayerState}
