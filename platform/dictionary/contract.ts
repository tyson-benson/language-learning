import type {Entry} from '../shared/word-guide.ts'

export type Source = {
  course: string
  track: string
  title: string
  example: string
  translation: string
} & (
  | {kind: 'reference'; reference: string}
  | {kind: 'practice' | 'transcript'; session: string; lesson: string; model: string; slot: number}
)
export type Encounter = {word: Entry; source: Source; savedAt: number}

// Keep individual encounters separate from notes. A save from a second tab
// cannot replace a note, and no guest content enters the study journal.
export const prefix = (language: string) => 'learning.guest.words.v1.' + language + ':'
