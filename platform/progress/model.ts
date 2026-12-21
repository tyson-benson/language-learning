import type {TrackPicker} from '../shared/track-switcher.ts'

type Session = Readonly<{
  done?: boolean
  inProgress?: boolean
  step?: number
  read?: string
  listen?: string
  spoke?: 'independent' | 'supported' | 'later'
}>
type Practice = Readonly<{ref: string; title: string; level: string; session: Session}>
type SpeechCheck = Readonly<Partial<Record<'notice' | 'say', Readonly<Record<string, boolean>>>>>
type Score = Readonly<{count: number; recalled: number}>
type Topic = Readonly<{id: string; title: string; scores: readonly Score[]}>

export interface ProgressApi {
  readonly tracks: TrackPicker
  readonly title: string
  readonly languageName: string
  readonly history: number
  readonly totalCards: number
  readonly dueCards: number
  readonly entries: readonly Practice[]
  readonly ways: readonly SpeechCheck[]
  readonly skills: readonly string[]
  readonly topics: readonly Topic[]
  practice(ref: string): void
  review(): void
  openTopic(id: string, trigger: HTMLElement): void
  confirmReset?(): void
  manage?(panel: 'profile' | 'recovery'): void
}

const speaking = {
  independent: 'Self-rated independent',
  supported: 'With help',
  later: 'Deferred'
}

// Each audience has a separate latest self-check. A missed attempt still counts.
function score(ways: readonly SpeechCheck[], skill: keyof SpeechCheck) {
  const answers = ways.flatMap(item => Object.values(item[skill] ?? {}))
  return answers.length ? answers.filter(Boolean).length + ' of ' + answers.length : 'Not tried yet'
}

export function practiceSummary({entries, ways}: Pick<ProgressApi, 'entries' | 'ways'>) {
  return {
    completed: entries.filter(item => item.session.done).length,
    rows: entries.map(({ref, title, level, session}) => ({
      ref, title, level,
      read: session.read || 'No attempt',
      listen: session.listen || 'No attempt',
      speak: (session.spoke && speaking[session.spoke]) || 'No attempt',
      action: session.inProgress || session.step ? 'Resume' : session.done ? 'Replay' : 'Start'
    })),
    notice: score(ways, 'notice'),
    say: score(ways, 'say')
  }
}
