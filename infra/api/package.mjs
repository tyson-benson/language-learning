import {createHash} from 'node:crypto'
import {readFileSync} from 'node:fs'
import {resolve} from 'node:path'

export function packagePath(directory) {
  const path = resolve(directory,'learner-api.zip')
  const digest = createHash('sha256').update(readFileSync(path)).digest('hex')
  if (readFileSync(path+'.sha256','utf8').trim()!==digest+'  learner-api.zip')
    throw Error('Invalid release checksum')
  return path
}
