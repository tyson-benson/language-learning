import { canonicalSessionId } from '../learning-events.ts'
import type { Course, Session, Studio, Track } from '../studio.ts'

type Practice = { step?: number; inProgress?: boolean; done?: boolean }
type Bookmark = { index?: number; position?: number; finished?: boolean }
type AudioLesson = {
  id: string; title: string; practice: string; cover?: string; short?: boolean
  chapters: readonly { duration: number }[]
}

// Structural contract for the data-only CourseReader also used by the timing CLI.
export type AobaneReader = {
  tracks: readonly { id: string; title: string; icon: Track['icon'] }[]
  levels: readonly string[]
  courseMap: {
    aliases: Readonly<Record<string, string>>
    paths: readonly (readonly {items: readonly {module: {
      episodes: readonly { id: string; title: string; sessions: readonly string[] }[]
    }}[]}[])[]
  }
  arrivals: readonly { sessionId: string; id: string; goal: string; title: string }[]
  scenes: readonly { sessionId?: string; ref: string; title: string; about: string }[]
  audioLessons: ReadonlyMap<string, AudioLesson>
}
export interface AobaneController {
  course: Course & {root: string}
  catalog: readonly Course[]
  content: AobaneReader
  times: Readonly<Record<string, string>>
  selected(): number
  progress(): {
    arrivals: Record<string, Practice>
    sessions: readonly Practice[]
    cards: Record<string, { at: number }>
    lastSession?: Record<string, string>
    lastChapter?: number | null
  }
  bookmark(id: string): Bookmark | undefined
  duration(lesson: AudioLesson): string
  clock(seconds: number): string
  mediaURL(path: string): string
  warmLesson(id: string): void
  openLesson(autoplay: boolean, id: string): void
  openArrival(index: number): void
  start(index: number): void
  chooseTrack(index: number): void
  go(page: 'curriculum' | 'progress' | 'review'): void
  read(): void
  status: Studio['sync']['status']
  backup?: () => Promise<string>
  manage?: Studio['progress']['manage']
  changeCourse(id: string): void
  useClassic(): void
}

const art: Record<string,string> = {
  core: 'aobane.webp', fandom: 'cafe.webp', snow: 'lodge.webp', love: 'window.webp'
}

export function aobane(controller: AobaneController): Studio {
  const { content, course, catalog } = controller
  const tracks = content.tracks.map(t => ({
    id: t.id, title: t.title, icon: t.icon, art: course.root + (art[t.id] ?? art['core']), reader: t.id === 'love'
  }))
  const recordings = new Map([...content.audioLessons.values()].map(a => [a.practice, a]))
  const activities = new Map<string, {
    key: string; title: string; goal: string; run(): void; state(): Practice | undefined
  }>()
  for (const [index, s] of content.arrivals.entries()) {
    activities.set(s.sessionId, {
      key: s.id, title: s.title, goal: s.goal,
      run: () => controller.openArrival(index), state: () => controller.progress().arrivals[s.id]
    })
  }
  for (const [index, s] of content.scenes.entries()) {
    const id = s.sessionId ?? canonicalSessionId('session:' + s.ref, content.courseMap.aliases)
    activities.set(id, {
      key: s.ref, title: s.title, goal: s.about,
      run: () => controller.start(index), state: () => controller.progress().sessions[index]
    })
  }
  // Build this index once in authored story order. A dashboard refresh reads
  // only playable sessions from the selected track and no chapter payloads.
  const paths = content.courseMap.paths.map(bands => bands.flatMap((band, i) =>
    band.items.flatMap(item => item.module.episodes.flatMap(episode =>
      episode.sessions.map(id => ({ id, episode: episode.title, level: content.levels[i]! }))
    ))
  ))
  function sessions(trackId: string): Session[] {
    const index = tracks.findIndex(t => t.id === trackId)
    const track = tracks[index]
    if (!track) throw Error('Unknown track')
    return (paths[index] ?? []).map(row => {
      const item = activities.get(row.id)
      if (!item) throw Error('Missing activity ' + row.id)
      const state = item.state()
      const lesson = recordings.get(item.key)
      const mark = lesson && controller.bookmark(lesson.id)
      const position = mark && !mark.finished && (mark.index || (mark.position ?? 0) > 1)
        ? (lesson?.short ? 'Line ' : 'Chapter ') + ((mark.index ?? 0) + 1) + ' · ' + controller.clock(mark.position ?? 0)
        : ''
      return {
        ...row, trackId, title: item.title, goal: item.goal, time: controller.times[item.key] ?? '',
        started: !!(state?.inProgress ?? state?.step), done: !!state?.done,
        audio: lesson && {
          title: lesson.title, position, finished: !!mark?.finished,
          image: lesson.cover ? controller.mediaURL(course.root + lesson.cover) : track.art,
          duration: controller.duration(lesson)
        }
      }
    })
  }
  function audioId(id: string) {
    const item = activities.get(id)
    const audio = item && recordings.get(item.key)
    if (!audio) throw Error('Unknown audio lesson')
    return audio.id
  }
  return {
    reader: {course, catalog, tracks, sessions},
    progress: {
      currentTrack: () => tracks[controller.selected()]!.id,
      lastSession: track => controller.progress().lastSession?.[track],
      hasReadingProgress: track => track === 'love' && controller.progress().lastChapter != null,
      backup: controller.backup, manage: controller.manage
    },
    media: {
      prepare: id => controller.warmLesson(audioId(id)),
      play: id => controller.openLesson(true, audioId(id))
    },
    reviews: {
      summary(now) {
        const cards = Object.values(controller.progress().cards)
        return { total: cards.length, due: cards.filter(card => card.at <= now).length }
      },
      open: () => controller.go('review')
    },
    sync: { status: controller.status },
    practice: id => activities.get(id)?.run(),
    selectTrack(id) {
      const index = tracks.findIndex(t => t.id === id)
      if (index >= 0) controller.chooseTrack(index)
    },
    read: controller.read,
    navigate: controller.go,
    changeCourse: controller.changeCourse,
    useClassic: controller.useClassic
  }
}
