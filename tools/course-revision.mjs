import {createHash} from 'node:crypto'
import {readFile} from 'node:fs/promises'

// The guest writer records the shell's course revision, shared across sessions.
export async function courseRevision() {
  const sources = [
    '../web/courses/ja/aobane/session-index.js',
    '../web/courses/ja/aobane/course-map.js',
    '../courses/ja/aobane/shared/word-recordings.json'
  ]
  const files = await Promise.all(sources.map(path => readFile(new URL(path, import.meta.url))))
  return createHash('sha256').update(Buffer.concat(files)).digest('hex').slice(0,16)
}
