import {observePractice} from './practice-clock.ts'
import {baseline, capture, validateEvent, type Action, type Course, type Snapshot, type Stamp} from './guest-events.ts'
import {replayLearning, type LearningEvent, type LegacySummary} from './learning-events.ts'

type Health = 'opening' | 'mirrored' | 'local-only' | 'conflict' | 'invalid' | 'unavailable' | 'closed'
type Store = { key: string; load(fresh: () => object): object; save(state: object): boolean }
type CheckSnapshot = (snapshot: object, source: 'local' | 'mirror') => Promise<boolean>
export type GuestSyncSource = {key: string; baseline: LegacySummary; events: LearningEvent[]}
export interface WrappedStore extends Store {
  readonly health: Health
  save(state: object, actions?: readonly Action[]): boolean
  reset(state: object): boolean
  backup(): Promise<string>
  syncSource(): Promise<GuestSyncSource>
  recovery(checkSnapshot?: CheckSnapshot): Promise<Recovery>
  close(): Promise<void>
  flush(): Promise<void>
}

export type Candidate = {
  state: object
  exportedAt?: number
  hasUndo: boolean
  apply(): Promise<void>
}
export type Recovery = {
  current?: object
  damaged?: boolean
  mirror?: Candidate
  local?: Candidate
  undo?: Candidate
  file?(text: string): Candidate
}

const object = (x: unknown): x is Record<string, unknown> => !!x && typeof x === 'object' && !Array.isArray(x)
const counter = (x: unknown): x is number => typeof x === 'number' && Number.isSafeInteger(x) && x >= 0
const id = (x: unknown): x is string => typeof x === 'string' && /^[a-zA-Z0-9._:-]{1,160}$/.test(x)
const dictionary = (x: unknown, test: (v: unknown) => boolean) => object(x) && Object.values(x).every(test)
function uniqueIndex(x: unknown, test: (v: unknown) => boolean = id) {
  if (!object(x) || !dictionary(x, test)) return false
  const values = Object.values(x)
  return new Set(values.map(v => JSON.stringify(v))).size === values.length
}
const bookmark = (x: unknown) => object(x) && (x.position === undefined ||
  typeof x.position === 'number' && Number.isFinite(x.position) && x.position >= 0) &&
  (x.cueId === undefined || id(x.cueId)) && (x.chapterId === undefined || id(x.chapterId)) &&
  (x.delivery === undefined || typeof x.delivery === 'string' &&
    ['natural','practice','clear','guided'].includes(x.delivery))

function decode(raw: string): Snapshot {
  const s = JSON.parse(raw, (key, value) => {
    if (['__proto__', 'constructor', 'prototype'].includes(key)) throw Error('Unsafe key')
    return value
  })
  if (!object(s) || !Array.isArray(s.sessions) || !s.sessions.every(object) ||
    !counter(s.current) || s.current >= s.sessions.length ||
    !dictionary(s.cards, c => object(c) && counter(c.stage) && counter(c.at)) ||
    s.history !== undefined && !counter(s.history) || s.arrivals !== undefined && !dictionary(s.arrivals, object) ||
    s.lastSession !== undefined && !dictionary(s.lastSession, id) ||
    s.audioLessons !== undefined && !dictionary(s.audioLessons, bookmark) ||
    s.meetRen !== undefined && !bookmark(s.meetRen) ||
    s.tracks !== undefined && (!Array.isArray(s.tracks) || !s.tracks.every(counter))) throw Error('Invalid guest progress')
  const m = s.guestMirror, p = s.progressIds
  if (m !== undefined && (!object(m) || !id(m.id) || !counter(m.revision) || !counter(m.sequence) ||
    m.resetAt !== undefined && (!counter(m.resetAt) || m.resetAt > m.revision)))
    throw Error('Invalid guest revision')
  if (p !== undefined && (!object(p) || p.version !== 2 || !Array.isArray(p.tracks) || !p.tracks.every(id) ||
    !uniqueIndex(p.scenes) || !uniqueIndex(p.arrivals) || !uniqueIndex(p.audio) ||
    !uniqueIndex(p.cards, v => Array.isArray(v) && v.length === 2 && v.every(id))))
    throw Error('Invalid progress identities')
  return s as Snapshot
}

