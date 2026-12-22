// Exercise the same JSON compilers as a release without writing fixture content
// to the repository or publishing it in the site used by Azure.
const fs = require('node:fs')
const {execFileSync} = require('node:child_process')
const {tmpdir} = require('node:os')
const {join} = require('node:path')
const {readSources,render} = require('../tools/course-map.cjs')
const {compile} = require('../tools/sessions.cjs')
const {readCourse} = require('../tools/course-reader.cjs')
const {buildFrom,outputs:reports} = require('../production/ja-aobane/plan.cjs')

const project = join(__dirname,'..')
const course = 'courses/ja/aobane'
// Keep exercising publication when these episodes acquire real content.
const {modules,aliases} = readSources()
const used = new Set(modules.flatMap(m=>m.episodes.flatMap(e=>e.sessions)))
function reserveSession(episode) {
  let slot=0, id
  do id=episode+'-S'+String(++slot).padStart(3,'0')
  while (used.has(id))
  used.add(id)
  return id
}
function slug(key) {
  while (aliases['lesson:'+key]) key+='-fixture'
  return key
}
const sessions = {
  second:{id:reserveSession('B01-E02'),slug:slug('second-episode'),title:'Second episode practice'},
  scene:{id:reserveSession('B01-E02'),title:'Another bus rehearsal'},
  club:{id:reserveSession('FB01-E01'),slug:slug('club-rehearsal'),title:'Club rehearsal'}
}
const extras = {
  bus:{id:reserveSession('B01-E03'),title:'Second scene beside the original bus'},
  unvoiced:{id:reserveSession('B01-E04'),title:'Unrecorded station practice'},
  station:{id:reserveSession('FB01-E02'),title:'Club introductions'}
}
const readJson = file=>JSON.parse(fs.readFileSync(file,'utf8'))
const writeJson = (file,row)=>fs.writeFileSync(file,JSON.stringify(row))

function promoteClub(source) {
  const registry = join(source,'registry/outlines.json')
  const outlines = readJson(registry)
  const club = outlines.find(m=>m.id==='FB01')
  if (!club) return
  const moduleDir = join(source,'modules/FB01')
  // Promote the outline, preserving the existing pilot in its first episode.
  for (const episode of club.episodes) {
    const dir = join(moduleDir,'episodes',episode.id.split('-')[1])
    fs.mkdirSync(dir,{recursive:true})
    writeJson(join(dir,'episode.json'),episode)
  }
  writeJson(join(moduleDir,'module.json'),{...club,episodes:club.episodes.map(e=>e.id)})
  writeJson(registry,outlines.filter(m=>m!==club))
}

function author(source,{extraBus=false,station=false,unvoiced=false}={}) {
  fs.cpSync(join(project,course),source,{recursive:true})
  promoteClub(source)
  const aliasesFile = join(source,'compat/v1-aliases.json')
  const aliases = readJson(aliasesFile)
  function add({id,title,slug},template,track) {
    const [moduleId,ep,local] = id.split('-')
    const folder = join(source,'modules',moduleId,'episodes',ep)
    const episodeFile = join(folder,'episode.json')
    const episode = readJson(episodeFile)
    episode.sessions.push(id)
    writeJson(episodeFile,episode)
    const dir = join(folder,'sessions',local)
    fs.cpSync(join(source,'modules/B01/episodes',template),dir,{recursive:true})
    const sessionFile = join(dir,'session.json')
    const session = readJson(sessionFile)
    delete session.legacyKey
    if (slug) {
      Object.assign(session.audio,{id:slug,track,title})
      aliases['lesson:'+slug] = id
    } else if (session.audio) {
      // A published template may have gained a recording since the fixture
      // was written. The standalone practice must keep testing that route.
      delete session.audio
      fs.rmSync(join(dir,'chapters'),{recursive:true})
    }
    if (session.kind==='scene') {
      Object.assign(session,{audioRef:'B01',way:'bus',topics:['signs','questions']})
      const practiceFile = join(dir,'practice.json')
      writeJson(practiceFile,{...readJson(practiceFile),ep:episode.sourceSlot})
    }
    writeJson(sessionFile,{...session,id,title})
  }
  add(sessions.second,'E01/sessions/S009','core')
  add(sessions.scene,'E03/sessions/S001')
  add(sessions.club,'E01/sessions/S009','fandom')
  if (extraBus) add(extras.bus,'E03/sessions/S001')
  if (station) add(extras.station,'E01/sessions/S003')
  if (unvoiced) add(extras.unvoiced,'E01/sessions/S003')
  writeJson(aliasesFile,aliases)
}

function generate(source,web) {
  const folder = join(web,course)
  const read = file=>fs.readFileSync(join(web,file),'utf8')
  fs.writeFileSync(join(folder,'course-map.js'),render(readSources(source)))
  for (const [file,content] of compile(source)) fs.writeFileSync(join(folder,file),content)
  const reader = readCourse('ja-aobane',read)
  const plan = buildFrom(reader)
  const outputs = reports(plan)
  fs.writeFileSync(join(folder,'study-times.js'),outputs['../../web/'+course+'/study-times.js'])
  return {reader,plan,outputs,web,read}
}

// A browser fixture goes through the actual authoring and Angular build commands.
// Use the caller's empty temporary root so release artefacts remain untouched.
function buildSiteFixture(dir) {
  if (fs.readdirSync(dir).length) throw Error('Expected an empty temporary build directory')
  for (const name of ['package.json','web','tools','infra','platform','production/ja-aobane']) {
    fs.cpSync(join(project,name),join(dir,name),{recursive:true})
  }
  fs.symlinkSync(join(project,'node_modules'),join(dir,'node_modules'),'junction')
  author(join(dir,course),{unvoiced:true})
  for (const script of ['tools/course-map.cjs','tools/sessions.cjs','production/ja-aobane/plan.cjs']) {
    execFileSync(process.execPath,[script,'write'],{cwd:dir,stdio:'inherit'})
  }
  execFileSync(process.execPath,['infra/build-site.cjs'],{cwd:dir,stdio:'inherit'})
  return join(dir,'dist/site')
}

function buildFixture(t,options) {
  const dir = fs.mkdtempSync(join(tmpdir(),'publish-test-'))
  t.after(()=>fs.rmSync(dir,{recursive:true,force:true}))
  const web = join(dir,'web'), source = join(dir,'source')
  fs.cpSync(join(project,'web'),web,{recursive:true,filter:file=>!/\.(mp3|webp)$/.test(file)})
  author(source,options)
  return {source,...generate(source,web)}
}

module.exports = {sessions,extras,reserveSession,buildFixture,buildSiteFixture}
