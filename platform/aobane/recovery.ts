// Validate before the classic controller can use imported strings, indices or
// nested practice state. An unknown (but well-formed) reference blocks restore.
type Arrival = {
  id: string; sessionId: string; kind: string; lines: readonly unknown[]
  read?: {options: readonly unknown[]}; listen?: {options: readonly unknown[]}
}
type Step = {id: string; prompts?: readonly string[]; options?: readonly string[]; alternate?: object}
type Chapter = {id: string; cues: readonly {id: string}[]}
type Sheet = {rows: readonly (readonly string[])[]; example?: readonly string[]}
export interface RecoveryContext {
  content: {
    tracks: readonly {id: string}[]
    courseMap: {aliases: Readonly<Record<string, string>>}
    scenes: readonly {ref: string; sessionId?: string}[]
    chapters: readonly {id: string}[]
    arrivals: readonly Arrival[]
    sequence(session: Arrival): {steps: readonly Step[]}
    audioLessons: ReadonlyMap<string, {sessionId?: string; chapters: readonly Chapter[]}>
    sheets: ReadonlyMap<string, Sheet>
    entries: ReadonlyMap<string, {options: readonly unknown[]}>
  }
  progressIds: {restore(value: object): object; canSave(value: object): boolean}
  fresh(): object
  loadSession(id: string): Promise<unknown>
}

export class InvalidProgress extends Error {}

type Fields = Record<string, unknown>
function check(valid: unknown): asserts valid {
  if (!valid) throw new InvalidProgress('Invalid Aobane progress')
}
function record(value: unknown, fields?: string): Fields {
  check(value && typeof value === 'object' && !Array.isArray(value))
  const allowed = fields?.split(' ')
  check(Object.keys(value).every(k => !(k in Object.prototype) && (!allowed || allowed.includes(k))))
  return value as Fields
}
function entries(value: unknown) {
  return value === undefined ? [] : Object.entries(record(value))
}
function flags(value: Fields, names: string) {
  for (const name of names.split(' ')) check(value[name] === undefined || typeof value[name] === 'boolean')
}
function choice(value: unknown, options: string[]) {
  check(value === undefined || typeof value === 'string' && options.includes(value))
}
function id(value: unknown): string {
  check(typeof value === 'string' && /^[a-zA-Z0-9._:-]{1,160}$/.test(value) && !(value in Object.prototype))
  return value
}
function count(value: unknown, max = Number.MAX_SAFE_INTEGER): value is number {
  return typeof value === 'number' && Number.isSafeInteger(value) && value >= 0 && value <= max
}
function indices(list: unknown, length: number) {
  check(Array.isArray(list) && list.every(n => count(n, length-1)) && new Set(list).size === list.length)
}
const ratings = ['independent','supported','later']
function practice(value: unknown) {
  const item = record(value, 'step attempt done visits read listen spoke recall model inProgress')
  flags(item, 'done model inProgress')
  check(item.visits === undefined || count(item.visits))
  check(item.step === undefined || count(item.step))
  const results = ['First try','Retried','Transcript used','No audio evidence']
  choice(item.read, results)
  choice(item.listen, results)
  choice(item.spoke, ratings)
  choice(item.recall, ratings)
  if (item.inProgress || item.step) check(item.attempt && count(item.step))
  return item
}
function station(a: Fields, session: Arrival) {
  const attempt = record(a, 'read listen model round order')
  flags(attempt, 'model')
  const vowels = session.id === 'B01-02'
  const rounds = vowels ? session.lines.length : 1
  if (vowels) {
    indices(a.order, rounds)
    check(Array.isArray(a.order) && a.order.length === rounds)
  } else check(a.order === undefined)
  check(count(a.round, rounds-1))
  for (const key of ['read','listen'] as const) {
    const answers = a[key]
    check(Array.isArray(answers) && answers.length <= (key === 'read' ? 1 : rounds))
    if (key === 'listen') check(answers.length >= a.round)
    for (const value of answers) {
      const answer = record(value, 'text heard done misses')
      flags(answer, 'text heard done')
      if (answer.misses !== undefined)
        indices(answer.misses, key === 'listen' && vowels ? rounds : session[key]!.options.length)
    }
  }
}

function sequence(item: Fields, steps: readonly Step[], unknown: Set<string>) {
  const a = record(item.attempt, 'stepId rounds retiredRounds')
  check(Array.isArray(a.rounds))
  const key = (n: number) => 'A' + String(n+1).padStart(3,'0')
  const target = id(a.stepId ?? key(Number(item.step ?? 0)))
  if (!steps.some(s => s.id === target)) unknown.add(target)
  const seen = new Set<string>()
  function visit(name: string, round: Fields) {
    check(!seen.has(name))
    seen.add(name)
    const step = steps.find(s => s.id === name)
    if (!step) { unknown.add(name); return }
    flags(round,'correct heard checked text hint help alternate')
    choice(round.rating, ratings)
    check(count(round.turn, step.prompts ? 1 : 0) && (!round.alternate || step.alternate))
    if (round.turn || round.second !== undefined)
      flags(record(round.second,'text heard hint'), 'text heard hint')
    indices(round.misses, step.options?.length ?? 0)
  }
  const fields = 'activityId misses turn second text heard hint help alternate rating checked correct'
  for (const [name, value] of entries(a.retiredRounds)) visit(id(name), record(value, fields))
  a.rounds.forEach((value, i) => {
    // A previously inserted step may still have an empty slot.
    if (value === null) return
    const round = record(value, fields)
    visit(id(round.activityId ?? key(i)), round)
  })
}