function readBackup(text: string, course: Course) {
  const data = JSON.parse(text)
  if (!object(data) || data.version !== 1 || data.courseId !== course.id ||
    data.language !== course.language || !counter(data.exportedAt)) throw Error('Invalid backup or course')
  const state = decode(JSON.stringify(data.state))
  if (state.guestMirror) throw Error('Unexpected backup metadata')
  return {state, exportedAt:data.exportedAt}
}

export function parseGuestBackup(text: string, course: Course): object {
  return readBackup(text, course).state
}

function withoutStamp(snapshot: Snapshot) {
  const {guestMirror, ...data} = snapshot
  return data
}

function readable(raw?: string | null) {
  if (raw != null) {
    try { return decode(raw) } catch { /* A damaged source cannot be offered as a choice. */ }
  }
  return undefined
}

// Version 1 already has a projection and an outbox. Leave both in place. The
// v2 journal begins at the first validated, ID-indexed snapshot after upgrade.
const stores = ['progress','events','outbox']
type Connection = {db:IDBDatabase; raw?:string; hasBaseline:boolean}

function connect(key: string): Promise<Connection | undefined> {
  return new Promise(resolve => {
    let db: IDBDatabase | undefined
    let ended = false
    const fail = () => { ended = true; db?.close(); clearTimeout(timer); resolve(undefined) }
    const timer = setTimeout(fail, 900)
    try {
      const opening = indexedDB.open(key + '.guest', 2)
      opening.onblocked = opening.onerror = fail
      opening.onupgradeneeded = event => {
        if (ended) return opening.transaction?.abort()
        if (event.oldVersion < 1) {
          opening.result.createObjectStore('progress')
          opening.result.createObjectStore('outbox')
        }
        opening.result.createObjectStore('events')
      }
      opening.onsuccess = () => {
        const connection = db = opening.result
        if (ended) return connection.close()
        connection.onversionchange = () => connection.close()
        try {
          const tx = connection.transaction('progress')
          const get = tx.objectStore('progress').get('current')
          const summary = tx.objectStore('progress').count('baseline')
          tx.onabort = fail
          tx.oncomplete = () => {
            if (ended) return
            clearTimeout(timer)
            resolve({db:connection,raw:get.result,hasBaseline:summary.result===1})
          }
        } catch { fail() }
      }
    } catch { fail() }
  })
}

// A synchronous, rollback-readable save also carries events not yet confirmed
// by IndexedDB. A tab can close between the two writes. Never derive a missed
// grade from a card's resulting stage. Retry the original observation by ID.
type Pending = {events: LearningEvent[]; baseline?: LegacySummary}
type JournalStamp = Stamp & {pending?: Pending}

function generation(stamp: Stamp) {
  return 'guest:'+stamp.id+':'+(stamp.resetAt ?? 0)
}

function checkEvents(events: LearningEvent[], stamp: Stamp, course: Course) {
  const learnerId = generation(stamp)
  if (!Array.isArray(events)) throw Error('Invalid journal records')
  let last = 0
  for (const event of events) {
    validateEvent(event)
    if (event.courseId!==course.id || event.language!==course.language || event.learnerId!==learnerId ||
        event.deviceId!==stamp.id || event.sequence<=last || event.sequence>stamp.sequence ||
        event.eventId!==stamp.id+':'+event.sequence) throw Error('Invalid journal event scope')
    last = event.sequence
  }
}

function readPending(stamp: JournalStamp | undefined, course: Course): Pending {
  const pending = stamp?.pending
  if (!pending || !stamp) return {events:[]}
  checkEvents(pending.events,stamp,course)
  if (pending.baseline) replayLearning([], {courseId:course.id, language:course.language,learnerId:generation(stamp)}, 0, pending.baseline)
  return pending
}

