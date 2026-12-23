import {journalTravel, localFile} from './public.ts'
import type {Asset} from './contract.ts'

// Keep automatic startup independent from the learner's versioned downloads.
// Only same-origin app code, fonts and icons qualify. Never follow media URLs.
export const shellName = 'aobane-shell-v1-' + (journalTravel ? 'account' : 'guest')
export const shellKey = '/.aobane-shell/current'
export function shellAsset(file: Asset, journal = journalTravel) {
  return file.group === 'shared' && file.path === file.url && localFile(file.path, journal) &&
    !file.path.includes('/packages/') && !/\.(mp3|webp)$/.test(file.path)
}
