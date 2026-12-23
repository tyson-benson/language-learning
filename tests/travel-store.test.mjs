import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import test from 'node:test'
import {cacheName, currentKey, fileKey, pendingKey, retiredLessons, selections} from '../platform/travel/contract.ts'
import {estimate, install, loadManifest, readTravel, remove, validateManifest} from '../platform/travel/store.ts'

const sha = bytes => createHash('sha256').update(bytes).digest('hex')
const origin = 'https://learn.example'
const worker = '/travel-worker-0123456789abcdef.js'
const course = 'courses/ja/aobane/'
const lessons = ['meet-ren','five-vowels','badge-mix-up']
const [ren, vowels, badge] = lessons
const recordings = lessons.map(id=>({id,title:'Lesson '+id,path:'lessons/'+id+'/'}))
function asset(path, data, group = 'shared') {
  return {path, url:path, bytes:Buffer.byteLength(data), sha256:sha(data), group}
}
function release(assets, catalogue = recordings) {
  return {version:2, course:'ja-aobane', worker:worker.slice(1), lessons:catalogue,
    revision:sha(JSON.stringify([catalogue,assets])), assets}
}
const home = asset('index.html', 'home')
const script = asset('catalog.js', 'app')
const style = asset(course+'style.css', 'css')
const font = asset(course+'font.woff', 'font')
const first = asset(course+'lessons/meet-ren/a.mp3', 'あ', ren)
const second = asset(course+'lessons/badge-mix-up/b.mp3', 'bye', badge)
second.url = 'https://lessonstore.blob.core.windows.net/media/'+second.path.replace('.mp3', '.'+second.sha256+'.mp3')
const copy = asset(course+'lessons/badge-mix-up/a.mp3', 'あ', badge)
const vowel = asset(course+'lessons/five-vowels/i.mp3', 'い', vowels)
const shared = [home, script, style, font]
const manifest = release([...shared, first, second, copy, vowel])
const total = 23 // home, app, css, font, あ, bye and い. The second copy of あ is free.

function fixture() {
  const files = new Map(), calls = []
  const data = new Map([['/','home'], ['/catalog.js','app'], ['/'+style.path,'css'],
    ['/'+font.path,'font'], ['/'+first.path,'あ'], [second.url,'bye'], ['/'+vowel.path,'い']])
  let created = false, registration, busy = false
  const cache = {
    keys:async () => [...files.keys()].map(key => new Request(origin+key)),
    put:async (key, response) => files.set(key, response),
    delete:async key => files.delete(typeof key === 'string' ? key : new URL(key.url).pathname)
  }
  globalThis.caches = {
    has:async name => created && name === cacheName,
    open:async name => { assert.equal(name, cacheName); created = true; return cache },
    match:async (key, options) => { assert.equal(options.cacheName, cacheName); return files.get(key)?.clone() },
    delete:async name => { assert.equal(name, cacheName); created = false; files.clear() }
  }
  globalThis.location = {origin}
  const serviceWorker = {
    getRegistration:async scope => { assert.equal(scope, '/'); return registration },
    register:async (path, options) => {
      assert.match(path, /^\/travel-worker-[a-f0-9]{16}\.js$/)
      assert.equal(options.scope, '/')
      const active = Object.assign(new EventTarget(), {scriptURL:origin+path, state:'activated'})
      return registration = {scope:origin+'/', active, unregister:async () => { registration = undefined }}
    }
  }
  const locks = {
    async request(name, options, action) {
      assert.equal(name, cacheName)
      if (busy) return action(null)
      busy = true
      try { return await action({name}) } finally { busy = false }
    }
  }
  const storage = {estimate:async () => ({quota:1100, usage:100})}
  Object.defineProperty(globalThis, 'navigator', {configurable:true, value:{serviceWorker, storage, locks}})
  globalThis.fetch = async (url, options) => {
    assert.equal(options.cache, 'no-store')
    assert.equal(options.redirect, 'error')
    assert.equal(options.credentials, 'omit')
    options.signal?.throwIfAborted()
    calls.push(url)
    if (url === '/travel.json') return Response.json(manifest)
    assert.ok(data.has(url), 'Unexpected download '+url)
    return new Response(data.get(url), {headers:{
      'Content-Type':'application/octet-stream', 'Content-Encoding':'gzip', 'Content-Length':'99'
    }})
  }
  return {cache, files, calls, data, storage, serviceWorker}
}
const save = (packs = lessons, version = manifest, controller = new AbortController(), progress = () => {}) =>
  install(version, packs, controller.signal, progress)

