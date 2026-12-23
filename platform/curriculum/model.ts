import type {SessionEntry} from '../aobane/adapter.ts'
import type {TrackPicker} from '../shared/track-switcher.ts'

type Times = Readonly<Record<string, {complete: boolean; time: string}>>
type Episode = {
  id: string
  sourceSlot: number
  sessions: readonly string[]
  title: string
  task: string
  example: string
  gloss: string
  targetMinutes: number
}
type Module = {
  id: string
  title: string
  story: string
  reading: string
  listening: string
  speaking: string
  language: string
  script: string
  episodes: readonly Episode[]
  targetMinutes: number
  checkpoint: string
  checkpointId: string
}
type Item = {module: Module; number: number; theme: string; chapter?: number}
type Path = {
  items: readonly Item[]
  arcs: readonly {title: string; focus: string; entries: readonly Item[]}[]
  hours: number
  episodes: number
  moduleHours: number
  pace: readonly (readonly [string, number])[]
}

// The controller owns navigation, audio and the review deck. Path objects come
// from the course reader, so switching levels never downloads lesson packages.
export interface CurriculumApi {
  readonly outline?: {moduleId: string; episodeId?: string}
  readonly tracks: TrackPicker
  readonly level: number
  readonly levels: readonly string[]
  readonly track: {id: string; long: string; bands: readonly string[]; goals: readonly string[]}
  readonly trackTime: string
  readonly paths: readonly Path[]
  readonly times: {levels: Times; modules: Times; episodes: Times}
  readonly sample: number
  readonly sessions: ReadonlyMap<string, SessionEntry>
  readonly arrivalEpisode: string
  readonly audio: readonly {id: string; practice: string; title: string}[]
  readonly topics: Readonly<Record<string, readonly string[]>>
  readonly sheets: ReadonlyMap<string, {title: string}>
  readonly ways: ReadonlyMap<string, {options: readonly {style: string}[]}>
  readonly labels: Readonly<Record<string, string>>
  saved(id: string): boolean
  selectLevel(index: number): void
  stopAudio(): void
  openChapter(index: number): void
  start(index: number): void
  arrivalMenu(): void
  practice(id: string): void
  listen(id: string): void
  playExample(ref: string, slot: number): void
  addExample(ref: string, slot: number): void
  openShelf(id: string, button: HTMLButtonElement): void
}

function timeGuide(item: Module | Episode, times: Times) {
  const estimate = times[item.id]
  if (estimate?.complete) return 'About ' + estimate.time
  return item.targetMinutes / 60 + ' h planned' + (estimate ? ' · About ' + estimate.time + ' available' : '')
}

export function curriculum(api: CurriculumApi) {
  const {track, level, levels, paths, times} = api
  const path = paths[level]!
  const modules = paths.reduce((n, p) => n + p.items.length, 0)
  const episodes = paths.reduce((n, p) => n + p.episodes, 0)
  const timed = times.levels[track.id + '-' + levels[level]]
  const duration = timed?.complete ? 'About ' + timed.time : path.hours.toLocaleString('en') + ' hours'
  const available = timed && !timed.complete ? ' About ' + timed.time + ' of study is available at this level.' : ''
  return {
    path,
    overview: api.trackTime + ' · ' + modules + ' modules · ' + episodes + ' episodes',
    available,
    duration: duration + ' · ' + path.items.length + ' modules · ' + path.episodes + ' episodes' + (timed?.complete ? '' : ' planned'),
    themes: [...new Set(path.items.map(item => item.theme))].sort(),
    arcs: path.arcs.map((arc, index) => ({
      title: arc.title, focus: arc.focus, number: index + 1, key: 'arc-' + index,
      entries: arc.entries.map(item => ({
        ...item, badge: String(item.number).padStart(2, '0'), time: timeGuide(item.module, times.modules)
      }))
    }))
  }
}

export function filterArcs(plan: ReturnType<typeof curriculum>, choice: string) {
  const arcs = plan.arcs.map(arc => ({
    ...arc,
    entries: arc.entries.filter(item => !choice || choice === arc.key || choice === item.theme)
  })).filter(arc => arc.entries.length)
  return {arcs, count: arcs.reduce((n, arc) => n + arc.entries.length, 0)}
}

// Resolve these relationships only for expanded modules. Inserting an episode
// can alter its display number, but must never redirect a saved card or a clip.
export function moduleDetails(api: CurriculumApi, module: Module) {
  const topics = (api.topics[module.id] ?? []).map(id => ({id, title: api.sheets.get(id)!.title}))
  const episodes = module.episodes.map((e, i) => {
    const entries = Array.from(e.sessions, id => {
      const item = api.sessions.get(id)
      if (!item || item.episodeId !== e.id) throw Error('Invalid session ' + id + ' in ' + e.id)
      return item
    })
    // Keep the introductory station menu while that episode is all arrivals.
    // Mixed episodes need individual links in the author's chosen order.
    const stationCount = e.id === api.arrivalEpisode && entries.every(item => item.kind === 'arrival')
      ? entries.length : 0
    const activities = stationCount ? [] : entries
    const audio = entries.flatMap(item => api.audio.filter(lesson => lesson.practice === item.key))
    const key = module.id + '-' + e.sourceSlot
    const style = api.ways.get(key)!.options[0]!.style
    const slot = e.sourceSlot - 1
    return {
      ...e, stationCount, activities, audio, slot, style, label: api.labels[style], ways: 'ways:' + key,
      card: 'ex-' + module.id + '-' + slot,
      heading: (e.id === module.checkpointId ? 'Independent task' : 'Episode ' + (i + 1)) +
        ' · ' + timeGuide(e, api.times.episodes)
    }
  })
  return {topics, episodes}
}
