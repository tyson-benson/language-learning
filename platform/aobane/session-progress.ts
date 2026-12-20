import type {Delivery} from '../learning-events.ts'

export interface PlaybackSettings {
  scene: Exclude<Delivery,'guided'>
  examples: Delivery
}

interface Chapter {
  id?: string
  mode: Delivery
  versions?: unknown
  cues: readonly {id?: string; at: number}[]
}

export interface PlaybackFrame {
  index: number
  position: number
  playing: boolean
  finished: boolean
  track: Chapter
}

interface AudioBookmark extends PlaybackSettings {
  index: number
  position: number
  finished: boolean
  delivery: Delivery
  chapterId?: string
  cueId?: string
  cueOffset?: number
}

interface Schedule {
  stage: number
  at: number
}

export interface ReviewSource {
  cards: readonly {line: number}[]
  lines: readonly {ja: string}[]
}

// The course adapter supplies the current snapshot, including after reset.
// The service never stores this object, owns a second deck or opens a database.
export interface SessionProgressPorts {
  read(): {
    history: number
    cards: Record<string, Schedule>
    meetRen?: AudioBookmark
    audioLessons?: Record<string, AudioBookmark>
  }
  save(action?: {type: 'review'; slot: string; grade: 0 | 1 | 2}): void
  cardText(slot: string): string
  nextReview(stage: number, grade: 0 | 1 | 2, now: number): Schedule
  now(): number
  markAudio(bookmark: AudioBookmark, chapter: Chapter): void
}