test('check size before opting in, download each distinct file once and store decoded public bytes', async () => {
  const {calls, files, serviceWorker} = fixture()
  assert.deepEqual(await loadManifest(), manifest)
  assert.equal((await readTravel()).available, 1000)
  assert.equal(await estimate(manifest, lessons), total)
  assert.equal(await estimate(manifest, [ren]), total-second.bytes-vowel.bytes)
  assert.equal(await caches.has(cacheName), false)
  assert.equal(await serviceWorker.getRegistration('/'), undefined)
  const progress = []
  await save(lessons, manifest, undefined, (done, size) => progress.push([done, size]))
  assert.deepEqual(progress.at(-1), [total, total])
  assert.deepEqual(calls, ['/travel.json', '/', '/catalog.js', '/'+style.path, '/'+font.path, '/'+first.path, second.url, '/'+vowel.path])
  assert.deepEqual((await readTravel(true)).missing, [])
  assert.equal(await estimate(manifest, lessons), 0)
  assert.ok(files.has(currentKey) && !files.has(pendingKey))
  for (const [file, type] of [[home,'text/html'], [script,'text/javascript'], [style,'text/css'], [font,'font/woff'], [first,'audio/mpeg']]) {
    const {headers} = files.get(fileKey(file))
    assert.equal(headers.get('Content-Length'), String(file.bytes))
    assert.equal(headers.get('Content-Type').split(';')[0], type)
    assert.equal(headers.get('Content-Encoding'), null)
  }
})

test('a saved two-lesson edition stays usable while Five vowels is added', async () => {
  const {calls, files} = fixture()
  const packs = [ren, badge]
  const assets = [...shared, first, second, copy]
  const previous = {version:1,course:'ja-aobane',worker:worker.slice(1),revision:sha(JSON.stringify(assets)),assets}
  await assert.rejects(validateManifest(previous), {name:'DataError'})
  await save(packs)
  files.set(currentKey, Response.json({manifest:previous, packs}))
  const state = await readTravel(true)
  assert.deepEqual(state.current, {manifest:previous, packs})
  assert.deepEqual(state.missing, [])
  assert.equal(await estimate(manifest, [vowels]), vowel.bytes)
  calls.length = 0
  await save([vowels])
  assert.deepEqual(calls, ['/'+vowel.path])
  assert.deepEqual((await readTravel()).current, {manifest, packs:lessons})
  await remove(vowels)
  assert.deepEqual((await readTravel()).current.packs, packs)
  assert.equal(files.has(fileKey(vowel)), false)
  files.set(currentKey, Response.json({manifest:previous, packs:lessons}))
  assert.equal((await readTravel()).current, null)
})

test('the recording catalogue can grow without changing the installer or redownloading saved audio',async()=>{
  const {data,calls}=fixture()
  await save()
  const story={id:'new-stop',title:'A new stop',path:'lessons/new-stop/'}
  const fresh=asset(course+story.path+'welcome.mp3','駅',story.id)
  data.set('/'+fresh.path,'駅')
  const updated=release([...manifest.assets,fresh],[...recordings,story])
  calls.length=0
  await save([story.id],updated)
  assert.deepEqual(calls,['/'+fresh.path])
  assert.deepEqual((await readTravel(true)).current.packs,[...lessons,story.id])
  await remove(story.id)
  assert.deepEqual((await readTravel(true)).current.packs,lessons)
})

