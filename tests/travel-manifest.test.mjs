import {test} from 'node:test'
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {dirname, join} from 'node:path'
import {buildSite} from '../infra/build-site.cjs'
import {validateManifest} from '../platform/travel/store.ts'
import {filesFor, selections} from '../platform/travel/contract.ts'
import {writeTravelManifest} from '../tools/travel-manifest.mjs'

const sha = bytes => createHash('sha256').update(bytes).digest('hex')
const base = 'https://lessonstore.blob.core.windows.net/media'
const root = 'courses/ja/aobane/'
const ren = root+'lessons/meet-ren/'
const vowels = root+'lessons/five-vowels/'
const badge = root+'lessons/badge-mix-up/'

function fixture(t, mediaBase, {cast=false} = {}) {
  const dir = mkdtempSync(join(tmpdir(), 'travel-'))
  t.after(() => rmSync(dir, {recursive:true, force:true}))
  const source = join(dir, 'web'), out = join(dir, 'dist'), site = join(out, 'site')
  function put(file, bytes = file) {
    mkdirSync(dirname(join(source,file)), {recursive:true})
    writeFileSync(join(source,file),bytes)
  }
  put('index.html','<script src="catalog.js?v=7"></script><script src="studio-0123456789abcdef.js" data-worker="travel-worker-0123456789abcdef.js"></script>')
  put('catalog.js',`const catalog = [{id:'ja-aobane', root:'${root}', content:['reader.js']}]`)
  put(root+'reader.js',`
    const lessons = [
      {id:'meet-ren', title:'Meet Ren', path:'lessons/meet-ren/', cover:'lessons/meet-ren/meet.webp',
        chapters:[{file:'welcome.mp3', versions:{clear:{file:'clear.mp3'},practice:{file:'practice.mp3'}},
                   slides:[{file:'ren.webp'},{file:'desk.webp'}]}]},
      {id:'badge-mix-up', title:'The badge mix-up', path:'lessons/badge-mix-up/', cover:'lessons/badge-mix-up/clue.webp',
        chapters:[{file:'badge.mp3', slides:[{file:'../meet-ren/ren.webp'},{file:'interview.webp'}]}]},
      {id:'five-vowels', title:'Five vowels', path:'lessons/five-vowels/', cover:'lessons/five-vowels/ticket.webp',
        chapters:[{file:'vowels.mp3', versions:{clear:{file:'vowels-clear.mp3'}},
                   slides:[{file:'ticket.webp'},{file:'../meet-ren/ren.webp'}]}]},
      {id:'club-chat', short:true, path:'audio/', artPath:'', chapters:[{file:'chat.mp3', slides:[{file:'cafe.webp'}]}]}
    ]
    const sessions = new Map()
    for (const [i,lesson] of lessons.entries()) {
      lesson.sessionId = 's'+i
      sessions.set(lesson.sessionId,{episodeId:i===2?'B01-E02':'B01-E01',moduleId:'B01'})
    }
    const CourseReader = {
      sessions,
      courseMap:{
        episodes:new Map([['B01-E01',{title:'The station'}],['B01-E02',{title:'The sign'}]]),
        byId:new Map([['B01',{track:0,band:0,arcId:'A1',module:{title:'A bus'}}]]),
        paths:[[{arcs:[{id:'A1',title:'Arrival'}]}]]
      },
      recordings:{intro:{}}, audioLessons:new Map(lessons.map(lesson=>[lesson.id,lesson])),
      GuideData:{lines:new Map([['word',{audio:{file:'lessons/meet-ren/practice.mp3?v=2'},
        pronunciations:{0:['audio/pronunciation.mp3',0,1]}}]])}
    }
  `)
  for (const file of [
    'studio-0123456789abcdef.js', 'dictionary-0123456789abcdef.js', 'travel-worker-0123456789abcdef.js', 'staticwebapp.config.json',
    root+'License.txt', root+'font.woff', root+'packages/B01-E01-S009.js', root+'cafe.webp',
    root+'audio/intro.mp3', root+'audio/pronunciation.mp3', root+'audio/chat.mp3',
    ren+'welcome.mp3', ren+'clear.mp3', ren+'practice.mp3', ren+'meet.webp', ren+'ren.webp', ren+'desk.webp',
    vowels+'vowels.mp3', vowels+'vowels-clear.mp3', vowels+'ticket.webp',
    badge+'badge.mp3', badge+'clue.webp', badge+'interview.webp'
  ]) put(file)
  put(root+'style.css','@font-face{src:url(font.woff)}')
  if (cast) put(root+'cast/hosts.webp')
  const {files} = buildSite({source,out,mediaBase})
  return {site,out,files}
}

