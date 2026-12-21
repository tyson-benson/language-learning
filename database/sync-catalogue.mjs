// Build trusted membership data from the same packaged content the studio reads.
import {readCourse} from '../tools/course-reader.cjs'
import {courseRevision} from '../tools/course-revision.mjs'
import {archiveCatalogue, packageCatalogues} from './sync-releases.mjs'
import ProgressIds from '../web/shared/progress-ids.js'
import {baseline} from '../platform/guest-events.ts'

function activities(reader, session) {
  const row = session.kind === 'arrival' ? reader.arrivals[session.index] : reader.scenes[session.index]
  if (row.kind === 'sequence') {
    return Array.from(reader.sequence(row).steps, step => ({
      id:step.id,
      // The sequence player also bookmarks turn zero on single-turn exercises.
      turns:step.prompts ? ['T001','T002'] : ['T001'],
      skills:[step.options ? step.clips ? 'listen' : 'read' : step.clips ? 'speak' : 'recall']
    }))
  }
  // The vowel lesson shuffles its listening prompts, retaining the original line IDs.
  const vowels = row.id === 'B01-02' ? Array.from(row.lines, (_,i) => 'T'+String(i+1).padStart(3,'0')) : []
  return ['read','listen','speak'].map(id => ({id, turns:id==='listen' ? vowels : [], skills:[id]}))
}

function cardIndex(reader, course) {
  // Feed every published slot through the actual save and guest import adapters.
  // This preserves explicit card IDs, frozen ordinal fallbacks and Foundation
  // code-point encoding without maintaining a second copy of those algorithms.
  const cards = {}, drillSlots = {}
  const add = slot => { cards[slot] = {stage:0, at:0} }
  const drill = slot => { drillSlots[slot] = {stage:0, at:0} }
  reader.scenes.forEach((row,i) => row.cards.forEach((_,j) => add(i+'-'+j)))
  reader.arrivals.forEach((row,i) => row.cards.forEach((_,j) => add('intro-'+i+'-'+j)))
  reader.chapters.forEach((row,i) => row.lines.forEach((_,j) => add('line-'+i+'-'+j)))
  for (const {id, rows, example} of reader.sheets.values()) {
    for (const row of rows) {
      const slot = 'fd:'+id+':'+row[0]
      add(slot)
      drill(slot)
    }
    if (example) add('fd:'+id+':'+example[0])
  }
  for (const {key, ref, options} of reader.entries.values()) {
    // Every option can be drilled. The first curriculum option shares its
    // review slot with the example, and story examples share the line slot.
    options.forEach((_,i) => {
      const slot = 'way:'+key+':'+i
      drill(slot)
      if (i===0 && key.startsWith(ref+'-')) add('ex-'+ref+'-'+(Number(key.split('-')[1])-1))
      else if (i!==0 || !key.startsWith('story-')) add(slot)
    })
  }
  const ids = ProgressIds.create({...reader, aliases:reader.courseMap.aliases, legacySlots:{scenes:[], arrivals:[]}})
  function mapped(slots) {
    const snapshot = ids.snapshot({current:0, tracks:[], sessions:[], arrivals:{}, cards:slots})
    const summary = baseline(snapshot, {id:'0',revision:1,sequence:0}, course)
    if (summary.cards.length !== Object.keys(slots).length) throw Error('Unmapped review slot')
    return summary.cards
  }
  const index = new Map()
  for (const {sessionId,cardId} of mapped(cards)) {
    if (!index.has(sessionId)) index.set(sessionId, [])
    index.get(sessionId).push(cardId)
  }
  const drills = mapped(drillSlots).map(({cardId:id}) => ({
    id, skills:id.startsWith('way:') ? ['notice','speak'] : ['read','listen','speak']
  }))
  return {cards:index,drills}
}

export async function syncCatalogue() {
  const course = {id:'ja-aobane', language:'ja'}
  const reader = readCourse(course.id)
  const {cards,drills} = cardIndex(reader, course)
  const audio = new Map()
  for (const lesson of reader.audioLessons.values()) {
    // Short dialogues resolve through the permanent alias just like guest bookmarks.
    const owner = reader.courseMap.aliases['lesson:'+lesson.id]
    audio.set(owner, Array.from(lesson.chapters, chapter => ({
      id:chapter.id, cues:Array.from(chapter.cues,c => c.id),
      deliveries:['natural', ...Object.keys(chapter.versions ?? {})]
    })))
  }
  const sessions = Array.from(reader.sessions.values(), session => ({
    id:session.id, cards:cards.get(session.id) ?? [], activities:activities(reader,session),
    chapters:audio.get(session.id) ?? []
  }))
  const reading = Array.from(reader.chapters, ({id}) => ({id, cards:cards.get(id) ?? []}))
  return {language:course.language, courseId:course.id, revision:await courseRevision(),
    sessions, reading, reference:cards.get('reference') ?? [], drills}
}

if (import.meta.main) {
  const args = process.argv.slice(2)
  if (!args.length) process.stdout.write(JSON.stringify(await syncCatalogue())+'\n')
  else if (args.length===1 && args[0]==='--archive') await archiveCatalogue(await syncCatalogue())
  else if (args.length===2 && args[0]==='--package' && args[1]) await packageCatalogues(await syncCatalogue(),args[1])
  else throw Error('Usage: node database/sync-catalogue.mjs [--package <directory> | --archive]')
}
