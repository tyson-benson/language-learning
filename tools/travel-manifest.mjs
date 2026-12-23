import {existsSync, readFileSync, readdirSync} from 'node:fs'
import {writeFile} from 'node:fs/promises'
import {dirname, join, posix, relative, resolve, sep} from 'node:path'
import {sha256} from '../infra/build-site.cjs'
import {readRelease} from '../infra/verify-media.cjs'
import {revisionData} from '../platform/travel/contract.ts'
import {validateManifest} from '../platform/travel/store.ts'
import {accountFile, localFile} from '../platform/travel/public.ts'
import {shellAsset} from '../platform/travel/shell.ts'
import {readCourse} from './course-reader.cjs'

const course = 'ja-aobane'
const root = 'courses/ja/aobane/'

// Most lesson media is private to its folder. Some slides appear in both
// lessons, and the dictionary plays words cut from a lesson recording.
function checkCourse(files, read, {audioLessons, recordings, GuideData}) {
  function use(file, group = 'shared') {
    const path = posix.join(root, file.split(/[?#]/,1)[0])
    const asset = files.get(path)
    if (!asset) throw Error('Missing travel asset '+path)
    if (asset.group !== group) asset.group = 'shared'
  }
  // CSS uses relative paths directly, even for a split release.
  for (const path of files.keys()) {
    if (!path.endsWith('.css')) continue
    for (const [,file] of read(path).matchAll(/url\(\s*["']?([^"')\s]+)["']?\s*\)/g)) {
      if (file.startsWith('data:') || file.startsWith('#')) continue
      const asset = posix.join(posix.dirname(path), file.split(/[?#]/,1)[0])
      if (files.get(asset)?.url !== asset) throw Error('Missing travel asset '+asset)
    }
  }
  for (const id of Object.keys(recordings)) use('audio/'+id+'.mp3')
  for (const line of GuideData.lines.values()) {
    use(line.audio.file)
    for (const [file] of Object.values(line.pronunciations || {})) use(file)
  }
  for (const lesson of audioLessons.values()) {
    const group = lesson.short ? 'shared' : lesson.id
    if (lesson.cover) use(lesson.cover) // All covers are visible on the dashboard.
    for (const chapter of lesson.chapters) {
      for (const mix of [chapter, ...Object.values(chapter.versions || {})]) use(lesson.path+mix.file, group)
      for (const slide of chapter.slides) use((lesson.artPath ?? lesson.path)+slide.file, group)
    }
  }
}

export async function writeTravelManifest(output = 'dist/site', {journal = false} = {}) {
  const site = resolve(output)
  const out = dirname(site)
  const read = path => readFileSync(join(site, path), 'utf8')
  const content = readCourse(course, read)
  const lessons = [...content.audioLessons.values()].filter(lesson=>!lesson.short)
    .map(({id,title,path,sessionId})=>{
      const map = content.courseMap
      if (!map) return {id,title,path}
      const {episodeId,moduleId} = content.sessions.get(sessionId)
      const {module,track,band,arcId} = map.byId.get(moduleId)
      const arc = map.paths[track][band].arcs.find(row=>row.id===arcId)
      return {id,title,path,groups:[
        episodeId+' · '+map.episodes.get(episodeId).title,
        moduleId+' · '+module.title,
        arcId+' · '+arc.title
      ]}
    })
  // A later exercise can reuse a complete earlier recording. The dependency
  // pass below promotes those files to shared while preserving both links.
  const folders = new Map(lessons.map(lesson=>[root+lesson.path,lesson.id]))
  const files = new Map()
  function add(path, url, data) {
    if (!localFile(path,journal)) throw Error('Unexpected travel asset '+path)
    if (!data.length || files.has(path)) throw Error('Empty or duplicate travel asset '+path)
    const group = /\.(mp3|webp)$/.test(path) ? folders.get(posix.dirname(path)+'/') ?? 'shared' : 'shared'
    const asset = {path, url, bytes:data.length, sha256:sha256(data), group}
    // The cast index works as text offline. Verify portrait bytes for a split
    // release, but don't make the whole gallery part of every lesson download.
    if (!(path.startsWith(root+'cast/') && path.endsWith('.webp'))) files.set(path, asset)
    return asset
  }
  for (const entry of readdirSync(site, {recursive:true, withFileTypes:true})) {
    if (!entry.isFile()) continue
    const file = join(entry.parentPath, entry.name)
    const path = relative(site, file).split(sep).join('/')
    if (path === 'shell.json' || path === 'travel.json' || path === 'staticwebapp.config.json' || path.endsWith('.txt') ||
        /^travel-worker-[a-f0-9]{16}\.js$/.test(path)) continue
    // OAuth response documents must always come directly from the host.
    if (journal && /^profile-redirect(?:\.html|-[a-f0-9]{16}\.js)$/.test(path)) continue
    add(path, path, readFileSync(file))
  }
  const html = read('index.html')
  if (journal) {
    const account = read('account-study.html')
    const identity = html.match(/\bdata-identity="(identity-[a-f0-9]{16}\.js)"/)?.[1]
    const boot = account.match(/\bsrc="(account-boot-[a-f0-9]{16}\.js)"/)?.[1]
    if (!html.includes('data-account-page="account-study.html"') || !account.includes('data-account-study') ||
        /\bdata-(?:identity|account-page)=/.test(account) || !identity || !boot ||
        [...files.keys()].filter(accountFile).length !== 3 ||
        ![identity,boot].every(name => files.get(name)?.sha256.startsWith(name.slice(-19,-3))))
      throw Error('Unexpected journal travel shell')
  } else if (/\bdata-(?:identity|account-page)=/.test(html)) throw Error('Travel requires a guest build')
  // An update may start from a saved page that references a retired worker.
  // Use the worker belonging to this release, already pinned by the index hash.
  const worker = html.match(/\bdata-worker="(travel-worker-[a-f0-9]{16}\.js)"/)?.[1]
  if (!worker || !existsSync(join(site, worker))) throw Error('Missing travel worker')
  if (existsSync(join(out, 'media-manifest.json')) || html.includes('name="learning-media"')) {
    // readRelease checks the generated browser index. No live origin is needed until publication.
    const {base, files:media} = readRelease('https://localhost', out)
    for (const item of media) {
      const asset = add(item.path, base+'/'+item.blob, readFileSync(join(out, 'media', item.blob)))
      if (asset.bytes !== item.bytes || asset.sha256 !== item.sha256)
        throw Error('Travel media mismatch '+item.path)
    }
  }
  checkCourse(files, read, content)
  const assets = [...files.keys()].sort().map(path => files.get(path))
  const manifest = {version:2, course, worker, lessons, assets}
  manifest.revision = sha256(revisionData(manifest))
  await validateManifest(manifest,journal)
  await writeFile(join(site, 'travel.json'), JSON.stringify(manifest)+'\n')
  // Derive the first-visit shell from the final verified publication. This
  // also rebuilds it when the account travel rehearsal swaps the identity entry.
  const shell = assets.filter(asset => shellAsset(asset, journal))
  await writeFile(join(site,'shell.json'), JSON.stringify({worker, assets:shell})+'\n')
  return manifest
}
