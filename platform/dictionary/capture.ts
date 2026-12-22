import {prefix, type Encounter} from './contract.ts'

// This is the only dictionary operation the lesson guide loads.
export function capture(storage: Pick<Storage,'setItem'>, language: string, encounter: Encounter) {
  const {source,word} = encounter
  // Foundation terms are unique within a sheet. A reordered sheet should
  // never add duplicate encounters or turn an index into a different word.
  const context = source.kind==='reference'
    ? [source.course,source.reference,source.kind]
    : [source.course,source.session,source.kind,source.model,source.slot]
  const id = [...context,word.text,word.role,word.kana,word.meaning]
  storage.setItem(prefix(language) + 'example:' + JSON.stringify(id), JSON.stringify(encounter))
}
