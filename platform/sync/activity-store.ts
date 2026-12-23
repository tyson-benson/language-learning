import type {LearningEvent, LearningScope} from '../learning-events.ts'
import type {LocalJournal} from './device.ts'
import {SyncError} from './protocol.ts'

type Head = {
  revision:number
  after:number
  value:Omit<LocalJournal,'confirmed'|'receiptIds'>
}
type Row = {key:string; position:number; event:LearningEvent}
const partition = (scope:LearningScope, device:string) =>
  JSON.stringify([scope.learnerId,scope.language,scope.courseId,device])

function check(ok:boolean): asserts ok {
  if (!ok) throw new SyncError('invalid')
}

function openDatabase(factory:IDBFactory) {
  return new Promise<IDBDatabase>((resolve,reject) => {
    const request = factory.open('language-learning.activity-sync.v1',1)
    let blocked = false
    request.onupgradeneeded = () => {
      request.result.createObjectStore('heads')
      const rows = request.result.createObjectStore('events',{keyPath:['key','position']})
      rows.createIndex('partition','key')
      rows.createIndex('identity',['key','event.eventId'],{unique:true})
    }
    request.onsuccess = () => blocked ? request.result.close() : resolve(request.result)
    request.onerror = () => reject(request.error)
    request.onblocked = () => { blocked = true; reject(new SyncError('invalid')) }
  })
}

// Look only for an existing account reader. Opening a report must not
// register devices, touch guest mirrors or choose between ambiguous copies.
export async function savedReader(scope:LearningScope, factory:IDBFactory = indexedDB) {
  const prefix = partition(scope,'reader-').slice(0,-2)
  const db = await openDatabase(factory)
  const tx = db.transaction('heads','readonly')
  db.close()
  const keys = tx.objectStore('heads').getAllKeys(IDBKeyRange.bound(prefix,prefix+'\uffff'))
  await new Promise<void>((resolve,reject)=>{
    tx.oncomplete = ()=>resolve()
    tx.onabort = ()=>reject(tx.error ?? new SyncError('invalid'))
  })
  if (keys.result.length!==1) return
  const device:string = JSON.parse(String(keys.result[0]))[3]
  check(device.startsWith('reader-') && partition(scope,device)===keys.result[0])
  return device
}

// A guest restore, conflict or unavailable mirror must not strand a copy
// the learner previously approved. Read only this account/course's heads.
export async function pendingDevices(scope:LearningScope, factory:IDBFactory = indexedDB) {
  const prefix = JSON.stringify([scope.learnerId,scope.language,scope.courseId]).slice(0,-1)+','
  const db = await openDatabase(factory)
  const tx = db.transaction('heads','readonly')
  db.close()
  const heads = tx.objectStore('heads')
  const range = IDBKeyRange.bound(prefix,prefix+'\uffff')
  const keys = heads.getAllKeys(range)
  const values = heads.getAll(range)
  await new Promise<void>((resolve,reject)=>{
    tx.oncomplete = ()=>resolve()
    tx.onabort = ()=>reject(tx.error ?? new SyncError('invalid'))
  })
  const devices:string[] = []
  for (const [i,{value}] of (values.result as Head[]).entries()) {
    check(keys.result[i]===partition(scope,value.device) && keys.result[i]===partition(value.scope,value.device))
    check(value.queue instanceof Map && typeof value.device==='string' && !!value.device)
    if (value.queue.size || value.pendingSeed || value.words?.changes.size) devices.push(value.device)
  }
  return devices
}

// The head owns the outbox and cursor. Receipt positions are immutable, so
// each commit writes only new evidence alongside the replacement head.
export function activityStore(scope:LearningScope, device:string, factory:IDBFactory = indexedDB) {
  const key = partition(scope,device)
  async function transaction(mode:IDBTransactionMode) {
    const db = await openDatabase(factory)
    const tx = db.transaction(['heads','events'],mode)
    db.close() // Existing transactions can still finish.
    const heads = tx.objectStore('heads')
    const rows = tx.objectStore('events')
    const head = heads.get(key)
    let failure:unknown
    const done = new Promise<void>((resolve,reject) => {
      tx.oncomplete = () => resolve()
      tx.onabort = () => reject(failure ?? tx.error ?? new SyncError('invalid'))
    })
    return {heads,rows,head,done,abort(error:unknown) { failure = error; tx.abort() }}
  }

  function verify(head:Head) {
    check(Number.isSafeInteger(head.revision) && head.revision > 0 &&
      Number.isSafeInteger(head.after) && head.after >= 0 &&
      partition(head.value.scope,head.value.device) === key &&
      (!head.value.retired || (!head.after && !head.value.queue.size)))
  }

  async function read() {
    const {head,rows,done} = await transaction('readonly')
    // Equal index keys are returned in primary key (receipt position) order.
    const entries = rows.index('partition').getAll(key)
    await done
    const saved:Head | undefined = head.result
    const history:Row[] = entries.result
    if (saved === undefined) {
      check(history.length === 0)
      return
    }
    verify(saved)
    check(history.length === saved.after)
    const confirmed = new Map<string,LearningEvent>()
    for (const [i,{position,event}] of history.entries()) {
      check(position === i && !confirmed.has(event.eventId))
      confirmed.set(event.eventId,event)
    }
    return {revision:saved.revision,value:{...saved.value,confirmed,receiptIds:[...confirmed.keys()]}}
  }

  async function write(revision:number, journal:LocalJournal) {
    const {confirmed,receiptIds,...value} = journal
    const next = {revision:revision+1,after:receiptIds.length,value}
    verify(next)
    check(confirmed.size === next.after)
    const {head,rows,heads,done,abort} = await transaction('readwrite')
    head.onsuccess = () => {
      try {
        const saved:Head | undefined = head.result
        if (saved !== undefined) verify(saved)
        if ((saved?.revision ?? 0) !== revision) throw new SyncError('conflict')
        if (saved?.value.retired && !value.retired) throw new SyncError('deleted')
        if (value.retired) {
          // Delete even orphaned rows from a damaged or incomplete journal.
          const keys = rows.index('partition').getAllKeys(key)
          keys.onsuccess = () => { for (const id of keys.result) rows.delete(id) }
        } else {
          const start = saved?.after ?? 0
          check(start <= next.after && (!saved || saved.value.generation === value.generation))
          for (let position = start; position < next.after; position++) {
            const id = receiptIds[position]!
            const event = confirmed.get(id)
            check(!!event && event.eventId === id)
            rows.add({key,position,event})
          }
        }
        heads.put(next,key)
      } catch (error) { abort(error) }
    }
    await done
  }
  return {read,write}
}
