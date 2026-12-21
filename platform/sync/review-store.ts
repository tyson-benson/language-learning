// Opt-in staging store, independent of guest storage and the transient import demo.
import type {LearningScope} from '../learning-events.ts'

const database = 'language-learning.demo-sync.v1'
const table = 'reviews'
export type Checkpoint<T> = {revision:number; value:T}
export class StaleReviewStore extends Error {}

// A single record owns the two queues and simulated server for one course.
// Comparing the revision inside the write transaction also protects a cleared
// account from a tab that is still open on an older copy.
export function reviewStore<T>(scope: LearningScope, factory: IDBFactory = indexedDB) {
  const key = [scope.learnerId, scope.language, scope.courseId]
  function open() {
    return new Promise<IDBDatabase>((resolve,reject) => {
      const request = factory.open(database,1)
      let blocked = false
      request.onupgradeneeded = () => request.result.createObjectStore(table)
      request.onblocked = () => { blocked = true; reject(Error('Storage blocked')) }
      request.onerror = () => reject(request.error)
      request.onsuccess = () => {
        const db = request.result
        if (blocked) return db.close()
        db.onversionchange = () => db.close()
        resolve(db)
      }
    })
  }
  async function transaction(next?: Checkpoint<T>) {
    const db = await open()
    try {
      return await new Promise<Checkpoint<T> | undefined>((resolve,reject) => {
        const tx = db.transaction(table,next ? 'readwrite' : 'readonly')
        const records = tx.objectStore(table)
        const request = records.get(key)
        let value: Checkpoint<T> | undefined
        let conflict = false
        tx.oncomplete = () => resolve(value)
        tx.onabort = () => reject(conflict ? new StaleReviewStore() : tx.error ?? Error('Save aborted'))
        request.onsuccess = () => {
          value = request.result
          if (next) {
            if ((value === undefined ? 0 : value.revision) !== next.revision - 1) {
              conflict = true
              tx.abort()
              return
            }
            records.put(next,key)
          }
        }
      })
    } finally { db.close() }
  }
  return {
    read: () => transaction(),
    async write(revision:number, value:T) {
      if (!Number.isSafeInteger(revision+1) || revision < 0) throw Error('Invalid revision')
      await transaction({revision:revision+1,value})
    }
  }
}
