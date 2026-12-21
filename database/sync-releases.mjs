// Only reviewed files in this directory can become API catalogue inputs.
// Each release appends one SHA-256 pin for its exact JSON bytes, including LF.
import {createHash} from 'node:crypto'
import {lstat, mkdir, readFile, readdir, writeFile} from 'node:fs/promises'
import {join} from 'node:path'
import {fileURLToPath} from 'node:url'
import {brotliCompressSync, brotliDecompressSync} from 'node:zlib'

const releases = fileURLToPath(new URL('./sync-releases/', import.meta.url))
const limit = 4 * 1024 * 1024
const pin = /^([a-f0-9]{64})  (ja-aobane-([a-f0-9]{16})\.json)$/

function approved(text) {
  const entries = new Map()
  for (const line of text.replace(/\r?\n$/, '').split(/\r?\n/)) {
    const match = pin.exec(line)
    if (!match || entries.has(match[2])) throw Error('Invalid or repeated catalogue pin')
    const [,digest,name,revision] = match
    entries.set(name, {name,digest,revision})
  }
  return entries
}

function verify(bytes, entry) {
  if (bytes.length>limit || createHash('sha256').update(bytes).digest('hex')!==entry.digest)
    throw Error('Unapproved catalogue bytes for '+entry.name)
  const data = JSON.parse(bytes)
  if (data.language!=='ja' || data.courseId!=='ja-aobane' || data.revision!==entry.revision ||
      !Array.isArray(data.sessions) || !data.sessions.length ||
      !bytes.equals(Buffer.from(JSON.stringify(data)+'\n')))
    throw Error('Invalid catalogue identity or encoding for '+entry.name)
}

async function readApproved(current, directory) {
  const files = await readdir(directory, {withFileTypes:true})
  if (files.some(file=>!file.isFile())) throw Error('Expected regular release files')
  const pins = approved(await readFile(join(directory,'approved.txt'),'utf8'))
  const latest = [...pins.values()].at(-1)
  if (current.revision!==latest.revision) throw Error('Current revision must match the last approved catalogue')
  const bytes = Buffer.from(JSON.stringify(current)+'\n')
  verify(bytes,latest)
  const archives = new Map()
  for (const {name} of files) {
    if (name==='approved.txt') continue
    const entry = name.endsWith('.br') && pins.get(name.slice(0,-3))
    if (!entry) throw Error('Unexpected catalogue archive')
    const archive = await readFile(join(directory,name))
    const {buffer,engine} = brotliDecompressSync(archive,{maxOutputLength:limit,info:true})
    if (engine.bytesWritten!==archive.length) throw Error('Trailing data in catalogue archive')
    verify(buffer,entry)
    archives.set(entry.name,buffer)
  }
  // A new release may never silently drop the IDs used by an offline device.
  const retained = archives.has(latest.name)
  archives.set(latest.name,bytes)
  if (archives.size!==pins.size) throw Error('Missing approved catalogue archive')
  return {latest,bytes,archives,retained}
}

// Run on the old approved checkout before changing the studio revision.
// Never overwrite a prior archive or regenerate its approval automatically.
export async function archiveCatalogue(current, directory=releases) {
  const {latest,bytes,retained} = await readApproved(current,directory)
  if (!retained) await writeFile(join(directory,latest.name+'.br'),brotliCompressSync(bytes),{flag:'wx'})
}

export async function packageCatalogues(current, output, directory=releases) {
  const {archives} = await readApproved(current,directory)
  await mkdir(output,{recursive:true})
  if (!(await lstat(output)).isDirectory() || (await readdir(output)).length)
    throw Error('Choose a new or empty catalogue output directory')
  for (const [name,bytes] of archives)
    await writeFile(join(output,name),bytes,{flag:'wx'})
}
