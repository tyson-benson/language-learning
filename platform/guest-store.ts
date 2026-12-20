import type { Delivery, LearningEvent } from './learning-events.ts'

type Course = { id: string; language: string; revision?: string; legacyKey?: string }
type Health = 'opening' | 'mirrored' | 'local-only' | 'conflict' | 'invalid' | 'unavailable' | 'closed'
type Store = { key: string; load(fresh: () => object): object; save(state: object): boolean }
type CheckSnapshot = (snapshot: object, source: 'local' | 'mirror') => Promise<boolean>
export interface WrappedStore extends Store {
  readonly health: Health
  reset(state: object): boolean
  backup(): Promise<string>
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

type Stamp = { id: string; revision: number; sequence: number; resetAt?: number }
type Practice = { done?: boolean; inProgress?: boolean; step?: number;
  attempt?: { stepId?: string; rounds?: { turn?: number }[] } }
type Bookmark = { chapterId?: string; cueId?: string; cueOffset?: number; position: number; delivery?: Delivery }
type Snapshot = {
  guestMirror?: Stamp
  sessions: Practice[]
  arrivals?: Record<string, Practice>
  audioLessons?: Record<string, Bookmark>
  meetRen?: Bookmark
  progressIds?: {
    scenes: Record<string, string>
    arrivals: Record<string, string>
    audio: Record<string, string>
  }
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

// Replay only real transitions between two ID-indexed snapshots. The original
// slot-based save is a baseline, never a source of synthetic attempts.
function transitions(before: Snapshot | undefined, after: Snapshot, stamp: Stamp, course: Course) {
  const events: LearningEvent[] = []
  if (!before?.progressIds || !after.progressIds) return events
  const occurredAt = Date.now()
  const envelope = (sessionId: string) => ({
    version: 1 as const, courseId: course.id, language: course.language, learnerId: 'guest:' + stamp.id + ':' + (stamp.resetAt ?? 0),
    revision: course.revision ?? 'unknown', sessionId, occurredAt, deviceId: stamp.id,
    sequence: ++stamp.sequence, eventId: stamp.id + ':' + stamp.sequence
  })
  function progress(s: Snapshot) {
    const items = new Map<string, Practice>()
    for (const [slot, key] of Object.entries(s.progressIds!.scenes)) items.set(key, s.sessions[+slot] ?? {})
    for (const [slot, key] of Object.entries(s.progressIds!.arrivals)) items.set(key, s.arrivals?.[slot] ?? {})
    return items
  }
  const turn = (p?: Practice) => p?.attempt?.rounds?.[p.step ?? 0]?.turn
  const prior = progress(before)
  for (const [key, p] of progress(after)) {
    const old = prior.get(key)
    if (p.done && !old?.done) events.push({...envelope(key), type: 'complete'})
    const activityId = p.attempt?.stepId
    if (p.inProgress && id(activityId) &&
      (!old?.inProgress || old.attempt?.stepId !== activityId || turn(old) !== turn(p))) {
      const n = turn(p)
      events.push({...envelope(key), type: 'practice', activityId,
        ...(counter(n) ? {turnId: 'T' + String(n + 1).padStart(3,'0')} : {})})
    }
  }
  const audio = (s: Snapshot, slug: string) => slug === 'meet-ren' ? s.meetRen : s.audioLessons?.[slug]
  for (const [slug, key] of Object.entries(after.progressIds.audio)) {
    const b = audio(after, slug)
    if (!b?.delivery || !id(b.chapterId) || JSON.stringify(b) === JSON.stringify(audio(before, slug))) continue
    const offset = b.cueId ? b.cueOffset : b.position
    if (offset === undefined || !counter(Math.round(offset * 1000))) continue
    events.push({...envelope(key), type: 'checkpoint', chapterId: b.chapterId,
      ...(b.cueId ? {cueId: b.cueId} : {}), delivery: b.delivery, offsetMs: Math.round(offset * 1000)})
  }
  return events
}

// One database per guest course lets reset clear that outbox in the same transaction.
function connect(key: string): Promise<{db: IDBDatabase; raw?: string} | undefined> {
  return new Promise(resolve => {
    let db: IDBDatabase | undefined
    let ended = false
    const fail = () => { ended = true; db?.close(); clearTimeout(timer); resolve(undefined) }
    const timer = setTimeout(fail, 900)
    try {
      const opening = indexedDB.open(key + '.guest', 1)
      opening.onblocked = opening.onerror = fail
      opening.onupgradeneeded = () => {
        opening.result.createObjectStore('progress')
        opening.result.createObjectStore('outbox')
      }
      opening.onsuccess = () => {
        const connection = db = opening.result
        if (ended) return connection.close()
        connection.onversionchange = () => connection.close()
        try {
          const get = connection.transaction('progress').objectStore('progress').get('current')
          get.onerror = fail
          get.onsuccess = () => { clearTimeout(timer); resolve({db: connection, raw: get.result}) }
        } catch { fail() }
      }
    } catch { fail() }
  })
}

export async function openGuestStore(store: Store, course: Course): Promise<WrappedStore> {
  const { key } = store
  const undoKey = key + '.before-restore'
  const link = await connect(key)
  let mirrored = link?.raw
  let state: Health = link ? 'opening' : 'local-only'
  let previous: Snapshot | undefined
  let expected: string | null
  let pending = Promise.resolve()
  let clearOutbox = false
  let legacy = false
  let restoring = false
  const read = () => localStorage.getItem(key) ?? (course.legacyKey ? localStorage.getItem(course.legacyKey) : null)
  try {
    expected = read()
    legacy = localStorage.getItem(key) === null
    try {
      if (mirrored !== undefined && legacy) {
        // Removing the active key must never silently bring back an older backup.
        state = 'conflict'
      } else {
        if (expected !== null) previous = decode(expected)
        if (mirrored !== undefined) {
          const disk = decode(mirrored).guestMirror, local = previous?.guestMirror
          if (expected === mirrored && local) state = 'mirrored'
          else if (!disk || !local || local.id !== disk.id || local.revision <= disk.revision ||
            local.sequence < disk.sequence || (local.resetAt ?? 0) < (disk.resetAt ?? 0)) state = 'conflict'
          else clearOutbox = (local.resetAt ?? 0) > disk.revision
        }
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

  function mirror(raw: string, events: LearningEvent[], reset: boolean) {
    if (!link) return
    state = 'opening'
    pending = new Promise<void>(resolve => {
      const tx = link.db.transaction(['progress','outbox'], 'readwrite')
      tx.onabort = () => { if (state === 'opening') state = 'local-only'; resolve() }
      tx.oncomplete = () => { mirrored = raw; if (state === 'opening' && raw === expected) state = 'mirrored'; resolve() }
      const progress = tx.objectStore('progress')
      const check = progress.get('current')
      check.onsuccess = () => {
        if (check.result !== mirrored) state = 'conflict'
        if (!current()) { tx.abort(); return }
        const outbox = tx.objectStore('outbox')
        if (reset) outbox.clear()
        for (const event of events) {
          // Keep only the latest unsent playback position per session.
          if (event.type === 'checkpoint') outbox.put(event, 'audio:' + event.sessionId)
          else outbox.add(event, event.eventId)
        }
        progress.put(raw, 'current')
      }
    }).catch(() => { if (state === 'opening') state = 'local-only' })
  }

  function commit(value: object, reset = false): boolean {
    if (restoring || !current()) return false
    try {
      const snapshot = decode(JSON.stringify(value))
      const stamp: Stamp = previous?.guestMirror ? {...previous.guestMirror}
        : { id: crypto.getRandomValues(new Uint32Array(4)).join('-'), sequence: 0, revision: 0 }
      snapshot.guestMirror = stamp
      if (!reset && expected === JSON.stringify(snapshot) && (!link || mirrored === expected)) return true
      stamp.revision++
      if (reset) stamp.resetAt = stamp.revision
      const events = transitions(reset ? undefined : previous, snapshot, stamp, course)
      const raw = JSON.stringify(snapshot)
      if (!store.save(snapshot) || localStorage.getItem(key) !== raw) { state = 'unavailable'; return false }
      expected = raw
      previous = snapshot
      legacy = false
      if (reset && course.legacyKey) localStorage.removeItem(course.legacyKey)
      if (reset) localStorage.removeItem(undoKey)
      mirror(raw, events, reset || clearOutbox)
      clearOutbox = false
      return true
    } catch { state = 'invalid'; return false }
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
              const tx = link.db.transaction(['progress','outbox'],'readwrite')
              const progress = tx.objectStore('progress')
              const check = progress.get('current')
              tx.onabort = () => reject(Error('Could not replace progress'))
              tx.oncomplete = () => resolve()
              check.onsuccess = () => {
                if (check.result !== disk) return tx.abort()
                try {
                  replace()
                  tx.objectStore('outbox').clear()
                  progress.put(raw,'current')
                } catch { tx.abort() }
              }
            })
          } else replace()
          // Old pagehide handlers must not save the obsolete in-memory lesson.
          state = 'closed'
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
    recovery,
    key, get health() { current(); return state },
    load(fresh) {
      if (!previous || !current()) return fresh()
      return store.load(fresh)
    },
    save: value => commit(value),
    reset: value => commit(value, true),
    flush: () => pending,
    async close() { await pending; state = 'closed'; link?.db.close() },
    async backup() {
      await pending
      if (!current() || !previous) throw Error('No verified local progress to export')
      return JSON.stringify({ version: 1, language: course.language, courseId: course.id,
        exportedAt: Date.now(), state: withoutStamp(previous) })
    }
  }
}
