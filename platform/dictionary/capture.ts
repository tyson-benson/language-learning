import {exampleId, prefix, validSource, type Book, type Encounter} from './contract.ts'

// This is the only dictionary operation the lesson guide loads.
export function capture(storage: Pick<Book,'setItem'|'accountWords'>, language: string, encounter: Encounter) {
  const account = storage.accountWords===true
  if (account && !validSource(encounter.source)) throw Error('Invalid source')
  const key = prefix(language,storage) + 'example:' + exampleId(encounter,language,account)
  const raw = JSON.stringify(encounter)
  if (account && (key.length>1024 || raw.length>8192)) throw Error('Example too large')
  storage.setItem(key,raw)
}