test('retired downloads remain selectable until confirmed removal, then the remaining edition updates',async()=>{
  const {calls,files} = fixture()
  await save([ren,badge])
  const next = release([...shared,first,vowel],recordings.slice(0,2))
  const before = await readTravel(true)
  assert.deepEqual([...retiredLessons(next,before.current,before.pending)],[[badge,recordings[2]]])
  await assert.rejects(save([ren],next),{name:'DataError'})
  assert.deepEqual(await readTravel(true),before)
  await remove(badge)
  const kept = await readTravel(true)
  assert.equal(retiredLessons(next,kept.current,kept.pending).size,0)
  assert.deepEqual(kept.current.packs,[ren])
  assert.deepEqual(kept.missing,[])
  assert.equal(files.has(fileKey(second)),false)
  assert.equal(files.has(fileKey(copy)),true,'another saved lesson shares this audio')
  calls.length = 0
  await save([ren],next)
  assert.deepEqual(calls,[])
  assert.deepEqual((await readTravel(true)).current,{manifest:next,packs:[ren]})
})

test('retired paused additions can be removed without discarding the last working lesson',async()=>{
  fixture()
  await save([ren])
  const controller = new AbortController()
  await assert.rejects(save([badge],manifest,controller,()=>controller.abort()),{name:'AbortError'})
  const next = release([...shared,first],recordings.slice(0,1))
  const before = await readTravel()
  assert.deepEqual([...retiredLessons(next,before.current,before.pending)],[[badge,recordings[2]]])
  await remove(badge)
  const after = await readTravel(true)
  assert.equal(after.pending,null)
  assert.deepEqual(after.current,before.current)
  assert.deepEqual(after.missing,[])
  await save([ren],next)
  assert.deepEqual((await readTravel(true)).current,{manifest:next,packs:[ren]})
})

test('a revised catalogue must identify actual lesson folders and uniquely named recordings',async()=>{
  fixture()
  const appended = row=>release(manifest.assets,[...recordings,{...recordings[0],id:'new-stop',...row}])
  for (const change of [{title:''},{id:'all'},{id:'shared'},{id:ren},{id:'bad?id'},{path:'../lessons/'},{path:'lessons/no-audio/'}]) {
    await assert.rejects(validateManifest(appended(change)),{name:'DataError'})
  }
  await assert.rejects(validateManifest({...manifest,lessons:recordings.slice().reverse()}),{name:'DataError'})
  await assert.rejects(save(['unknown']),{name:'DataError'})
})

test('paused downloads never become current, survive a new read and resume from verified files only', async () => {
  const {calls, files} = fixture()
  const controller = new AbortController()
  const fetch = globalThis.fetch
  const waiting = []
  globalThis.fetch = (url, options) => {
    if (url === '/') return fetch(url, options)
    waiting.push(options.signal)
    return new Promise((resolve, reject) =>
      options.signal.addEventListener('abort', () => reject(options.signal.reason), {once:true}))
  }
  await assert.rejects(save(lessons, manifest, controller, done => { if (done === home.bytes) controller.abort() }),
    {name:'AbortError'})
  const {current, pending} = await readTravel()
  assert.equal(current, null)
  assert.deepEqual(pending, {manifest, packs:lessons})
  assert.equal(await estimate(manifest, pending.packs), total-home.bytes)
  assert.deepEqual(calls, ['/'])
  assert.equal(waiting.length, 3)
  assert.ok(waiting.every(signal => signal.aborted))
  globalThis.fetch = fetch
  await save(pending.packs)
  assert.equal(calls.filter(url => url === '/').length, 1)
  assert.equal(files.has(pendingKey), false)
  assert.deepEqual((await readTravel(true)).current, pending)
})

