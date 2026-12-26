import {editorial} from './lexicon.ts'
import {readWithGlossary} from './entries.ts'
import type {Book} from './contract.ts'

export * from './entries.ts'

export function readWords(storage: Book, language: string) {
  return readWithGlossary(storage,language,editorial)
}
