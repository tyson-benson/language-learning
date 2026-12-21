import type {AobaneReader} from '../aobane/adapter.ts'
import {inspectProgress, type RecoveryContext} from '../aobane/recovery.ts'
import type {SequenceRound} from '../aobane/sequence.ts'
import type {Practice, Snapshot} from '../guest-events.ts'
import type {Delivery, LearningEvent} from '../learning-events.ts'
import type {project} from './projection.ts'
import {SyncError} from './protocol.ts'

export type StudyContext = RecoveryContext & {
  content: Pick<AobaneReader,'sessions'>
  cardText?(slot:string):string
}
type Progress = ReturnType<typeof project>
type Resume = {sessionId:string; kind:'practice'} | {sessionId:string; kind:'audio'; slug:string}
type Player = Snapshot & {
  current:number; tracks:number[]; lastSession:Record<string,string>
  arrivals:Record<string,Practice>
}
type Chapter = {
  id:string; duration:number; cues:readonly {id:string; at:number}[]
  versions?:Partial<Record<Delivery,{at:readonly number[]; duration:number}>>
}
function check(value:unknown): asserts value {
  if (!value) throw new SyncError('invalid')
}

// Invert the portable ASCII encoding against the published sheet only.
// No journal string may become a numeric player slot or an arbitrary key.
function reference(id:string, content:StudyContext['content']) {
  const example = /^ex-(\w+)-(\d+)$/.exec(id)
  if (example) {
    check(content.entries.has(example[1]+'-'+(Number(example[2])+1)))
    return id
  }
  const way = /^way:([\w-]+):(0|[1-9]\d*)$/.exec(id)
  if (way) {
    check(content.entries.get(way[1]!)?.options[Number(way[2])])
    return id
  }
  const [,sheetId,encoded] = /^fd:([\w-]+):([a-z0-9.]+)$/.exec(id) ?? []
  const sheet = sheetId && content.sheets.get(sheetId)
  check(sheet)
  const rows = sheet.example ? [...sheet.rows,sheet.example] : sheet.rows
  const row = rows.find(([text]) => text && Array.from(text,c=>c.codePointAt(0)!.toString(36)).join('.')===encoded)
  check(row)
  return 'fd:'+sheetId+':'+row[0]
}

// Match the player's selected delivery timeline. Keep the original offset
// for diffing even if this revision has a shorter recording of the same cue.
function bookmark(event:Extract<LearningEvent,{type:'checkpoint'}>, chapters:readonly Chapter[]) {
  const {chapterId, cueId, delivery} = event
  const index = chapters.findIndex(c=>c.id===chapterId)
  const chapter = chapters[index]
  check(chapter)
  const mix = chapter.versions?.[delivery]
  check(delivery==='natural' || mix)
  const offset = event.offsetMs / 1000
  const duration = mix?.duration ?? chapter.duration
  const settings = {
    scene:chapter.versions?.guided || delivery==='guided' ? 'natural' : delivery,
    examples:chapter.versions?.guided ? delivery : 'guided'
  }
  const mark = {index,chapterId,delivery,...settings,finished:false}
  if (!cueId) return {...mark,position:Math.min(duration,offset)}
  const i = chapter.cues.findIndex(c=>c.id===cueId)
  check(i>=0)
  const at = (n:number) => mix?.at[n] ?? chapter.cues[n]?.at ?? duration
  const position = Math.max(at(i),Math.min(at(i)+offset,at(i+1)-0.01))
  return {...mark,position,cueId,cueOffset:offset}
}

// A completion automatically adds ungraded cards in the course controller.
// Legacy summaries already include their own deck. Replay only journalled
// completions and never reset a grade on a repeated visit.
function addReviews(db:Player, completed:ReadonlyMap<string,number>, {content,cardText}:StudyContext) {
  if (!cardText || !completed.size) return
  const text = new Set(Object.keys(db.cards).map(slot=>cardText(slot)))
  const compact = (s:string) => s.replace(/\s/g,'')
  const normalized = new Set([...text].map(compact))
  for (const id of completed.keys()) {
    const owner = content.sessions.get(id)
    check(owner)
    const {kind,index} = owner
    const source = kind==='arrival' ? content.arrivals[index] : content.scenes[index]
    check(source && 'cards' in source && Array.isArray(source.cards))
    source.cards.forEach((_,i)=>{
      const slot = (kind==='arrival' ? 'intro-' : '')+index+'-'+i
      const value = cardText(slot)
      if (kind==='arrival' ? text.has(value) : normalized.has(compact(value))) return
      db.cards[slot] = {stage:0,at:0}
      text.add(value)
      normalized.add(compact(value))
    })
  }
}

