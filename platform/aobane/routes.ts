import type {AobaneReader} from './adapter.ts'

// Resolve links from the catalogue alone. Reading a chapter would require
// downloading the very lesson package that this route is meant to select.
type RouteContent = Pick<AobaneReader, 'courseMap' | 'sessions' | 'arrivals' | 'audioLessons'> & {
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
    const recording = aliases['lesson:' + key]
    const item = content.sessions.get(recording ?? aliases['session:' + key] ?? key)
    if (item) {
      if (recording || key === item.id) {
        const audio = content.audioLessons.get(key) ??
          [...content.audioLessons.values()].find(lesson => lesson.practice === item.key)
        if (audio) return {kind:'audio', id:audio.id, packageId:item.packageId, reference}
      }
      if (item.kind === 'arrival') {
        const packageId = content.arrivals[item.index]!.kind === 'sequence' ? item.packageId : undefined
        return {kind:'arrival', index:item.index, packageId, reference}
      }
      return {kind:'pilot', index:item.index, reference}
    }
  }
  return {kind:'home', reference}
}