// A baseline may contain pre-journal totals. Copy only the typed summary
// fields, never an arbitrary object read from browser storage.
function checkedBaseline(value: unknown, stamp: Stamp, course: Course): LegacySummary {
  const learnerId = generation(stamp)
  const invalid = 'Invalid guest baseline'
  if (!object(value) || value.learnerId!==learnerId || !id(learnerId) ||
      value.language!==course.language || value.courseId!==course.id ||
      !counter(value.reviewCount) || Object.keys(value).length!==6 ||
      !Array.isArray(value.completed) || Object.keys(value.completed).length!==value.completed.length ||
      !Array.isArray(value.cards) || Object.keys(value.cards).length!==value.cards.length) throw Error(invalid)
  const completed = Array.from(value.completed, item => {
    if (!id(item)) throw Error(invalid)
    return item
  })
  const cards = Array.from(value.cards, card => {
    if (!object(card) || Object.keys(card).length!==4 || !id(card.sessionId) || !id(card.cardId) ||
        !counter(card.stage) || !counter(card.dueAt)) throw Error(invalid)
    return {sessionId:card.sessionId,cardId:card.cardId,stage:card.stage,dueAt:card.dueAt}
  })
  if (new Set(completed).size!==completed.length ||
      new Set(cards.map(c => JSON.stringify([c.sessionId,c.cardId]))).size!==cards.length) throw Error(invalid)
  return {learnerId, language:course.language, courseId:course.id, completed,cards,reviewCount:value.reviewCount}
}

// Keep the latest unsent position per session, including when IndexedDB is
// unavailable for a whole lesson. Other interactions retain their own IDs.
function appendPending(prior: Pending, events: LearningEvent[], confirmed: number): Pending {
  const latest = new Map<string, number>()
  const batch = [...prior.events.filter(e=>e.sequence>confirmed), ...events]
  for (const e of batch) if (e.type==='checkpoint') latest.set(e.sessionId,e.sequence)
  return {events:batch.filter(e=>e.type!=='checkpoint' || latest.get(e.sessionId)===e.sequence)}
}

