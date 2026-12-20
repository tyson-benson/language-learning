import type {AobaneReader} from './adapter.ts'

// Resolve links from the catalogue alone. Reading a chapter would require
// downloading the very lesson package that this route is meant to select.
type RouteContent = Pick<AobaneReader, 'courseMap' | 'scenes'> & {
  arrivals: readonly {sessionId: string; kind: string}[]
  audioLessons: ReadonlyMap<string, {id: string; sessionId?: string}>
  sheets: ReadonlyMap<string, unknown>
  entries: ReadonlyMap<string, unknown>
}

type CourseLink = {reference?: string; packageId?: string} & (
  | {kind: 'audio'; id: string}
  | {kind: 'arrival' | 'pilot'; index: number}
  | {kind: 'home'}
)

export function resolveTrack(hash: string, content: Pick<AobaneReader, 'tracks' | 'levels'>) {
  const [name, band] = hash.slice(1).split('/')
  const track = content.tracks.findIndex(item => item.id === name)
  const level = track < 0 ? -1 : content.levels.findIndex(item => item.toLowerCase() === band)
  return {track, level}
}

export function resolveCourseLink(search: string, content: RouteContent): CourseLink {
  const params = new URLSearchParams(search)
  const key = params.get('lesson')
  const topic = params.get('reference')
  const reference = topic && (topic === 'topics' || content.sheets.has(topic) ||
    (topic.startsWith('ways:') && content.entries.has(topic.slice(5)))) ? topic : undefined
  if (key) {
    const {aliases} = content.courseMap
    // A recording slug and its permanent session ID open the player.
    // Legacy practice links such as B01-09 go straight to the activity.
    const audio = content.audioLessons.get(key) ??
      [...content.audioLessons.values()].find(item => aliases['lesson:' + item.id] === key)
    if (audio) return {kind:'audio', id:audio.id, packageId:audio.sessionId, reference}
    const session = aliases['lesson:' + key] ?? aliases['session:' + key] ?? key
    const index = content.arrivals.findIndex(item => item.sessionId === session)
    const arrival = content.arrivals[index]
    if (arrival) {
      return {kind:'arrival', index, packageId:arrival.kind === 'sequence' ? arrival.sessionId : undefined, reference}
    }
    const pilot = content.scenes.findIndex(item => item.ref === key ||
      (item.sessionId ?? aliases['session:' + item.ref]) === session)
    if (pilot >= 0) return {kind:'pilot', index:pilot, reference}
  }
  return {kind:'home', reference}
}
