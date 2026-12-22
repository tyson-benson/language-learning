import {prefix, type Encounter, type Source} from './contract.ts'
import type {Entry} from '../shared/word-guide.ts'

type Annotations = {notes: string; tags: string[]; archivedAt: number}
type Personal = Annotations & {revision: string | null}
export type SavedWord = {
  lexemeId: string
  readingId: string
  senseId: string
  word: Entry
  encounters: Encounter[]
  archived: boolean
  personal: Personal
}

// Content identifies a sense independently of session ordering, track, timing,
// usage tips or a particular recording. Different readings or meanings must
// never inherit each other's notes.
function identity(language: string, word: Entry) {
  const lexeme = [language,word.text.normalize('NFKC'),word.role]
  const reading = [...lexeme,word.kana.normalize('NFKC')]
  return {
    lexemeId:JSON.stringify(lexeme),
    readingId:JSON.stringify(reading),
    senseId:JSON.stringify([...reading,word.meaning.normalize('NFKC')])
  }
}

function encounter(raw: string): Encounter {
  const {word,source,savedAt} = JSON.parse(raw)
  const valid = source.kind==='reference'
    ? typeof source.reference==='string' && /^[a-z][a-z-]*$/.test(source.reference)
    : ['practice','transcript'].includes(source.kind) && Number.isSafeInteger(source.slot) && source.slot>=0 &&
      [source.session,source.lesson,source.model].every(value=>typeof value==='string')
  if (!valid || !Number.isSafeInteger(savedAt) || savedAt < 1 ||
      ![word.text,word.kana,word.roman,word.role,word.label,word.meaning,word.usage,word.note,
        source.course,source.track,source.title,source.example,source.translation]
        .every(value=>typeof value==='string')) throw Error('Invalid example')
  return {word,source,savedAt}
}

function personal(raw: string | null): Personal {
  if (raw===null) return {notes:'',tags:[],archivedAt:0,revision:null}
  const {notes,tags,archivedAt} = JSON.parse(raw)
  if (typeof notes!=='string' || !Array.isArray(tags) || tags.some(tag=>typeof tag!=='string') ||
      !Number.isSafeInteger(archivedAt) || archivedAt<0) throw Error('Invalid notes')
  return {notes,tags,archivedAt,revision:raw}
}

const noteKey = (language: string, id: string) => prefix(language) + 'notes:' + id

export function readWords(storage: Storage, language: string) {
  const scope = prefix(language) + 'example:'
  const examples: Encounter[] = []
  let damaged = false
  for (let i=0; i<storage.length; i++) {
    const key = storage.key(i)
    if (!key?.startsWith(scope)) continue
    const raw = storage.getItem(key)
    if (raw!==null) {
      try { examples.push(encounter(raw)) }
      catch { damaged = true }
    }
  }
  const groups = new Map<string,SavedWord>()
  for (const example of examples.sort((a,b)=>b.savedAt-a.savedAt)) {
    const {word,savedAt} = example
    const ids = identity(language,word)
    const previous = groups.get(ids.senseId)
    if (previous) previous.encounters.push(example)
    else {
      const raw = storage.getItem(noteKey(language,ids.senseId))
      try {
        const info = personal(raw)
        groups.set(ids.senseId,{...ids,word,encounters:[example],archived:info.archivedAt>=savedAt,personal:info})
      } catch { damaged = true }
    }
  }
  return {words:[...groups.values()],damaged}
}

export function annotate(storage: Storage, language: string, item: SavedWord, notes: string,
                         tags: string, archived: boolean) {
  const key = noteKey(language,item.senseId)
  if (storage.getItem(key)!==item.personal.revision) throw Error('Notes changed in another tab')
  const unique = new Set(tags.split(/[,、]/).map(tag=>tag.trim()).filter(Boolean))
  const data: Annotations = {notes:notes.trim(),tags:[...unique],archivedAt:archived ? Date.now() : 0}
  storage.setItem(key,JSON.stringify(data))
}

const plain = (value: string) => value.normalize('NFKD').replace(/[\u0300-\u036f]/g,'').toLowerCase()

export function includesWord(item: SavedWord, query: string) {
  const {word,personal,encounters} = item
  const searchable = plain([word.text,word.kana,word.roman,word.label,word.meaning,word.usage,word.note,
    personal.notes,...personal.tags,...encounters.flatMap(({source})=>
      [source.track,source.title,source.example,source.translation])].join(' '))
  return plain(query.trim()).split(/\s+/).every(term=>searchable.includes(term))
}

export function sourceLink(source: Source) {
  const link = new URLSearchParams({course:source.course})
  if (source.kind==='reference') link.set('reference',source.reference)
  else link.set('lesson',source.lesson)
  return '?' + link
}

// Only course and source parameters belong in a portable link. In particular,
// never include a sign-in response, view parameters or a local filesystem path.
export function wordExport(words: SavedWord[], language: string, page: URL) {
  const base = /^https?:$/.test(page.protocol) ? page.origin + page.pathname : ''
  return JSON.stringify({version:1,language,exportedAt:new Date().toISOString(),
    words:words.map(({lexemeId,readingId,senseId,personal,archived,encounters})=>({
      lexemeId,readingId,senseId,notes:personal.notes,tags:personal.tags,archived,
      encounters:encounters.map(({word,source,savedAt})=>({word,source,savedAt,url:base+sourceLink(source)}))
    }))
  },null,2)
}
