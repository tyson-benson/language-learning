import type {Reply, Scene, Turn} from './scenes.ts'

export type Mode = 'choose' | 'type' | 'speak'
export type Aid = 'hint' | 'meaning' | 'compare'
export interface Entry {
  reply: string
  mode: Mode
  aids: readonly Aid[]
}

export interface Run {
  scene: Scene
  turn: Turn
  history: readonly Entry[]
  aids: readonly Aid[]
  last?: Reply
}

export function start(scene: Scene): Run {
  return {scene, turn:scene.turns['start']!, history:[], aids:[]}
}

export function help(run: Run, aid: Aid): Run {
  if (run.aids.includes(aid) || !run.turn.replies) return run
  return {...run, aids:[...run.aids, aid]}
}

export function answer(run: Run, reply: string, mode: Mode): Run {
  const last = run.turn.replies?.find(option => option.id === reply)
  if (!last) throw Error('Reply unavailable on this turn')
  const turn = run.scene.turns[last.to]
  if (!turn) throw Error('Missing conversation turn')
  return {scene:run.scene, turn, last, aids:[], history:[...run.history, {reply, mode, aids:run.aids}]}
}

const normalize = (s: string) => s.normalize('NFKC').replace(/[\s。、,.?!！？]/gu, '')
  .replace(/[ァ-ヶ]/gu, kana => String.fromCharCode(kana.charCodeAt(0) - 96))

export function match(turn: Turn, value: string) {
  const text = normalize(value)
  return turn.replies?.find(reply => [reply.ja, reply.reading, ...reply.alternatives ?? []]
    .some(form => normalize(form) === text))
}

// Store only the latest route through each scene, including help on the
// current turn. Derive the current prompt and outcome from the authored graph.
// Raw typed text, audio, timestamps and cast dialogue never enter storage.
export const key = (course: string, scene: Scene) =>
  'language-learning.guest.' + course + '.conversation.v1.' + scene.id

export function serialize({history, aids}: Run) {
  return JSON.stringify({history, aids})
}

function checkedAids(aids: unknown): Aid[] {
  if (!Array.isArray(aids) || aids.length > 3 ||
    !aids.every(a => a === 'hint' || a === 'meaning' || a === 'compare')) throw Error('Invalid aid')
  return [...new Set(aids)]
}

export function resume(scene: Scene, raw: string | null) {
  let run = start(scene)
  if (!raw) return run
  try {
    const data = JSON.parse(raw)
    if (!Array.isArray(data.history) || data.history.length > 6) return run
    for (const entry of data.history) {
      if (entry.mode !== 'choose' && entry.mode !== 'type' && entry.mode !== 'speak') return start(scene)
      run = answer({...run, aids:checkedAids(entry.aids)}, entry.reply, entry.mode)
    }
    return {...run, aids:checkedAids(data.aids)}
  } catch {
    return start(scene)
  }
}

export function coach(run: Run) {
  const used = (id: string) => run.history.some(row => row.reply === id)
  if (used('kanazawa')) return 'Before asking, say 青羽 (あおばね) once and match it to the first two characters on the bus.'
  if (used('board')) return 'Replay the first driver’s reply and point away from yourself when you hear あちら.'
  if (used('evening')) return 'Repeat 午前10時 (10 a.m.) and 午後10時 (10 p.m.) side by side before confirming a time.'
  if (used('push')) return 'Next time, ask 今、よろしいですか and pause to let Mori choose a time.'
  if (run.scene.id === 'bus') return 'Try asking both ways aloud. 青羽行きですか checks the destination. 青羽まで行きますか checks how far the bus goes.'
  return 'Try confirming the time with ですね before agreeing to return. This gives Mori a chance to correct it.'
}
