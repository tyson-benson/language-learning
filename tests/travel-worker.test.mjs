import assert from 'node:assert/strict'
import test from 'node:test'
import {createHash} from 'node:crypto'
import {runInNewContext} from 'node:vm'
import {fileURLToPath} from 'node:url'
import {build} from 'esbuild'
import {cacheName, currentKey, pendingKey, fileKey} from '../platform/travel/contract.ts'

const compile = async journal => (await build({
  define:{JOURNAL_TRAVEL:String(journal)},
  entryPoints:[fileURLToPath(new URL('../platform/travel/worker.ts', import.meta.url))],
  bundle:true, format:'iife', write:false
})).outputFiles[0].text
const script = await compile(false)
const accountScript = await compile(true)
const origin = 'https://learn.example'
const absolute = path => new URL(path, origin).href
const course = 'courses/ja/aobane/'
const asset = (path, digit, group = 'shared') => ({path, url:path, sha256:digit.repeat(64), bytes:10, group})
const home = asset('index.html', '1')
const boot = asset('shared/boot.js', '2')
const recording = asset(course+'lessons/meet-ren/01-welcome.mp3', '3', 'meet-ren')
const split = asset(course+'lessons/badge-mix-up/02-station.mp3', '4', 'badge-mix-up')
split.url = 'https://aobane.blob.core.windows.net/media/'+split.path.replace('.mp3', '.'+split.sha256+'.mp3')
const assets = [home, boot, recording, split]
const revision = createHash('sha256').update(JSON.stringify(assets)).digest('hex')
const manifest = {version:1, course:'ja-aobane', worker:'travel-worker-0123456789abcdef.js', revision, assets}

function worker(code = script, edition = manifest) {
  const listeners = {}, files = new Map(), requests = [], reads = [], lifecycle = []
  const commit = (...packs) => files.set(currentKey, Response.json({manifest:edition, packs}))
  commit('meet-ren')
  files.set(pendingKey, Response.json({manifest, packs:['badge-mix-up']}))
  for (const item of edition.assets) files.set(fileKey(item), new Response('0123456789', {
    headers:{'Content-Type':item.path.endsWith('.mp3') ? 'audio/mpeg' : 'text/plain', 'Content-Length':'10'}
  }))
  const client = {url:origin+'/'}
  const context = {
    location:{origin}, URL, Headers, Response, crypto, TextEncoder, DOMException,
    addEventListener:(type, handler) => { listeners[type] = handler },
    skipWaiting:async () => { lifecycle.push('install') },
    clients:{get:async () => client, claim:async () => { lifecycle.push('activate') }},
    fetch:async request => {
      requests.push(request)
      if (context.online) return context.online.clone()
      throw Error('offline')
    },
    caches:{
      async match(key, options) {
        reads.push(key)
        if (options.cacheName === cacheName) return files.get(key)?.clone()
      },
      async open(name) {
        assert.equal(name, cacheName)
        return {keys:async () => [...files.keys()].map(key => ({url:absolute(key)}))}
      }
    }
  }
  runInNewContext(code, context)
  function visit(path, {page = false, destination, ...init} = {}) {
    const request = new Request(absolute(path), init)
    if (page) Object.defineProperty(request, 'mode', {value:'navigate'})
    if (destination) Object.defineProperty(request, 'destination', {value:destination})
    let result
    listeners.fetch({request, clientId:page ? '' : 'tab', respondWith:value => { result = value }})
    return result
  }
  return {listeners, lifecycle, visit, client, context, requests, files, reads, commit}
}

test('worker activates immediately and ignores non-guest routes, credentials and fresh downloads', async () => {
  const {listeners, lifecycle, visit, reads, requests} = worker()
  for (const type of ['install','activate']) {
    let work
    listeners[type]({waitUntil:value => { work = value }})
    assert.ok(work)
    await work
  }
  assert.deepEqual(lifecycle, ['install','activate'])
  for (const path of ['/api/v1/profile', '/.auth/me', '/account-study.html', '/profile-redirect.html',
    '/?code=secret', '/?course=zh-market', '/?lesson=meet-ren&token=private', 'https://elsewhere.example/']) {
    assert.equal(visit(path, {page:true}), undefined)
  }
  for (const path of ['/api/v1/sync/history', '/.auth/login', '/identity-0000000000000000.js',
    '/account-boot-0000000000000000.js', '/travel.json', '/index.html', pendingKey, currentKey,
    boot.path+'?v=1&sig=secret', split.url+'?sig=secret', split.url.replace('https:', 'http:'),
    split.url.replace('windows.net', 'windows.net.example'), 'https://elsewhere.example/'+boot.path]) {
    assert.equal(visit(path), undefined)
  }
  for (const init of [{method:'POST'}, {method:'HEAD'}, {cache:'no-store'}, {headers:{Authorization:'Bearer x'}}]) {
    assert.equal(visit(boot.path, init), undefined)
  }
  assert.deepEqual(reads, [])
  assert.deepEqual(requests, [])
})

