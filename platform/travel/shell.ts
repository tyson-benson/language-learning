import {journalTravel, localFile} from './public.ts'
import type {Asset} from './contract.ts'

// Keep automatic startup independent from the learner's versioned downloads.
// Bookmarks need the public session definitions even after removing audio.
// Only save local code, fonts and icons. Never follow media URLs.
export const shellName = 'aobane-shell-v1-' + (journalTravel ? 'account' : 'guest')
export const shellKey = '/.aobane-shell/current'
export function shellAsset(file: Asset, journal = journalTravel) {
  return file.group === 'shared' && file.path === file.url && localFile(file.path, journal) &&
    !/\.(mp3|webp)$/.test(file.path)
}