test('the cast gallery stays out of shared downloads in bundled and split builds',async t=>{
  const sheet = root+'cast/hosts.webp'
  for (const host of [undefined,base]) {
    const {site,out,files} = fixture(t,host,{cast:true})
    const manifest = await writeTravelManifest(site)
    assert.ok(!manifest.assets.some(asset=>asset.path===sheet))
    if (host) {
      const blob = files.find(file=>file.path===sheet).blob
      writeFileSync(join(out,'media',blob),'wrong portrait')
      await assert.rejects(writeTravelManifest(site),/Travel media mismatch/)
    } else {
      assert.equal(readFileSync(join(site,sheet),'utf8'),sheet)
    }
  }
})

test('travel revision pins final bytes, shared dependencies and each lesson’s private tracks and slides', async t => {
  const {site} = fixture(t)
  await writeTravelManifest(site)
  const manifest = JSON.parse(readFileSync(join(site,'travel.json'),'utf8'))
  const {course,version,revision,assets} = manifest
  assert.equal(course,'ja-aobane')
  assert.equal(manifest.worker,'travel-worker-0123456789abcdef.js')
  assert.equal(version,2)
  assert.deepEqual(manifest.lessons.map(({id,title})=>[id,title]),[
    ['meet-ren','Meet Ren'],['badge-mix-up','The badge mix-up'],['five-vowels','Five vowels']
  ])
  assert.deepEqual(selections(manifest.lessons),[
    {title:'Episode · B01-E01 · The station',packs:['meet-ren','badge-mix-up']},
    {title:'Episode · B01-E02 · The sign',packs:['five-vowels']},
    {title:'Module · B01 · A bus',packs:['meet-ren','badge-mix-up','five-vowels']},
    {title:'Story arc · A1 · Arrival',packs:['meet-ren','badge-mix-up','five-vowels']}
  ])
  assert.ok(filesFor(manifest,['meet-ren']).some(file=>file.path==='dictionary-0123456789abcdef.js'))
  assert.equal(revision,sha(JSON.stringify([manifest.lessons,assets])))
  await validateManifest(manifest)
  const paths = assets.map(a=>a.path)
  assert.deepEqual(paths,[...new Set(paths)].sort())
  assert.ok(!paths.some(p=>/\.txt$|\.json$|^travel-worker-/.test(p)))
  for (const asset of assets) {
    const data = readFileSync(join(site,asset.path))
    assert.equal(asset.url,asset.path)
    assert.equal(asset.bytes,data.length)
    assert.equal(asset.sha256,sha(data))
  }
  const shared = ['index.html','catalog.js','dictionary-0123456789abcdef.js','studio-0123456789abcdef.js',root+'reader.js',root+'style.css',
    root+'font.woff',root+'packages/B01-E01-S009.js',root+'cafe.webp',root+'audio/intro.mp3',
    root+'audio/pronunciation.mp3',root+'audio/chat.mp3',ren+'meet.webp',badge+'clue.webp',
    ren+'ren.webp',ren+'practice.mp3',vowels+'ticket.webp']
  const forLesson = id => filesFor(manifest,[id]).map(a=>a.path)
  assert.deepEqual(forLesson('meet-ren'),[...shared,ren+'welcome.mp3',ren+'clear.mp3',ren+'desk.webp'].sort())
  assert.deepEqual(forLesson('five-vowels'),[...shared,vowels+'vowels.mp3',vowels+'vowels-clear.mp3'].sort())
  assert.deepEqual(forLesson('badge-mix-up'),[...shared,badge+'badge.mp3',badge+'interview.webp'].sort())
  assert.deepEqual(await writeTravelManifest(site),manifest)
  writeFileSync(join(site,'index.html'),readFileSync(join(site,'index.html'),'utf8')+'<title>Updated shell</title>')
  assert.notEqual((await writeTravelManifest(site)).revision,revision)
})

test('a newly published activity can reuse an entire lesson without duplicating its files', async t => {
  const {site} = fixture(t)
  const reader = join(site,root+'reader.js')
  writeFileSync(reader,readFileSync(reader,'utf8')+
    "\nCourseReader.audioLessons.set('rehearsal', {...lessons[1], id:'rehearsal'})")
  const release = await writeTravelManifest(site)
  await validateManifest(release)
  assert.equal(release.assets.some(a=>a.group==='badge-mix-up'),false)
  assert.equal(release.lessons.at(-1).id,'rehearsal')
  for (const {id:pack} of release.lessons) {
    const paths = filesFor(release,[pack]).map(a=>a.path)
    assert.equal(paths.filter(p=>p===badge+'badge.mp3').length,1)
  }
})