const indexedCard = /^(?:intro-|line-)?\d+-\d+$/
function grade(value: unknown) {
  const g = record(value, 'stage at')
  check(count(g.stage, 5) && count(g.at, 8640000000000000))
}
function deck(key: string, content: RecoveryContext['content'], unknown: Set<string>) {
  // Numeric cards have already been resolved (or retired) by ProgressIds.
  if (indexedCard.test(key)) return
  const example = /^ex-([\w]+)-(\d+)$/.exec(key)
  const way = /^way:([\w-]+):(0|[1-9]\d*)$/.exec(key)
  const row = /^fd:([\w-]+):([^:<>"'&\p{Cc}]{1,256})$/u.exec(key)
  if (example) {
    if (!content.entries.has(example[1] + '-' + (Number(example[2])+1))) unknown.add(key)
  } else if (way) {
    if (!content.entries.get(way[1]!)?.options[Number(way[2])]) unknown.add(key)
  } else if (row) {
    const sheet = content.sheets.get(row[1]!)
    if (!sheet || !(sheet.example?.[0] === row[2] || sheet.rows.some(r => r[0] === row[2]))) unknown.add(key)
  } else throw new InvalidProgress('Invalid review card')
}

export async function inspectProgress(state: object, {content, progressIds, fresh, loadSession}: RecoveryContext) {
  // parseGuestBackup checks the envelope, base shape and index uniqueness first.
  const raw = record(state, 'current tracks readChapters lastChapter lastSession arrivals sessions cards slow history ' +
    'hideRoman pairKana wordGuide foundationPractice speechPractice meetRen audioLessons progressIds retiredCards retiredPilots')
  check(Array.isArray(raw.sessions) && count(raw.current, raw.sessions.length-1))
  flags(raw,'slow hideRoman pairKana')
  if (raw.wordGuide !== undefined) {
    const prefs = record(raw.wordGuide, 'follow english colours')
    flags(prefs,'follow english')
    choice(prefs.colours,['always','off','inspect'])
  }
  const cards = record(raw.cards)
  const unknown = new Set<string>()
  const tracks = new Set(content.tracks.map(t => t.id))
  const chapters = new Set(content.chapters.map(c => c.id))
  const pilots = new Set(content.scenes.map(s => s.sessionId ?? content.courseMap.aliases['session:'+s.ref]))
  const arrivals = new Map(content.arrivals.map(s => [s.id, s]))
  const stationIds = new Set(content.arrivals.map(s => s.sessionId))
  const lessons = new Set([...content.audioLessons.keys()].map(k => content.courseMap.aliases['lesson:'+k] ?? k))
  const know = (set: ReadonlySet<string | undefined>, key: unknown) => {
    if (!set.has(id(key))) unknown.add(id(key))
  }
  const length = raw.sessions.length
  if (raw.tracks !== undefined) check(Array.isArray(raw.tracks) && raw.tracks.every(i => count(i, length-1)))
  if (raw.progressIds !== undefined) {
    const index = record(raw.progressIds, 'version tracks scenes arrivals audio reader cards')
    check(Array.isArray(index.tracks) && new Set(index.tracks).size === index.tracks.length)
    // Only pre-index backups may rely on frozen slot order. A partial v2
    // mapping can silently move a bookmark or attach a grade to another card.
    const sceneIds = record(index.scenes)
    check(Object.hasOwn(sceneIds, raw.current))
    if (Array.isArray(raw.tracks)) {
      check(raw.tracks.length <= index.tracks.length && raw.tracks.every(i => Object.hasOwn(sceneIds,i)))
    }
    raw.sessions.forEach((item, i) => {
      if (Object.keys(item).length) check(Object.hasOwn(sceneIds,i))
    })
    const cardIds = record(index.cards), arrivalIds = record(index.arrivals), audioIds = record(index.audio)
    for (const key of Object.keys(cards)) if (indexedCard.test(key)) check(Object.hasOwn(cardIds,key))
    for (const [key] of entries(raw.arrivals)) check(Object.hasOwn(arrivalIds,key))
    for (const [key] of entries(raw.audioLessons)) check(Object.hasOwn(audioIds,key))
    if (raw.meetRen !== undefined) check(Object.hasOwn(audioIds,'meet-ren'))
    if (raw.lastChapter != null) check(index.reader !== undefined)
    for (const k of index.tracks) know(tracks,k)
    for (const [slot,k] of Object.entries(sceneIds)) {
      check(/^(0|[1-9]\d*)$/.test(slot) && Number(slot) < length)
      know(pilots,k)
    }
    for (const [k,v] of Object.entries(arrivalIds)) { id(k); know(stationIds,v) }
    for (const [k,v] of Object.entries(audioIds)) { id(k); know(lessons,v) }
    if (index.reader !== undefined) know(chapters,index.reader)
    for (const k of Object.keys(cardIds)) check(indexedCard.test(k) && Object.hasOwn(cards, k))
  }
  for (const [k,v] of entries(raw.lastSession)) {
    know(tracks,k)
    if (!stationIds.has(id(v))) know(pilots,v)
  }
  for (const [k,v] of entries(raw.readChapters)) { know(chapters,k); check(typeof v === 'boolean') }
  if (raw.lastChapter != null) check(count(raw.lastChapter))
  for (const [key, value] of entries(raw.foundationPractice)) {
    if (!content.sheets.has(id(key))) unknown.add(key)
    for (const answers of Object.values(record(value,'0 1 2')))
      for (const [prompt,ok] of Object.entries(record(answers)))
        check(/^[^:<>"'&\p{Cc}]{1,256}$/u.test(prompt) && typeof ok === 'boolean')
  }
  for (const [key, value] of entries(raw.speechPractice)) {
    const entry = content.entries.get(id(key))
    if (!entry) unknown.add(key)
    for (const answers of Object.values(record(value,'notice say')))
      for (const [n,ok] of Object.entries(record(answers)))
        check(/^\d+$/.test(n) && (!entry || entry.options[+n]) && typeof ok === 'boolean')
  }

  for (const [key, value] of entries(raw.retiredPilots)) { id(key); practice(value) }
  for (const value of Object.values(cards)) grade(value)
  if (raw.retiredCards !== undefined) {
    check(Array.isArray(raw.retiredCards))
    for (const row of raw.retiredCards) {
      check(Array.isArray(row) && row.length === 3 && indexedCard.test(id(row[0])))
      grade(row[1])
      check(Array.isArray(row[2]) && row[2].length === 2 && row[2].every(id))
    }
  }
  // Dry-run the exact slot and alias migration used at boot. Never commit
  // an ambiguous mapping, even when both conflicting entries look valid.
  const db = record(progressIds.restore({...fresh(), ...state}))
  check(progressIds.canSave(db) && Array.isArray(db.sessions))
  if (raw.lastChapter != null && db.lastChapter === undefined) unknown.add('chapter:'+raw.lastChapter)
  for (const key of Object.keys(record(db.cards))) deck(key, content, unknown)
  if (Array.isArray(db.retiredCards)) for (const row of db.retiredCards) unknown.add(row[0])
  for (const [key] of entries(db.retiredPilots)) unknown.add(id(key))

  let completed = 0
  for (const value of db.sessions) {
    const item = practice(value)
    if (item.done) completed++
    check(count(item.step ?? 0, 3))
    if (item.attempt !== undefined) flags(record(item.attempt,'read listen model heard text'),'read listen model heard text')
  }
  // Only IDs from the trusted catalogue can trigger a package load.
  const loaded = new Set<string>()
  async function prepare(key: string) {
    if (!loaded.has(key)) { await loadSession(key); loaded.add(key) }
  }
  for (const [key,value] of entries(db.arrivals)) {
    const arrival = arrivals.get(id(key))
    if (!arrival) { unknown.add(key); continue }
    const item = practice(value)
    if (item.done) completed++
    if (item.attempt === undefined) continue
    if (arrival.kind === 'sequence') {
      await prepare(arrival.sessionId)
      sequence(item, content.sequence(arrival).steps, unknown)
    } else {
      check(count(item.step ?? 0, 3))
      station(record(item.attempt), arrival)
    }
  }
  const audio = entries(db.audioLessons)
  check(!audio.some(([key]) => key === 'meet-ren'))
  if (db.meetRen !== undefined) audio.push(['meet-ren', db.meetRen])
  for (const [key,value] of audio) {
    const lesson = content.audioLessons.get(id(key))
    if (!lesson) { unknown.add(key); continue }
    const b = record(value,'index position finished scene examples chapterId cueId cueOffset delivery')
    flags(b,'finished')
    choice(b.scene,['natural','clear','practice'])
    choice(b.examples,['natural','clear','practice','guided'])
    check(b.index === undefined || count(b.index))
    check(b.cueOffset === undefined || typeof b.cueOffset === 'number' && Number.isFinite(b.cueOffset) && b.cueOffset >= 0)
    if (lesson.sessionId) await prepare(lesson.sessionId)
    const chapter = b.chapterId === undefined ? lesson.chapters[Number(b.index ?? 0)]
      : lesson.chapters.find(c => c.id === b.chapterId)
    if (!chapter) unknown.add(key+':'+(b.chapterId ?? b.index))
    else if (b.cueId !== undefined && !chapter.cues.some(c => c.id === b.cueId)) unknown.add(key+':'+b.cueId)
  }
  const reviews = raw.history ?? 0
  check(count(reviews))
  return {completed, cards:Object.keys(cards).length + (Array.isArray(raw.retiredCards) ? raw.retiredCards.length : 0),
    reviews, bookmarks:audio.length, unknown:[...unknown]}
}
