import {exampleId, prefix, sense, validSource, type Book, type Encounter, type Source} from './contract.ts'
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
function identity(language: string, word: Entry, account: boolean) {
  const lexeme = [language,word.text.normalize('NFKC'),word.role]
  const reading = [...lexeme,word.kana.normalize('NFKC')]
  return {
    lexemeId:JSON.stringify(lexeme),
    readingId:JSON.stringify(reading),
    senseId:JSON.stringify([...reading,sense(language,word,account)])
  }
}

function encounter(raw: string, language: string, account: boolean, id: string): Encounter {
  const parsed = JSON.parse(raw)
  const {word,source,savedAt} = parsed
  const valid = source.kind==='reference'
    ? typeof source.reference==='string' && /^[a-z][a-z-]*$/.test(source.reference)
    : ['practice','transcript'].includes(source.kind) && Number.isSafeInteger(source.slot) && source.slot>=0 &&
      [source.session,source.lesson,source.model].every(value=>typeof value==='string')
  if (!valid || !Number.isSafeInteger(savedAt) || savedAt < 1 ||
      ![word.text,word.kana,word.roman,word.role,word.label,word.meaning,word.usage,word.note,
        source.course,source.track,source.title,source.example,source.translation]
        .every(value=>typeof value==='string')) throw Error('Invalid example')
  // Remote records can supply display text, never new fields, media URLs
  // or navigation targets. The current course resolves IDs before use.
  if (account && (raw.length>8192 || Object.keys(parsed).length!==3 ||
    Object.keys(word).length!==8 || !validSource(source) ||
    !word.text || id!==exampleId(parsed,language,true))) throw Error('Invalid saved source')
  return {word,source,savedAt}
}

function checkNotes({notes,tags}: Annotations) {
  if (notes.length>2000 || tags.length>20 || tags.some(tag=>!tag.trim() || tag.length>40) ||
    new Set(tags).size!==tags.length) throw RangeError('Keep notes to 2,000 characters and use up to 20 tags of 40 characters each.')
}

function personal(raw: string | null, account: boolean): Personal {
  if (raw===null) return {notes:'',tags:[],archivedAt:0,revision:null}
  const data = JSON.parse(raw)
  const {notes,tags,archivedAt} = data
  if (typeof notes!=='string' || !Array.isArray(tags) || tags.some(tag=>typeof tag!=='string') ||
      !Number.isSafeInteger(archivedAt) || archivedAt<0) throw Error('Invalid notes')
  if (account) {
    if (raw.length>8192 || Object.keys(data).length!==3) throw Error('Invalid saved notes')
    checkNotes(data)
  }
  return {notes,tags,archivedAt,revision:raw}
}

const noteKey = (storage: Book, language: string, id: string) => prefix(language,storage) + 'notes:' + id

// Keep the two versions separate until the learner makes an explicit choice.
export function conflicts(storage: Book, language: string) {
  const scope = noteKey(storage,language,'')
  if (storage.accountWords!==true) return []
  return (storage.conflicts?.() ?? []).filter(c=>c.key.startsWith(scope)).map(c=>{
    const id = c.key.slice(scope.length)
    const parts = JSON.parse(id)
    if (!Array.isArray(parts) || parts.length!==5 || parts[0]!==language ||
        !parts.every(part=>typeof part==='string')) throw Error('Invalid notes')
    return {id,key:c.key,text:parts[1] as string,local:personal(c.local,true),remote:personal(c.remote,true)}
  })
}

export function readWords(storage: Book, language: string) {
  const account = storage.accountWords===true
  const scope = prefix(language,storage) + 'example:'
  const examples: Encounter[] = []
  let damaged = false
  for (let i=0; i<storage.length; i++) {
    const key = storage.key(i)
    if (!key?.startsWith(scope)) continue
    const raw = storage.getItem(key)
    if (raw!==null) {
      try { examples.push(encounter(raw,language,account,key.slice(scope.length))) }
      catch { damaged = true }
    }
  }
  const groups = new Map<string,SavedWord>()
  for (const example of examples.sort((a,b)=>b.savedAt-a.savedAt)) {
    const {word,savedAt} = example
    const ids = identity(language,word,account)
    const previous = groups.get(ids.senseId)
    if (previous) previous.encounters.push(example)
    else {
      const raw = storage.getItem(noteKey(storage,language,ids.senseId))
      try {
        const info = personal(raw,account)
        groups.set(ids.senseId,{...ids,word,encounters:[example],archived:info.archivedAt>=savedAt,personal:info})
      } catch { damaged = true }
    }
  }
  return {words:[...groups.values()],damaged}
}

export function annotate(storage: Book, language: string, item: SavedWord, notes: string,
                         tags: string, archived: boolean) {
  const key = noteKey(storage,language,item.senseId)
  if (storage.getItem(key)!==item.personal.revision) throw Error('Notes changed in another tab')
  const unique = new Set(tags.split(/[,、]/).map(tag=>tag.trim()).filter(Boolean))
  const data: Annotations = {notes:notes.trim(),tags:[...unique],archivedAt:archived ? Date.now() : 0}
  const raw = JSON.stringify(data)
  if (storage.accountWords===true) {
    checkNotes(data)
    if (key.length>1024 || raw.length>8192) throw RangeError('Shorten the notes or tags and try again.')
  }
  storage.setItem(key,raw)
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