test('normal visits preserve network responses and never cache them, even on HTTP errors', async () => {
  const {context, visit, reads, requests} = worker()
  for (const status of [200, 404, 503]) {
    context.online = new Response('network', {status})
    const response = await visit(boot.path+'?v=28')
    assert.equal(response.status, status)
    assert.equal(await response.text(), 'network')
  }
  assert.equal(requests[0].url, absolute(boot.path+'?v=28'))
  assert.deepEqual(reads, [])
  context.online = undefined
  assert.equal(await (await visit(boot.path+'?v=28')).text(), '0123456789')
  await assert.rejects(visit(recording.path, {signal:AbortSignal.abort()}), /offline/)
})

test('saved links prefer the installed page and its assets, without affecting an ordinary tab', async () => {
  const {context, visit, requests, client} = worker()
  context.online = new Response('network')
  client.url = absolute('/?travel=1&lesson=meet-ren')
  assert.equal(await (await visit(client.url, {page:true})).text(), '0123456789')
  assert.equal(await (await visit(boot.path+'?v=26')).text(), '0123456789')
  client.url = absolute('/?travel=1&lesson=B01-E01-S001#core')
  assert.equal(await (await visit(recording.path)).text(), '0123456789')
  assert.deepEqual(requests, [])
  assert.equal(await (await visit(split.url)).text(), 'network')
  client.url = absolute('/')
  assert.equal(await (await visit(boot.path)).text(), 'network')
  client.url = absolute('/account-study.html')
  context.online = undefined
  await assert.rejects(visit(boot.path), /offline/)
})

test('cold offline bookmarks require the committed shell, even if staging still has content', async () => {
  const {visit, files, reads, context} = worker()
  const page = path => visit(path, {page:true})
  for (const path of ['/', '/index.html?course=ja-aobane&lesson=B01-E01-S009&reference=ways%3AFB02-2&view=classic']) {
    assert.equal(await (await page(path)).text(), '0123456789')
  }
  files.delete(fileKey(boot))
  const missing = await page('/')
  assert.equal(missing.status, 503)
  assert.match(await missing.text(), /Reconnect.*Downloads/)
  context.online = new Response('fresh')
  assert.match(await (await page('/?travel=1')).text(), /href="\/"/)
  assert.equal(await (await page('/')).text(), 'fresh')
  context.online = undefined
  files.set(currentKey, Response.json({manifest:{...manifest, revision:'broken'}, packs:['meet-ren']}))
  assert.equal((await visit(recording.path)).status, 503)
  files.delete(currentKey)
  assert.equal((await visit(recording.path)).status, 503)
  files.set(currentKey, new Response('{'))
  assert.equal((await page('/?travel=1')).status, 503)
  assert.ok(!reads.includes(pendingKey))
})

test('only selected packs and exact Blob URLs resolve, even while old or pending bytes exist', async () => {
  const {visit, commit, files} = worker()
  assert.equal((await visit(split.url)).status, 503)
  commit('badge-mix-up')
  assert.equal((await visit(split.url+'?v=aa')).status, 200)
  assert.equal((await visit(split.path)).status, 503)
  assert.equal((await visit(split.url.replace('aobane.blob', 'other.blob'))).status, 503)
  assert.equal((await visit(recording.path)).status, 503)
  files.set(fileKey(split), new Response('short', {headers:{'Content-Length':'5'}}))
  assert.equal((await visit(split.url)).status, 503)
  commit()
  assert.equal((await visit(boot.path)).status, 503)
})