test('integrity failure during an update preserves the prior release and selections until a verified retry', async () => {
  const {calls, files, data} = fixture()
  await save()
  const fetch = globalThis.fetch
  const homeSaved = Promise.withResolvers()
  globalThis.fetch = async (url, options) => {
    if (url === '/catalog.js') await homeSaved.promise
    return fetch(url, options)
  }
  const updated = release([asset(home.path,'new!'), asset(script.path,'app2'), style, font, first, second, copy, vowel])
  data.set('/', 'new!')
  data.set('/catalog.js', 'bad!')
  await assert.rejects(save([ren], updated, undefined, done => { if (done) homeSaved.resolve() }), {name:'DataError'})
  const {current, pending, missing} = await readTravel(true)
  assert.deepEqual(current, {manifest, packs:lessons})
  assert.deepEqual(pending, {manifest:updated, packs:lessons})
  assert.deepEqual(missing, [])
  assert.ok(files.has(fileKey(home)) && !files.has(fileKey(updated.assets[1])))
  assert.equal(await estimate(updated, [ren]), 4)
  calls.length = 0
  data.set('/catalog.js', 'app2')
  await save([ren], updated)
  assert.deepEqual(calls, ['/catalog.js'])
  assert.deepEqual((await readTravel()).current, pending)
  assert.equal(files.has(fileKey(home)), false)
})

test('repair distinguishes missing and damaged bytes, detects missing worker and skips intact files', async () => {
  const {calls, files, serviceWorker} = fixture()
  await save()
  calls.length = 0
  files.delete(fileKey(second))
  const key = fileKey(home)
  files.set(key, new Response('oops', {headers:files.get(key).headers}))
  assert.deepEqual((await readTravel()).missing, [badge])
  const {missing, invalid} = await readTravel(true)
  assert.deepEqual(missing, lessons)
  assert.equal(await estimate(manifest, lessons, invalid), home.bytes + second.bytes)
  await save([badge])
  assert.deepEqual(calls, ['/', second.url])
  assert.deepEqual((await readTravel(true)).missing, [])
  await (await serviceWorker.getRegistration('/')).unregister()
  assert.deepEqual((await readTravel()).missing, lessons)
})

test('quota failures during preflight and commit leave the prior download usable', async () => {
  const {files, storage, cache, calls} = fixture()
  storage.estimate = async () => ({usage:99, quota:100})
  await assert.rejects(save(), {name:'QuotaExceededError'})
  assert.equal(files.size, 0)
  assert.equal(calls.length, 0)
  storage.estimate = async () => { throw Error('No estimate') }
  assert.equal((await readTravel()).available, null)
  await save([ren])
  const put = cache.put
  cache.put = async (key, body) => {
    if (key === currentKey) throw new DOMException('Quota reached', 'QuotaExceededError')
    return put(key, body)
  }
  await assert.rejects(save([badge]), {name:'QuotaExceededError'})
  assert.deepEqual((await readTravel(true)).current.packs, [ren])
  assert.deepEqual((await readTravel()).pending.packs, [ren, badge])
  cache.put = put
  await remove(badge)
  assert.equal((await readTravel()).pending, null)
  assert.equal(files.has(fileKey(second)), false)
  assert.equal(files.has(fileKey(first)), true)
})

test('removal prunes lesson files and leaves the app worker available', async () => {
  const {files, serviceWorker} = fixture()
  await save()
  await remove(ren)
  assert.deepEqual((await readTravel(true)).current.packs, [vowels, badge])
  await remove(vowels)
  assert.deepEqual((await readTravel(true)).current.packs, [badge])
  assert.ok(files.has(fileKey(home)) && files.has(fileKey(first))) // used by the copy
  await remove(badge)
  assert.equal(await caches.has(cacheName), false)
  assert.ok((await serviceWorker.getRegistration('/')).active)
  assert.equal((await readTravel()).stored, false)
  await save([ren])
  const other = await serviceWorker.getRegistration('/')
  other.active.scriptURL = origin+'/other-worker.js'
  await assert.rejects(save(), /Cannot register/)
  await remove()
  assert.equal(await caches.has(cacheName), false)
  assert.equal(await serviceWorker.getRegistration('/'), other)
})

