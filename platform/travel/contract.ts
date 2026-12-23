export type Lesson = string
export interface Recording {
  id: Lesson
  title: string
  path: string
  // Earlier editions predate the episode, module and story arc selectors.
  groups?: [string, string, string]
}

export function selections(lessons: Recording[]) {
  return ['Episode','Module','Story arc'].flatMap((label,index) => {
    const groups = new Map<string, Lesson[]>()
    for (const lesson of lessons) {
      const group = lesson.groups?.[index]
      if (!group) continue
      const list = groups.get(group) ?? []
      list.push(lesson.id)
      groups.set(group, list)
    }
    return Array.from(groups, ([name,packs]) => ({title:label+' · '+name, packs}))
  })
}

export interface Asset {
  path: string
  url: string
  bytes: number
  sha256: string
  group: 'shared' | Lesson
}
export type Manifest = ({version: 1} | {version: 2; lessons: Recording[]}) & {
  revision: string
  worker: string
  course: 'ja-aobane'
  assets: Asset[]
}
// Existing devices store the two- or three-recording edition without titles.
// Keep that format readable until a verified replacement becomes current.
const original = [
  {id:'meet-ren', title:'Meet Ren', path:'lessons/meet-ren/'},
  {id:'five-vowels', title:'Five vowels', path:'lessons/five-vowels/'},
  {id:'badge-mix-up', title:'The badge mix-up', path:'lessons/badge-mix-up/'}
]
export function catalogue(manifest: Manifest): Recording[] {
  return manifest.version === 1 ? original : manifest.lessons
}
export function revisionData(manifest: Manifest): string {
  return JSON.stringify(manifest.version === 1 ? manifest.assets : [manifest.lessons, manifest.assets])
}
export interface Installed {
  manifest: Manifest
  packs: Lesson[]
}

// A new edition cannot replace a recording that has left the catalogue.
// Keep saved and paused copies visible until the learner removes them.
export function retiredLessons(manifest: Manifest, ...editions: (Installed | null)[]) {
  const published = new Set(catalogue(manifest).map(lesson=>lesson.id))
  const retired = new Map<Lesson, Recording>()
  for (const edition of editions) {
    if (!edition) continue
    const selected = new Set(edition.packs)
    for (const lesson of catalogue(edition.manifest)) {
      if (selected.has(lesson.id) && !published.has(lesson.id) && !retired.has(lesson.id))
        retired.set(lesson.id,lesson)
    }
  }
  return retired
}

export const cacheName = 'aobane-travel-v1'
const prefix = '/.aobane-travel/v1/'
export const currentKey = prefix + 'current'
export const pendingKey = prefix + 'pending'
export const fileKey = (asset: Asset) => prefix + 'files/' + asset.sha256
export function filesFor(manifest: Manifest, packs: Lesson[]): Asset[] {
  return packs.length ? manifest.assets.filter(a => a.group === 'shared' || packs.includes(a.group)) : []
}
