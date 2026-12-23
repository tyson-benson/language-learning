import type {Book} from '../dictionary/contract.ts'
import {SyncError, type Partition} from './protocol.ts'

type Row = {key:string; value:string; revision:number}
type Change = {key:string; value:string; base:number}
export type WordRequest = Partition & {after:number; changes:Change[]}
export type WordResponse = Partition & {after:number; next:number; more:boolean; items:Row[]; conflicts:Row[]}
export type WordState = {
  after:number
  rows:Map<string,Row>
  changes:Map<string,Change>
  conflicts:Set<string>
}
const check = (valid:unknown) => { if (!valid) throw new SyncError('invalid') }
const natural = (n:number) => Number.isSafeInteger(n) && n>=0
export const emptyWords = ():WordState=>({after:0,rows:new Map(),changes:new Map(),conflicts:new Set()})

// Each head is already partitioned by owner, course, device and generation.
// This map never points at localStorage. A language-wide server cursor allows
// another enrolled course to read the same notes without sharing its grades.
export function notebook(state:WordState, partition:Partition, guard:()=>void, commit:()=>void) {
  const {rows,changes,conflicts} = state
  const prefix = 'learning.account.words.v1.'+partition.language+':'
  const note = (key:string)=>key.startsWith(prefix+'notes:')
  const validate = (key:string,value:string) => {
    check(typeof key==='string' && (note(key) || key.startsWith(prefix+'example:')) && key.length<=1024 &&
      typeof value==='string' && value.length<=8192 && value.length>0)
  }
  check(natural(state.after) && rows instanceof Map && changes instanceof Map && conflicts instanceof Set)
  for (const [id,r] of rows) {
    validate(id,r.value)
    check(r.key===id && natural(r.revision) && r.revision>0)
  }
  for (const [id,c] of changes) {
    validate(id,c.value)
    check(c.key===id && natural(c.base))
  }
  for (const id of conflicts) check(note(id) && changes.has(id) && rows.has(id))
  const keys = new Set([...rows.keys(),...changes.keys()])
  let list:string[] | undefined
  const listeners = new Set<()=>void>()
  const notify = () => { for (const f of listeners) f() }
  const valueOf = (key:string) => changes.get(key)?.value ?? rows.get(key)?.value ?? null
  const unavailable = ():never=>{ throw new SyncError('invalid') }
  const storage:Book = {
    accountWords:true,
    get length() { guard(); return keys.size },
    key(index:number) { guard(); return (list??=[...keys])[index] ?? null },
    getItem(key:string) { guard(); return valueOf(key) },
    clear:unavailable,removeItem:unavailable,
    setItem(key:string,value:string) {
      guard()
      validate(key,value)
      if (conflicts.has(key)) throw new SyncError('conflict')
      if (valueOf(key)===value) return
      if (!keys.has(key)) { keys.add(key); list=undefined }
      changes.set(key,{key,value,base:rows.get(key)?.revision ?? 0})
      commit()
    },
    conflicts() {
      guard()
      return [...conflicts].map(key=>({key,local:changes.get(key)!.value,remote:rows.get(key)!.value}))
    },
    resolve(key:string,keepLocal:boolean) {
      guard()
      check(conflicts.has(key))
      if (keepLocal) changes.get(key)!.base = rows.get(key)!.revision
      else changes.delete(key)
      conflicts.delete(key)
      commit()
      notify()
    },
    subscribe(fn:()=>void) { listeners.add(fn); return ()=>{ listeners.delete(fn) } }
  }
  function request():WordRequest {
    const batch:Change[] = []
    for (const [key,c] of changes) {
      if (!conflicts.has(key)) batch.push({...c})
      if (batch.length===8) break
    }
    return {...partition,after:state.after,changes:batch}
  }
  function accept(sent:WordRequest, page:WordResponse) {
    guard()
    check(page.version===1 && page.language===partition.language && page.courseId===partition.courseId &&
      page.generation===partition.generation && page.after===sent.after && page.after===state.after &&
      Array.isArray(page.items) && page.items.length<=16 && Array.isArray(page.conflicts) &&
      page.conflicts.length<=sent.changes.length && typeof page.more==='boolean' && (!page.more || !!page.items.length))
    const batch = new Map(sent.changes.map(c=>[c.key,c.value]))
    let cursor = page.after
    for (const r of page.items) {
      validate(r.key,r.value)
      check(natural(r.revision) && r.revision>cursor)
      cursor = r.revision
    }
    check(page.next===cursor)
    for (const r of page.conflicts) {
      validate(r.key,r.value)
      check(batch.has(r.key) && natural(r.revision) && r.revision>0)
    }
    let refresh = false
    for (const r of [...page.items,...page.conflicts]) {
      const {key,value,revision} = r
      const old = rows.get(key)
      if (old && old.revision>=revision) continue
      const pending = changes.get(key)
      if (!keys.has(key)) { keys.add(key); list=undefined }
      rows.set(key,{...r})
      if (pending) {
        if (value===pending.value) {
          changes.delete(key)
          conflicts.delete(key)
        } else if (value===batch.get(key)) {
          // Another local edit landed while the earlier save was in flight.
          pending.base = revision
        } else if (!note(key)) {
          // Two saves of the same example share one history entry. Keep the
          // later encounter so saving an archived word can restore it.
          if (JSON.parse(value).savedAt >= JSON.parse(pending.value).savedAt) changes.delete(key)
          else pending.base = revision
        } else {
          conflicts.add(key)
          refresh = true
        }
      } else refresh = true
    }
    // Reverting a draft to its saved value is a successful no-op. SQL
    // returns no new revision. Never acknowledge a later edit by mistake.
    if (!page.more) for (const sentEdit of sent.changes) {
      const {key,value,base} = sentEdit
      const pending = changes.get(key)
      if (pending?.value!==value || conflicts.has(key)) continue
      if (rows.get(key)?.value===value) changes.delete(key)
      else check(pending.base!==base || cursor>page.after)
    }
    state.after = cursor
    if (refresh) notify()
    return page.more || changes.size>conflicts.size
  }
  return {storage,request,accept,get pending(){return changes.size},get conflicted(){return conflicts.size>0}}
}
