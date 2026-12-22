import type {Action} from '../guest-events.ts'
import type {Delivery} from '../learning-events.ts'

type Line = {at: number; id?: string; model?: string; take?: Delivery}
type Recording = {id: string; duration: number; mode: Delivery; versions?: object; cues: readonly Line[]}
type Heard = Extract<Action, {type:'listen'}>

// Measure the timed line, not a play request, bookmark or total time on screen.
// A seek, loop or take change breaks continuity. Never add disjoint fragments
// together to make a line appear complete.
export function observeLesson(sessionId: string, save: (event: Heard) => void) {
  const heard = new Set<string>()
  let previous: Recording | undefined
  let end = 0, start = 0, counted = -1
  return (track: Recording, from: number, to: number) => {
    if (!track.id || !sessionId || !(to > from)) return
    if (track !== previous || from !== end) {
      previous = track
      start = from
      counted = -1
    }
    end = to
    for (let i = 0; i < track.cues.length; i++) {
      const cue = track.cues[i]!
      if (cue.at >= to) break
      if (!cue.id || !cue.model || i <= counted) continue
      const until = track.cues[i + 1]?.at ?? track.duration
      const span = until - cue.at
      if (span <= 0 || Math.min(to, until) - Math.max(start, cue.at) < .8 * span) continue
      counted = i
      // A guided explanation mixes natural, clear and practice performances.
      // Unversioned dialogue has only its original performance.
      const delivery = cue.take ?? (track.versions ? track.mode : 'natural')
      const key = track.id + '/' + cue.id
      const replay = heard.has(key)
      heard.add(key)
      save({type:'listen', sessionId, chapterId:track.id, cueId:cue.id, delivery, replay})
    }
  }
}
