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
export type Book = Storage & {
  readonly accountWords?: boolean
  subscribe?(refresh: ()=>void): ()=>void
  conflicts?(): Array<{key: string; local: string; remote: string}>
  resolve?(key: string, keepLocal: boolean): void
}

type Target = Pick<Book,'setItem'|'accountWords'>
export const prefix = (language: string, storage?: Target) =>
  (storage?.accountWords===true ? 'learning.account.words.v1.' : 'learning.guest.words.v1.') + language + ':'

// These expressions keep their authored senses when the English gloss is
// revised. Preserve the gloss discriminator for ambiguous or unlisted words.
export function sense(language: string, word: Entry, account: boolean) {
  if (account && language==='ja' && word.role==='phrase') {
    if (word.text==='こんにちは') return '@hello'
    if (word.text==='ありがとう') return '@thanks'
  }
  return word.meaning.normalize('NFKC')
}

export function exampleId({source,word}: Encounter, language: string, account: boolean) {
  // Reordering a sheet must not turn an index into another word.
  const context = source.kind==='reference'
    ? [source.course,source.reference,source.kind]
    : [source.course,source.session,source.kind,source.model,source.slot]
  return JSON.stringify([...context,word.text,word.role,word.kana,
    account ? sense(language,word,true) : word.meaning])
}

export function validSource(source: Source) {
  const id = (s: string) => typeof s==='string' && /^[a-zA-Z0-9][a-zA-Z0-9._:-]{0,159}$/.test(s)
  return id(source.course) && (source.kind==='reference'
    ? Object.keys(source).length===7 && typeof source.reference==='string' && /^[a-z][a-z-]*$/.test(source.reference)
    : Object.keys(source).length===10 && (source.kind==='practice' || source.kind==='transcript') &&
      Number.isSafeInteger(source.slot) && source.slot>=0 && source.slot<=4095 &&
      id(source.session) && id(source.lesson) && id(source.model))
}