export async function openGuestStore(store: Store, course: Course): Promise<WrappedStore> {
  const { key } = store
  if ('learnerId' in course || key!=='language-learning.'+course.id+'.v1')
    throw Error('Use a dedicated guest course store')
  const undoKey = key + '.before-restore'
  const migrationKey = key + '.before-journal'
  const link = await connect(key)
  const clock = observePractice()
  let mirrored = link?.raw
  let hasBaseline = link?.hasBaseline ?? false
  let confirmed = 0
  let state: Health = link ? 'opening' : 'local-only'
  let previous: Snapshot | undefined
  let expected: string | null
  let pending = Promise.resolve()
  let legacy = false
  let restoring = false
  let batch: Pending = {events:[]}
  let committedReset = 0
  const read = () => localStorage.getItem(key) ?? (course.legacyKey ? localStorage.getItem(course.legacyKey) : null)
  try {
    expected = read()
    legacy = localStorage.getItem(key) === null
    try {
      if (mirrored !== undefined && legacy) {
        // Removing the active key must never silently bring back an older backup.
        state = 'conflict'
      } else {
        const disk = mirrored===undefined ? undefined : decode(mirrored)
        const verified = disk && mirrored===expected
        previous = verified ? disk : expected===null ? undefined : decode(expected)
        const local = previous?.guestMirror
        if (disk) {
          const stamp = disk.guestMirror
          if (verified && local) state = 'mirrored'
          else if (!stamp || !local || local.id !== stamp.id || local.revision <= stamp.revision ||
            local.sequence < stamp.sequence || (local.resetAt ?? 0) < (stamp.resetAt ?? 0)) state = 'conflict'
          committedReset = stamp?.resetAt ?? 0
          confirmed = stamp?.sequence ?? 0
        }
        if (!verified) batch = readPending(local,course)
      }
    } catch { state = 'invalid' }
  } catch { state = 'unavailable'; expected = null }

  function current() {
    if (state === 'closed' || state === 'invalid' || state === 'unavailable' || state === 'conflict') return false
    try {
      if (read() === expected && legacy === (localStorage.getItem(key) === null)) return true
      state = 'conflict'
    } catch { state = 'unavailable' }
    return false
  }

  function write(db: IDBDatabase, raw: string, stamp: Stamp, work: Pending): Promise<void> {
    return new Promise((resolve,reject) => {
      const tx = db.transaction(stores,'readwrite')
      const progress = tx.objectStore('progress')
      const reset = (stamp.resetAt ?? 0) > committedReset
      const check = progress.get('current')
      tx.onabort = () => reject(Error('Journal write failed'))
      tx.oncomplete = () => {
        mirrored = raw
        confirmed = stamp.sequence
        committedReset = stamp.resetAt ?? 0
        if (work.baseline) hasBaseline = true
        if (raw===expected && current()) {
          state = 'mirrored'
          batch = {events:[]}
          // Only release the original after the first journal commit succeeds.
          try {
            if (localStorage.getItem(migrationKey)!==null) localStorage.removeItem(migrationKey)
          } catch { /* Retain the backup. */ }
        }
        resolve()
      }
      check.onsuccess = () => {
        if (check.result !== mirrored) state = 'conflict'
        if (!current()) return tx.abort()
        try {
          const journal = tx.objectStore('events')
          const outbox = tx.objectStore('outbox')
          if (reset) {
            outbox.clear()
            journal.clear()
            progress.delete('baseline')
          }
          if (work.baseline && (reset || !hasBaseline)) progress.put(work.baseline,'baseline')
          for (const event of work.events) {
            if (event.sequence<=confirmed) continue
            journal.add(event,event.eventId)
            if (event.type==='checkpoint') outbox.put(event,'audio:'+event.sessionId)
            else outbox.add(event,event.eventId)
          }
          progress.put(raw,'current')
        } catch { tx.abort() }
      }
    })
  }

  function commit(value: object, reset = false, actions: readonly Action[] = []): boolean {
    if (restoring || !current()) return false
    try {
      const snapshot = decode(JSON.stringify(value))
      const prior = previous?.guestMirror
      const stamp: JournalStamp = prior
        ? {id:prior.id,sequence:prior.sequence,revision:prior.revision,resetAt:prior.resetAt}
        : {id:crypto.getRandomValues(new Uint32Array(4)).join('-'), sequence:0, revision:0}
      if (!reset && !actions.length && prior && previous &&
          (!link || (hasBaseline && mirrored===expected)) &&
          JSON.stringify(withoutStamp(previous))===JSON.stringify(withoutStamp(snapshot))) return true
      stamp.revision++
      if (reset) {
        stamp.resetAt = stamp.revision
        clock?.reset()
      }
      const events = capture(reset ? undefined : previous,snapshot,stamp,course,actions,clock?.measure)
      const work = appendPending(reset ? {events:[]} : batch,events,confirmed)
      if (!hasBaseline || (stamp.resetAt ?? 0)>committedReset) {
        const initial = !reset && previous?.progressIds ? previous : snapshot
        work.baseline = !reset && batch.baseline ? batch.baseline : baseline(initial,stamp,course)
      }
      if (work.events.length || work.baseline) stamp.pending = work
      snapshot.guestMirror = stamp
      const raw = JSON.stringify(snapshot)
      try {
        if (!legacy && expected!==null && !prior && !reset && localStorage.getItem(migrationKey)===null)
          localStorage.setItem(migrationKey, expected)
        if (!store.save(snapshot) || localStorage.getItem(key)!==raw) throw Error('Could not save')
        expected = raw
        previous = snapshot
        batch = work
        legacy = false
        if (reset) {
          if (course.legacyKey) localStorage.removeItem(course.legacyKey)
          localStorage.removeItem(undoKey)
          localStorage.removeItem(migrationKey)
        }
      } catch { state='unavailable'; return false }
      if (link) {
        state = 'opening'
        // Serialize the compare-and-write transactions. If a previous one
        // aborts, the next snapshot still includes its unconfirmed events.
        pending = pending.then(()=>write(link.db,raw,stamp,work)).catch(()=>{
          if (state==='opening' && expected===raw) state='local-only'
        })
      }
      return true
    } catch { state = 'invalid'; return false }
  }

  // Read a single confirmed generation for an explicit import. The outbox
  // can contain v1 records and coalesced positions. Only the journal has the
  // immutable v2 evidence. A demo acknowledgement never drains either store.
  async function syncSource(): Promise<GuestSyncSource> {
    const raw = expected
    const unavailable = 'No verified guest journal to import'
    await pending
    const unchanged = () => !restoring && state==='mirrored' && current() && raw===expected && raw===mirrored
    if (!link || !hasBaseline || !raw || !unchanged()) throw Error(unavailable)
    const snapshot = decode(raw)
    const stamp = snapshot.guestMirror
    if (!stamp) throw Error(unavailable)
    return new Promise((resolve,reject) => {
      const tx = link.db.transaction(['progress','events'],'readonly')
      const progress = tx.objectStore('progress')
      const journal = tx.objectStore('events')
      const saved = progress.get('current')
      const summary = progress.get('baseline')
      const keys = journal.getAllKeys()
      const records = journal.getAll()
      tx.onabort = () => reject(Error(unavailable))
      tx.oncomplete = () => {
        try {
          if (saved.result!==raw || !unchanged()) throw Error(unavailable)
          const initial = checkedBaseline(summary.result,stamp,course)
          const events: LearningEvent[] = records.result
          if (events.some((e,i) => !object(e) || keys.result[i]!==e.eventId)) throw Error(unavailable)
          // Keys sort lexically. Skipped sequences are valid after offline
          // checkpoint coalescing, a v1 migration or an explicit reset.
          events.sort((a,b) => a.sequence-b.sequence)
          checkEvents(events,stamp,course)
          const ids = new Set(keys.result)
          const reviews = events.filter(e => e.type==='review').length
          if ((events.length && events.at(-1)!.sequence!==stamp.sequence) ||
              readPending(stamp,course).events.some(e => !ids.has(e.eventId)) ||
              initial.reviewCount+reviews!==(snapshot.history ?? 0)) throw Error(unavailable)
          resolve({key:initial.learnerId, baseline:initial, events})
        } catch { reject(Error(unavailable)) }
      }
    })
  }

  // A preview is bound to the exact pair of saves the learner inspected.
  // Never fill in a missing primary or resolve a conflict on boot.
  async function recovery(checkSnapshot?: CheckSnapshot): Promise<Recovery> {
    await pending
    const primary = expected, disk = mirrored, wasLegacy = legacy
    const unchanged = () => state !== 'closed' && state !== 'unavailable' &&
      read() === primary && wasLegacy === (localStorage.getItem(key) === null) && mirrored === disk
    if (!unchanged()) throw Error('Reopen this course before restoring')
    const local = readable(primary), copy = readable(disk)
    const undoRaw = localStorage.getItem(undoKey)
    const conflict = state === 'conflict' || state === 'invalid'
    const a = local?.guestMirror, b = copy?.guestMirror
    // Only revisions of the same installation are comparable. Never offer
    // a superseded generation as a way to reverse a course reset.
    const sameDevice = a && b && a.id === b.id
    let active = sameDevice && (b.resetAt ?? 0) > a.revision ? undefined : local
    let mirrorCopy = sameDevice && (a.resetAt ?? 0) > b.revision ? undefined : copy
    // A record can pass the shared decoder yet contain invalid course data.
    // Only confirmed damage removes a choice. An unavailable lesson or a
    // different course edition must never be mistaken for a damaged record.
    if (conflict && checkSnapshot) {
      if (active && !(await checkSnapshot(withoutStamp(active), 'local'))) active = undefined
      if (mirrorCopy && !(await checkSnapshot(withoutStamp(mirrorCopy), 'mirror'))) mirrorCopy = undefined
      if (!unchanged()) throw Error('Progress changed during verification')
    }
    const result: Recovery = {current:active && withoutStamp(active)}
    if (conflict && !active && !mirrorCopy) result.damaged = true

    function candidate(value: Snapshot, prior?: Snapshot, exportedAt?: number): Candidate {
      const data = withoutStamp(value)
      const frozen = JSON.stringify(data)
      return {state:data, exportedAt, hasUndo:!!prior, async apply() {
        if (restoring || !unchanged() || localStorage.getItem(undoKey) !== undoRaw)
          throw Error('Progress changed during preview')
        const next = decode(frozen)
        const revision = Math.max(a?.revision ?? 0, b?.revision ?? 0) + 1
        if (!counter(revision)) throw Error('Invalid revision')
        const stamp = next.guestMirror = {
          id: b?.id ?? a?.id ?? crypto.getRandomValues(new Uint32Array(4)).join('-'),
          revision, resetAt:revision, sequence:Math.max(a?.sequence ?? 0,b?.sequence ?? 0)
        }
        const raw = JSON.stringify(next)
        const saved = JSON.stringify({id:stamp.id, resetAt:revision, state:prior && withoutStamp(prior)})
        // Stage the rollback record *before* replacing the synchronous save.
        // Its generation prevents reuse after reset, even after an interrupted write.
        let staged = false
        function replace() {
          if (!unchanged() || localStorage.getItem(undoKey) !== undoRaw) throw Error('Newer save')
          localStorage.setItem(undoKey, saved)
          staged = true
          if (localStorage.getItem(undoKey) !== saved || !unchanged() ||
            !store.save(next) || localStorage.getItem(key) !== raw) throw Error('Storage unavailable')
        }
        function rollback() {
          if (localStorage.getItem(key) === raw) {
            if (wasLegacy || primary === null) localStorage.removeItem(key)
            else localStorage.setItem(key,primary)
          }
          if (localStorage.getItem(undoKey) === saved) {
            if (undoRaw === null) localStorage.removeItem(undoKey)
            else localStorage.setItem(undoKey,undoRaw)
          }
        }
        restoring = true
        try {
          if (link) {
            await new Promise<void>((resolve,reject) => {
              const tx = link.db.transaction(stores,'readwrite')
              const progress = tx.objectStore('progress')
              const check = progress.get('current')
              tx.onabort = () => reject(Error('Could not replace progress'))
              tx.oncomplete = () => resolve()
              check.onsuccess = () => {
                if (check.result !== disk) return tx.abort()
                try {
                  replace()
                  tx.objectStore('outbox').clear()
                  tx.objectStore('events').clear()
                  // The next course boot resolves legacy slots and aliases
                  // before capturing the baseline of the replacement.
                  progress.delete('baseline')
                  progress.put(raw,'current')
                } catch { tx.abort() }
              }
            })
          } else replace()
          // Old pagehide handlers must not save the obsolete in-memory lesson.
          state = 'closed'
          clock?.close()
          link?.db.close()
        } catch (error) {
          if (staged) rollback()
          throw error
        } finally { restoring = false }
      }}
    }
    if (conflict) {
      if (mirrorCopy) result.mirror = candidate(mirrorCopy, active)
      if (active) result.local = candidate(active, mirrorCopy)
    }
    if (!result.local || !result.mirror) result.file = text => {
      const file = readBackup(text, course)
      return candidate(file.state, active ?? mirrorCopy, file.exportedAt)
    }
    if (undoRaw && local?.guestMirror && !conflict) {
      try {
        const undo = JSON.parse(undoRaw)
        if (undo.id === local.guestMirror.id && undo.resetAt === local.guestMirror.resetAt && undo.state)
          result.undo = candidate(decode(JSON.stringify(undo.state)), local)
      } catch { /* A broken undo record must not prevent restoring a file. */ }
    }
    return result
  }

  return {
    recovery, syncSource,
    key, get health() { current(); return state },
    load(fresh) {
      if (!previous || !current()) return fresh()
      return Object.assign(fresh(),structuredClone(withoutStamp(previous)))
    },
    save: (value,actions) => commit(value,false,actions),
    reset: value => commit(value, true),
    flush: () => pending,
    async close() {
      await pending
      state = 'closed'
      clock?.close()
      link?.db.close()
    },
    async backup() {
      await pending
      if (!current() || !previous) throw Error('No verified local progress to export')
      return JSON.stringify({ version: 1, language: course.language, courseId: course.id,
        exportedAt: Date.now(), state: withoutStamp(previous) })
    }
  }
}