test('split travel packs match the generated Blob index and reject missing or mismatched uploads', async t => {
  const {site,out,files} = fixture(t,base)
  const {assets} = await writeTravelManifest(site)
  assert.ok(assets.some(a=>/^media-[a-f0-9]{16}\.js$/.test(a.path)))
  assert.equal(assets.find(a=>a.path===root+'cafe.webp').url,root+'cafe.webp')
  for (const file of files) {
    const asset = assets.find(a=>a.path===file.path)
    assert.equal(asset.url,base+'/'+file.blob)
    assert.equal(asset.bytes,file.bytes)
    assert.equal(asset.sha256,file.sha256)
  }
  const blob = join(out,'media',files[0].blob)
  writeFileSync(blob,'bad upload')
  await assert.rejects(writeTravelManifest(site),/Travel media mismatch/)
  rmSync(blob)
  await assert.rejects(writeTravelManifest(site),/ENOENT/)
})

test('missing lesson media, shared slides, short dialogue, dictionary audio or fonts block a travel build', async t => {
  const {site} = fixture(t)
  for (const path of [ren+'clear.mp3',ren+'ren.webp',vowels+'ticket.webp',vowels+'vowels-clear.mp3',
    root+'audio/chat.mp3',root+'audio/pronunciation.mp3',root+'font.woff']) {
    rmSync(join(site,path))
    await assert.rejects(writeTravelManifest(site),{message:'Missing travel asset '+path})
    writeFileSync(join(site,path),path)
  }
})

test('travel refuses an account shell or a file outside the guest worker’s public paths', async t => {
  const {site} = fixture(t)
  const index = join(site,'index.html')
  const html = readFileSync(index,'utf8')
  writeFileSync(index,html+'<script data-identity="identity-0123456789abcdef.js"></script>')
  await assert.rejects(writeTravelManifest(site),/guest build/)
  writeFileSync(index,html.replace('travel-worker-', 'account-boot-'))
  await assert.rejects(writeTravelManifest(site),/Missing travel worker/)
  writeFileSync(index,html)
  writeFileSync(join(site,'account-study.html'),'<title>Account</title>')
  await assert.rejects(writeTravelManifest(site),/Unexpected travel asset account-study.html/)
})

test('journal packs include the exact public frame and scripts but no sign-in response or extra entry point', async t => {
  const {site} = fixture(t)
  function script(prefix) {
    const name = prefix+'-'+sha(prefix).slice(0,16)+'.js'
    writeFileSync(join(site,name),prefix)
    return name
  }
  const identity = script('identity'), boot = script('account-boot')
  script('profile-redirect')
  writeFileSync(join(site,'profile-redirect.html'),'<title>Authentication</title>')
  const index = join(site,'index.html')
  writeFileSync(index,readFileSync(index,'utf8')+
    '<script data-identity="'+identity+'" data-account-page="account-study.html"></script>')
  writeFileSync(join(site,'account-study.html'),'<script src="'+boot+'" data-account-study></script>')
  const info = await writeTravelManifest(site,{journal:true})
  await validateManifest(info,true)
  await assert.rejects(validateManifest(info),{name:'DataError'})
  assert.deepEqual(info.assets.filter(a=>a.path.includes('redirect')),[])
  for (const name of [identity,boot,'account-study.html'])
    assert.ok(filesFor(info,['meet-ren']).some(file=>file.path===name && file.group==='shared'))
  await assert.rejects(writeTravelManifest(site),/Unexpected travel asset/)
  writeFileSync(join(site,identity),'tampered')
  await assert.rejects(writeTravelManifest(site,{journal:true}),/Unexpected journal travel shell/)
})

test('startup cache is limited to local application files and stays separate from saved lessons', async t => {
  for (const media of [base,undefined]) {
    const {site} = fixture(t,media)
    mkdirSync(join(site,'pwa'))
    writeFileSync(join(site,'pwa/manifest.webmanifest'),'{}')
    writeFileSync(join(site,'pwa/icon-192.png'),'icon')
    const info = await writeTravelManifest(site)
    const {worker,assets} = JSON.parse(readFileSync(join(site,'shell.json'),'utf8'))
    assert.equal(worker,info.worker)
    assert.ok(assets.every(file=>file.url===file.path && file.group==='shared' &&
      !/\.mp3$|\.webp$|\.json$/.test(file.path)))
    for (const name of ['index.html','catalog.js',root+'reader.js',root+'font.woff',root+'packages/B01-E01-S009.js','pwa/manifest.webmanifest','pwa/icon-192.png']) {
      assert.ok(assets.some(file=>file.path===name))
    }
    assert.equal((await writeTravelManifest(site)).revision,info.revision)
  }
})
