import type {WordPart, WordParts, GuideSample} from '../shared/words.ts'

type Cue = {
  at: number
  who: string
  text: string
  model?: string
  mentions?: readonly string[]
  take?: string
  reading?: string
  context?: string
  translation?: string
  pair?: string
  slots?: readonly number[]
  beats?: readonly (readonly [number, string])[]
}
type Track = {summary: string; cues: readonly Cue[]; versions?: unknown}

export type ScriptSource = {
  parts: WordParts
  roles: readonly (readonly [string, string])[]
  samples: readonly GuideSample[]
  labels: Readonly<Record<string,string>>
  finish: string
  leadIn?: readonly string[]
  clock(seconds: number): string
}

// The media controller reports boundaries. The slider and slideshow use its
// continuous position independently and never cause transcript redraws.
export type Boundary = {
  track: Track
  dialogue?: readonly Track[]
  index: number
  line: number
  word: number
  mark: number
  finished: boolean
}

function rows(source: ScriptSource, track: Track, turn?: number) {
  function row(cue: Cue, index: number) {
    const label = turn == null ? source.clock(cue.at) : String(turn + 1).padStart(2, '0')
    return {
      index:turn ?? index, turn:turn != null, label,
      title:cue.who + (cue.take ? ' · ' + source.labels[cue.take] : ''),
      action:'Play ' + cue.who + ' · ' + label + ' · ' + cue.text
    }
  }
  return track.cues.flatMap((cue, index) => {
    if (cue.translation) return []
    const next = track.cues[index + 1]
    const id = cue.model
    return [{
      ...row(cue, index), text:cue.text,
      translation:next?.translation ? row(next, index + 1) : undefined,
      reading:cue.reading, japanese:!!id,
      words:id ? source.parts.japanese(id) : cue.mentions ? source.parts.host(cue) : undefined,
      gloss:id ? source.parts.english(id, cue.context) : undefined
    }]
  })
}

function caption(source: ScriptSource, state: Boundary) {
  const {track, line, finished} = state
  const cue = finished ? undefined : track.cues[line]
  const original = cue?.translation ? track.cues[line - 1] : cue
  const pair = cue?.pair
  const words: readonly WordPart[] = pair ? source.parts.japanese(pair) : cue ? source.parts.host(cue)
    : [finished ? source.finish : source.leadIn?.[state.index] ?? track.summary]
  return {
    who:finished ? 'Lesson complete' : cue?.take && track.versions
      ? cue.who + ' · ' + source.labels[cue.take] : cue?.who || 'Listen',
    words, japanese:!!pair, reading:original?.reading ?? '',
    gloss:pair ? source.parts.english(pair, original?.context) : [],
    beats:cue?.beats ?? []
  }
}

// Keep the transcript stable across word ticks and short dialogue turns.
// A new recording can change both its cue times and the speakers' labels.
export function script(source: ScriptSource) {
  let previous: Boundary | undefined
  let transcript: ReturnType<typeof rows>
  let current: ReturnType<typeof caption>
  let layout: string | null
  return (state: Boundary) => {
    const {track, dialogue, line, index, word, finished} = state
    const changed = previous?.track !== track
    if (dialogue ? dialogue !== previous?.dialogue : changed || previous?.dialogue) {
      transcript = dialogue ? dialogue.flatMap((item, i) => rows(source, item, i)) : rows(source, track)
    }
    if (changed) {
      layout = dialogue ? null : track.cues.some(c => c.beats) ? 'beats'
        : track.cues.some(c => c.pair) ? 'translation' : 'speech'
    }
    if (changed || previous?.line !== line || previous?.finished !== finished) current = caption(source, state)
    previous = state
    const cue = track.cues[line]
    return {
      transcript, layout, caption:current,
      active:finished ? null : dialogue ? index : line,
      pair:dialogue ? index : cue?.translation ? line - 1 : line,
      slot:!cue?.pair || word < 0 || finished ? null : cue.slots?.[word] ?? word,
      mark:state.mark
    }
  }
}
export type ScriptFrame = ReturnType<ReturnType<typeof script>>
