import type {Page} from './pages.ts'
import type {Icon} from './shared/icon.ts'

// Everything the dashboard can see. Only the course adapter knows about the
// original storage keys, script globals and numeric exercise positions.
export type Course = Readonly<{ id: string; title: string; language: string; languageName: string }>
export type Track = Readonly<{ id: string; title: string; art: string; reader: boolean; icon: Icon }>
export type Session = Readonly<{
  id: string
  trackId: string
  title: string
  episode: string
  level: string
  goal: string
  time: string
  audio?: { title: string; image: string; duration: string; position: string; finished: boolean }
  started: boolean
  done: boolean
}>
export type SaveState = 'account' | 'local' | 'saving' | 'device' | 'conflict' | 'temporary'
export interface CourseReader {
  course: Course
  catalog: readonly Course[]
  tracks: readonly Track[]
  sessions(track: string): readonly Session[]
}
export type StudyTool = 'plan' | 'dictionary' | 'conversation' | 'insights'
export interface ProgressService {
  accountKey?: string
  words?: import('./dictionary/contract.ts').Book
  openReference?(topic:string):boolean
  downloadJson?(name: string, json: string): void
  downloads?(): void
  openTool?(tool: StudyTool): void
  preferences?(): import('./evidence.ts').StudyPreferences
  evidence?(scope?: 'enrolled'): Promise<import('./evidence.ts').StudyEvidence | undefined>
  wordAudio?(): {
    play(model: string, slot: number, done: (error: boolean) => void, slow?: boolean,
         expected?: import('./dictionary/contract.ts').Encounter): void
    close(): void
  }
  conversationClip?(id: string): string | undefined
  conversationMic?(render: (take: {
    phase: 'idle' | 'requesting' | 'recording' | 'stopping'; url: string; message: string
  }) => void): {toggle(): Promise<void>; clear(): void}
  currentTrack(): string
  lastSession(track: string): string | undefined
  hasReadingProgress?(track: string): boolean
  backup?(): Promise<string>
  manage?(panel: 'profile' | 'recovery'): void
}
export interface ReviewScheduler {
  summary(now: number): { due: number; total: number }
  open(): void
}
export interface SyncStatus {
  status(): SaveState
}
export interface MediaPlayer {
  prepare(session: string): void
  play(session: string): void
}
export interface Studio {
  openCast?(): void
  overview(now: number): Dashboard
  reader: CourseReader
  progress: ProgressService
  reviews: ReviewScheduler
  sync: SyncStatus
  media: MediaPlayer
  practice(session: string): void
  selectTrack(track: string): void
  read(): void
  navigate(page: 'curriculum' | 'progress'): void
  changeCourse(id: string): void
}

export function dashboard(studio: Studio, now: number) {
  const track = studio.reader.tracks.find(t => t.id === studio.progress.currentTrack())
  if (!track) throw Error('Unknown course track')
  const sessions = studio.reader.sessions(track.id)
  const audio = sessions.filter(s => s.audio)
  const started = (s: Session) => s.started || !!s.audio?.position && !s.audio.finished
  const last = studio.progress.lastSession(track.id)
  const next = sessions.find(s => s.id === last && started(s))
    ?? sessions.find(s => !s.done && started(s))
    ?? sessions.find(s => !s.done)
    ?? sessions[0]
  return {
    track, sessions, audio, next,
    continueReading: track.reader && !!studio.progress.hasReadingProgress?.(track.id),
    done: sessions.filter(s => s.done).length,
    reviews: studio.reviews.summary(now),
    status: studio.sync.status()
  }
}

export type Dashboard = ReturnType<typeof dashboard>
export type DashboardView = { refresh(immediate?: boolean): void; destroy(): void }
export type Mount<T = unknown> = (host: HTMLElement, studio: Studio, currentPage?: () => Page) => Promise<DashboardView & T>
