export type Lesson = 'meet-ren' | 'five-vowels' | 'badge-mix-up'
export const lessons: Lesson[] = ['meet-ren', 'five-vowels', 'badge-mix-up']
export interface Asset {
  path: string
  url: string
  bytes: number
  sha256: string
  group: 'shared' | Lesson
}
export interface Manifest {
  version: 1
  revision: string
  worker: string
  course: 'ja-aobane'
  assets: Asset[]
}
export interface Installed {
  manifest: Manifest
  packs: Lesson[]
}

export const cacheName = 'aobane-travel-v1'
const prefix = '/.aobane-travel/v1/'
export const currentKey = prefix + 'current'
export const pendingKey = prefix + 'pending'
export const fileKey = (asset: Asset) => prefix + 'files/' + asset.sha256
export function filesFor(manifest: Manifest, packs: Lesson[]): Asset[] {
  return packs.length ? manifest.assets.filter(a => a.group === 'shared' || packs.includes(a.group)) : []
}