test('reject untrusted or inconsistent manifests and paths even when the index was rehashed', async () => {
  const {calls} = fixture()
  await assert.rejects(validateManifest({...manifest, revision:sha('wrong')}), {name:'DataError'})
  await assert.rejects(save([ren], {...manifest, worker:'other-worker.js'}), {name:'DataError'})
  const badPaths = ['/api/account', 'account-study.html', 'shared/../boot.js', 'courses/ja/aobane/%2e%2e/a.js',
    'travel-worker-0123456789abcdef.js', 'identity-0123456789abcdef.js', 'catalog.js?token=x']
  for (const file of [
    ...badPaths.map(path => asset(path, 'x')),
    {...second, bytes:-1}, {...second, group:'unknown'}, {...second, url:first.path},
    {...second, url:second.url+'?sig=private'}, {...second, url:second.url.replace('https:', 'http:')},
    {...second, url:second.url.replace(second.sha256, home.sha256)},
    {...second, url:second.url.replace('windows.net/', 'windows.net.example/')},
    {...second, url:second.url.replace('badge-mix-up','meet-ren')}, home
  ]) await assert.rejects(save(lessons, release([...shared, first, file, copy, vowel])), {name:'DataError'})
  assert.deepEqual(calls, [])
})

test('a competing tab cannot remove the cache during a write', async () => {
  fixture()
  const writer = save()
  await assert.rejects(remove(), {name:'InvalidStateError'})
  await writer
  assert.deepEqual((await readTravel()).current.packs, lessons)
})

test('the updated manifest controls the registered worker even from a previously saved shell', async () => {
  const {serviceWorker, calls} = fixture()
  await save()
  assert.equal((await serviceWorker.getRegistration('/')).active.scriptURL, origin+worker)
  calls.length = 0
  const updated = {...manifest, worker:'travel-worker-1234567890abcdef.js'}
  await save([ren], updated)
  assert.deepEqual(calls, [])
  assert.equal((await serviceWorker.getRegistration('/')).active.scriptURL, origin+'/'+updated.worker)
  assert.deepEqual((await readTravel()).current, {manifest:updated, packs:lessons})
})

test('eviction during a download cannot publish an incomplete release, and orphaned files stay removable', async () => {
  const {files} = fixture()
  await assert.rejects(save(lessons, manifest, undefined, done => {
    if (done === total) files.delete(fileKey(home))
  }), {name:'DataError'})
  assert.equal((await readTravel()).current, null)
  assert.equal(await estimate(manifest, lessons), home.bytes)
  files.set(pendingKey, new Response('{'))
  const {pending, stored} = await readTravel()
  assert.equal(pending, null)
  assert.equal(stored, true)
  await remove()
  assert.equal((await readTravel()).stored, false)
})

test('selecting a larger set reuses every installed file and preserves earlier recordings', async () => {
  const {calls} = fixture()
  const catalogue = recordings.map((row,i)=>({...row,groups:[i===2?'E02':'E01','B01','A1']}))
  const edition = release(manifest.assets,catalogue)
  const [episode,,module,arc] = selections(catalogue)
  await save(episode.packs,edition)
  assert.deepEqual((await readTravel()).current.packs,[ren,vowels])
  assert.equal(await estimate(edition,module.packs),second.bytes)
  const count = calls.length
  await save(arc.packs,edition)
  assert.deepEqual(calls.slice(count),[second.url])
  assert.deepEqual((await readTravel()).current.packs,lessons)
  assert.equal(await estimate(edition,episode.packs),0)
  assert.deepEqual(selections(recordings),[])
  for (const groups of ['E01',['E01','B01'],['E01','B01',' '],['E01',{},'A1']]) {
    const invalid = release(manifest.assets,recordings.map(row=>({...row,groups})))
    await assert.rejects(validateManifest(invalid),{name:'DataError'})
  }
})