test('native players can probe and seek in saved local and split recordings', async () => {
  const {visit, commit} = worker()
  commit('meet-ren','badge-mix-up')
  assert.equal((await visit(recording.path+'?v=0123456789ab')).status, 503)
  const probe = {cache:'no-store', headers:{Range:'bytes=0-1'}}
  assert.equal(visit(recording.path, probe), undefined)
  assert.equal((await visit(recording.path, {...probe, destination:'audio'})).status, 206)
  for (const path of [recording.path+'?v='+recording.sha256.slice(0,12), split.url]) {
    const full = await visit(path)
    assert.equal(full.status, 200)
    assert.equal(full.headers.get('Accept-Ranges'), 'bytes')
    assert.equal(await full.text(), '0123456789')
    for (const [range, start, end] of [['0-1',0,1], ['5-',5,9], ['-4',6,9], ['7-120',7,9], ['-24',0,9]]) {
      const response = await visit(path, {headers:{Range:'bytes='+range}})
      assert.equal(response.status, 206)
      assert.equal(response.headers.get('Content-Type'), 'audio/mpeg')
      assert.equal(response.headers.get('Content-Length'), String(end-start+1))
      assert.equal(response.headers.get('Content-Range'), 'bytes '+start+'-'+end+'/10')
      assert.equal(await response.text(), '0123456789'.slice(start,end+1))
    }
    for (const range of ['10-', '4-2', '-0', '-', '9-10,0-1', 'abc']) {
      const response = await visit(path, {headers:{Range:'bytes='+range}})
      assert.equal(response.status, 416)
      assert.equal(response.headers.get('Content-Range'), 'bytes */10')
      assert.equal(await response.text(), '')
    }
  }
})

test('journal worker serves the pinned account frame in its iframe and ignores API, callbacks and signed requests', async () => {
  const account = asset('account-study.html','5')
  const entry = asset('identity-'+'6'.repeat(16)+'.js','6')
  const startup = asset('account-boot-'+'7'.repeat(16)+'.js','7')
  const files = [...assets,account,entry,startup]
  const edition = {...manifest,assets:files,revision:createHash('sha256').update(JSON.stringify(files)).digest('hex')}
  const {visit, client, reads, requests} = worker(accountScript,edition)
  const frame = {page:true,destination:'iframe'}
  assert.equal(visit(account.path,{page:true,destination:'document'}),undefined)
  assert.equal(visit(account.path),undefined)
  assert.equal(visit(account.path+'?code=secret',frame),undefined)
  for (const path of ['/api/v1/profile','/api/v1/journal','/profile-redirect.html',
    '/profile-redirect-0123456789abcdef.js','/?code=secret','/.auth/me']) {
    assert.equal(visit(path),undefined)
    assert.equal(visit(path,frame),undefined)
  }
  assert.equal(visit(entry.path,{headers:{Authorization:'Bearer x'}}),undefined)
  assert.deepEqual([reads,requests],[[],[]])
  assert.equal((await visit('/',{page:true})).status,200)
  assert.equal((await visit(entry.path)).status,200)
  for (const path of [account.path,account.path+'?travel=1']) {
    assert.equal((await visit(path,frame)).status,200)
    client.url = absolute(path)
    assert.equal((await visit(startup.path)).status,200)
    assert.equal((await visit(recording.path,{headers:{Range:'bytes=0-2'}})).status,206)
    assert.equal((await visit(split.url)).status,503)
  }
  client.url = absolute('/account-study.html?lesson=meet-ren#core')
  assert.equal(visit(client.url,frame),undefined)
  assert.equal((await visit(recording.path+'?v=1')).status,200)
  client.url = absolute('/profile-redirect.html')
  await assert.rejects(visit(entry.path),/offline/)
})

test('the app shell covers an ordinary offline launch without inventing a downloaded library', async () => {
  const {visit, files, context, client} = worker()
  files.delete(currentKey)
  const app = new Map([[fileKey(home),new Response('0123456789',{headers:{'Content-Length':'10'}})],
    [fileKey(boot),new Response('abcdefghij',{headers:{'Content-Length':'10'}})],
    ['/.aobane-shell/current',Response.json([home,boot])]])
  const match = context.caches.match
  context.caches.match = async (key,options)=>options.cacheName==='aobane-shell-v1-guest'
    ? app.get(key)?.clone() : match(key,options)
  context.caches.open = async name=>{
    assert.equal(name,'aobane-shell-v1-guest')
    return {keys:async()=>[...app.keys()].map(key=>({url:absolute(key)}))}
  }
  assert.equal((await visit('/',{page:true})).status,200)
  assert.equal(await (await visit(boot.path+'?v=28')).text(),'abcdefghij')
  assert.equal((await visit('/?travel=1',{page:true})).status,503)
  assert.equal((await visit(recording.path)).status,503)
  assert.equal(visit('/shell.json'),undefined)
  client.url = absolute('/?travel=1')
  assert.equal((await visit(boot.path)).status,503)
  app.delete(fileKey(boot))
  assert.equal((await visit('/',{page:true})).status,503)
})
