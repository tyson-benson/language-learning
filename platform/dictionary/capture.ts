import {exampleId, prefix, validSource, type Book, type Encounter} from './contract.ts'

// This is the only dictionary operation the lesson guide loads.
export function capture(storage: Pick<Book,'setItem'|'accountWords'>, language: string, encounter: Encounter) {
  const account = storage.accountWords===true
  if (account) {
    const {word,source,savedAt} = encounter
    if (!validSource(source) || Object.keys(encounter).length!==3 || Object.keys(word).length!==8 ||
        !Number.isSafeInteger(savedAt) || savedAt<1 || !word.text ||
        ![word.text,word.kana,word.roman,word.role,word.label,word.meaning,word.usage,word.note,
          source.track,source.title,source.example,source.translation].every(v=>typeof v==='string'))
      throw Error('Invalid source')
  }
  const key = prefix(language,storage) + 'example:' + exampleId(encounter,language,account)
  const raw = JSON.stringify(encounter)
  if (account && (key.length>1024 || raw.length>8192)) throw Error('Example too large')
  storage.setItem(key,raw)
}
