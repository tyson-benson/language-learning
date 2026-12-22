import {prefix, type Encounter} from './contract.ts'

// This is the only dictionary operation the lesson guide loads.
export function capture(storage: Pick<Storage,'setItem'>, language: string, encounter: Encounter) {
  const {source,word} = encounter
  const id = [source.course,source.session,source.kind,source.model,source.slot,
    word.text,word.role,word.kana,word.meaning]
  storage.setItem(prefix(language) + 'example:' + JSON.stringify(id), JSON.stringify(encounter))
}