// The review queue and history totals must use the same catalogue-only
// reconstruction. Neither a grade nor a completion needs a lesson download.
function restoreDeck(progress:Progress, context:StudyContext) {
  const {content,progressIds} = context
  const {sessions} = content
  const db:Player = {current:0,tracks:[],lastSession:{},sessions:Array.from(content.scenes,()=>({})),
    arrivals:{},cards:{}}
  // ProgressIds owns all numeric card mapping rules, including reordered
  // pilots, stations and reader lines. Give it one temporary slot per ID.
  const ids = progressIds as typeof progressIds & {
    snapshot(db:Player):Player & {progressIds:NonNullable<Snapshot['progressIds']>}
  }
  const indexed = ids.snapshot(db)
  let n = 0
  for (const {sessionId,cardId,stage,dueAt} of progress.cards.values()) {
    let slot:string
    if (sessionId==='reference') slot = reference(cardId,content)
    else {
      const owner = sessions.get(sessionId)
      const family = owner ? owner.kind==='arrival' ? 'intro-' : '' : 'line-'
      slot = family+'0-'+n++
      indexed.progressIds.cards[slot] = [sessionId,cardId]
    }
    indexed.cards[slot] = {stage,at:dueAt}
  }
  const restored = ids.restore(indexed) as Player
  check(ids.canSave(restored) && Object.keys(restored.cards).length===progress.cards.size)
  const visits = new Map<string,number>()
  for (const event of progress.history) if (event.type==='complete')
    visits.set(event.sessionId,(visits.get(event.sessionId) ?? 0)+1)
  addReviews(restored,visits,context)
  return {db:restored,visits,ids}
}

export function additionalDue(progress:Progress, context:StudyContext):number {
  if (!progress.history.some(e=>e.type==='complete')) return 0
  const {db} = restoreDeck(progress,context)
  return Object.keys(db.cards).length - progress.cards.size
}

function resumeRound(history:readonly LearningEvent[], id:string, activityId:string, turnId?:string) {
  const round:SequenceRound = {activityId,misses:[],turn:turnId==='T002' ? 1 : 0}
  if (round.turn) round.second = {}
  for (let i=history.length-1;i>=0;i--) {
    const event = history[i]!
    if (event.sessionId!==id) continue
    if (event.type==='complete') break
    if ((event.type!=='help' && event.type!=='attempt') || event.activityId!==activityId) continue
    // Misses record the outcome only. Preserve support without guessing
    // which option to disable, or awarding a correct answer on replay.
    if (event.type==='attempt') {
      if (event.outcome==='miss' || event.outcome==='supported') round.help = true
      continue
    }
    const turn = event.turnId==='T002' ? (round.second ??= {}) : round
    if (event.source==='transcript') turn.text = true
    else {
      round.help = true
      if (event.source==='hint') turn.hint = true
    }
  }
  return round
}

// Materialise one verified account projection. The context supplies a new
// player with the account's reading preferences and the trusted catalogue.
// No browser storage, guest snapshot or live player is read or modified.
export async function studySnapshot(progress:Progress, context:StudyContext) {
  const {content} = context
  const {sessions,courseMap} = content
  const {byId} = courseMap as typeof courseMap & {byId:ReadonlyMap<string,{track:number}>}
  const {slow,hideRoman,tracks} = context.fresh() as {slow:boolean; hideRoman?:boolean; tracks:number[]}
  const {db,visits,ids} = restoreDeck(progress,context)
  Object.assign(db,{tracks:[...tracks],readChapters:{},slow,
    ...(hideRoman===undefined ? {} : {hideRoman}),history:progress.reviewCount,audioLessons:{}})
  const loaded = new Set<string>()
  async function loadSession(id:string) {
    if (loaded.has(id)) return
    await context.loadSession(id)
    loaded.add(id)
  }
  for (const id of progress.completed) {
    const owner = sessions.get(id)
    check(owner)
    const state = {done:true,visits:visits.get(id) ?? 1}
    if (owner.kind==='arrival') db.arrivals[owner.key] = state
    else db.sessions[owner.index] = state
  }
  for (const [id,{activityId,turnId}] of progress.practice) {
    const owner = sessions.get(id)
    check(owner?.kind==='arrival')
    const arrival = content.arrivals[owner.index]
    check(arrival?.kind==='sequence')
    await loadSession(owner.id)
    const {steps} = content.sequence(arrival)
    const step = steps.findIndex(s=>s.id===activityId)
    check(step>=0 && (!turnId || turnId==='T001' || (turnId==='T002' && steps[step]!.prompts?.[1])))
    const rounds:SequenceRound[] = []
    rounds[step] = resumeRound(progress.history,id,activityId,turnId)
    db.arrivals[owner.key] = {...db.arrivals[owner.key],step,inProgress:true,attempt:{stepId:activityId,rounds}}
  }
  const slugs = new Map([...content.audioLessons.keys()].map(slug=>[courseMap.aliases['lesson:'+slug],slug]))
  for (const [id,event] of progress.audio) {
    const slug = slugs.get(id)
    check(slug && sessions.has(id))
    const lesson = content.audioLessons.get(slug)!
    if (lesson.sessionId) await loadSession(lesson.sessionId)
    const mark = bookmark(event,lesson.chapters as readonly Chapter[])
    if (slug==='meet-ren') db.meetRen = mark
    else db.audioLessons![slug] = mark
  }
  let resume:Resume | undefined
  for (const {sessionId,type} of progress.history) {
    if (type!=='practice' && type!=='checkpoint' && type!=='complete') continue
    const owner = sessions.get(sessionId)
    check(owner)
    const track = byId.get(owner.moduleId)!.track
    if (owner.kind==='pilot') db.tracks[track] = owner.index
    db.current = db.tracks[track]!
    db.lastSession[content.tracks[track]!.id] = sessionId
    resume = type==='complete' ? undefined : type==='practice' ? {sessionId,kind:'practice'}
      : {sessionId,kind:'audio',slug:slugs.get(sessionId)!}
  }

  const snapshot = ids.snapshot(db)
  const report = await inspectProgress(snapshot,{...context,loadSession})
  check(!report.unknown.length)
  return {snapshot,resume}
}
