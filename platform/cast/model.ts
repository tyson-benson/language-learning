import type {AobaneReader} from '../aobane/adapter.ts'
import type {Session} from '../studio.ts'

type Member = {id:string; name:string; kana:string; role:string; bio:string; aliases?:string[]}
export type Sheet = {sheet:string; members:Member[]}
export type Credits = Record<string,{sessions:string[]; episodes:string[]; modules:string[]}>
export type Look = Member & {sheet:string; col:number; count:number}
type Episode = {id:string; title:string}
type Story = {
  id:string; title:string; level:string; track:string; trackName:string
  sessions:Session[]; episodes:Episode[]; overview:boolean; chapter?:number
}
export type Person = {id:string; looks:Look[]; stories:Story[]; search:string}

export function normalise(value:string) {
  return value.toLowerCase().normalize('NFKD').replace(/[\u0300-\u036f’']/g,'').normalize('NFC').trim()
}

// Only the credit lists are hand-authored. Titles, order, availability and
// bookmarks come from the same course reader as Learn and Curriculum.
export function castIndex(sheets:Sheet[], credits:Credits, course:AobaneReader, sessions:ReadonlyMap<string,Session>) {
  const people = new Map<string,Person>()
  for (const {sheet,members} of sheets) {
    members.forEach((member,col) => {
      const {id} = member
      const person:Person = people.get(id) ?? {id,looks:[],stories:[],search:''}
      person.looks.push({...member,sheet,col,count:members.length})
      people.set(id,person)
    })
  }
  const tracks = course.tracks.map(t => ({id:t.id,name:t.id==='snow'?'snow.deal':t.title}))
  for (const person of people.values()) {
    const credit = credits[person.id]!
    const plans = new Set(credit.episodes)
    const playable = new Set(credit.sessions)
    const terms = person.looks.flatMap(m=>[m.name,m.kana,m.role,...(m.aliases ?? [])])
    course.courseMap.paths.forEach((bands,t) => bands.forEach((band,l) => {
      const track = tracks[t]!
      for (const {module,chapter} of band.items) {
        const reader = chapter!==undefined && course.chapters[chapter]?.lines.some(line => line[0]===person.looks[0]!.name)
        const lessons:Session[] = [], episodes:Episode[] = []
        for (const ep of module.episodes) {
          for (const id of ep.sessions) if (playable.has(id)) lessons.push(sessions.get(id)!)
          if (plans.has(ep.id)) episodes.push(ep)
        }
        const overview = credit.modules.includes(module.id)
        if (!lessons.length && !episodes.length && !overview && !reader) continue
        person.stories.push({id:module.id,title:module.title,level:course.levels[l]!,track:track.id,trackName:track.name,
          sessions:lessons, episodes, overview, chapter:reader ? chapter : undefined})
      }
    }))
    person.search = normalise(terms.join(' '))
  }
  return {people:[...people.values()],tracks}
}

export function cards(people:Person[], filter:string, query:string, available:boolean) {
  const term = normalise(query)
  return people.flatMap(person => {
    const stories = person.stories.filter(s => !filter || s.track===filter)
    if (!stories.length) return []
    if (!person.search.includes(term) && !stories.some(s => normalise([
      s.id,s.title,...s.episodes.map(e=>e.title),...s.sessions.flatMap(l=>[l.title,l.episode])
    ].join(' ')).includes(term))) return []
    const lessons = stories.reduce((n,s)=>n+s.sessions.length,0)
    const reads = stories.filter(s => s.chapter!==undefined).length
    if (available && !lessons && !reads) return []
    const look = (filter==='love' && person.looks.find(m=>m.sheet==='love')) || person.looks[0]!
    const direct = person.looks.some(m=>[m.name,m.kana,...(m.aliases ?? [])].some(name=>normalise(name)===term))
    return [{person,look,lessons,reads,direct}]
  }).sort((a,b)=>Number(b.direct)-Number(a.direct))
}
