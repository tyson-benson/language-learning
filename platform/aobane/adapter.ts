import type { FrameActions } from '../frame.ts'
import { dashboard, type Course, type Session, type Studio, type Track } from '../studio.ts'

type Practice = { step?: number; inProgress?: boolean; done?: boolean }
type Bookmark = { index?: number; position?: number; finished?: boolean }
type AudioLesson = {
  id: string; title: string; practice: string; cover?: string; short?: boolean
  chapters: readonly { duration: number }[]
}

// A permanent manifest ID identifies each activity. The original key and
// array slot remain internal to playback, progress and review adapters.
export type SessionEntry = {
  readonly id: string; readonly episodeId: string; readonly moduleId: string
  readonly key: string; readonly title: string; readonly index: number
  readonly kind: 'arrival' | 'pilot'; readonly packageId?: string
}

// Structural contract for the data-only CourseReader also used by the timing CLI.
export type AobaneReader = {
  tracks: readonly { id: string; title: string; icon: Track['icon'] }[]
  levels: readonly string[]
  chapters: readonly {lines: readonly (readonly string[])[]}[]
  courseMap: {
    aliases: Readonly<Record<string, string>>
    paths: readonly (readonly {items: readonly {chapter?: number; module: {
      id: string; title: string
      episodes: readonly { id: string; title: string; sessions: readonly string[] }[]
    }}[]}[])[]
  }
  sessions: ReadonlyMap<string, SessionEntry>
  arrivals: readonly { sessionId: string; id: string; goal: string; title: string; kind: 'station' | 'sequence' }[]
  scenes: readonly { sessionId: string; ref: string; title: string; about: string }[]
  audioLessons: ReadonlyMap<string, AudioLesson>
}
export interface AobaneController extends FrameActions {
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
  openOutline(moduleId: string, episodeId?: string): void
  openChapter(index: number): void
  read(): void
  status: Studio['sync']['status']
  accountTools?: Required<Pick<Studio['progress'], 'accountKey' | 'preferences' | 'evidence' | 'words' | 'wordAudio' | 'openReference'>>
  guestTools?: Pick<Studio['progress'], 'evidence' | 'wordAudio' | 'conversationClip' | 'conversationMic'>
  backup?: () => Promise<string>
  manage?: Studio['progress']['manage']
  changeCourse(id: string): void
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
      const item = content.sessions.get(row.id)
      if (!item) throw Error('Missing activity ' + row.id)
      const arrival = item.kind === 'arrival'
      const state = arrival ? controller.progress().arrivals[item.key] : controller.progress().sessions[item.index]
      const goal = arrival ? content.arrivals[item.index]!.goal : content.scenes[item.index]!.about
      const lesson = recordings.get(item.key)
      const mark = lesson && controller.bookmark(lesson.id)
      const position = mark && !mark.finished && (mark.index || (mark.position ?? 0) > 1)
        ? (lesson?.short ? 'Line ' : 'Chapter ') + ((mark.index ?? 0) + 1) + ' · ' + controller.clock(mark.position ?? 0)
        : ''
      return {
        ...row, trackId, title: item.title, goal, time: controller.times[item.key] ?? '',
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
    const item = content.sessions.get(id)
    const audio = item && recordings.get(item.key)
    if (!audio) throw Error('Unknown audio lesson')
    return audio.id
  }
  return {
    overview(now) { return dashboard(this, now) },
    reader: {course, catalog, tracks, sessions},
    progress: {
      currentTrack: () => tracks[controller.selected()]!.id,
      lastSession: track => controller.progress().lastSession?.[track],
      hasReadingProgress: track => track === 'love' && controller.progress().lastChapter != null,
      ...controller.guestTools, ...controller.accountTools,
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
    practice(id) {
      const item = content.sessions.get(id)
      if (item?.kind === 'arrival') controller.openArrival(item.index)
      else if (item) controller.start(item.index)
    },
    selectTrack(id) {
      const index = tracks.findIndex(t => t.id === id)
      if (index >= 0) controller.chooseTrack(index)
    },
    read: controller.read,
    navigate: controller.go,
    changeCourse: controller.changeCourse
  }
}
