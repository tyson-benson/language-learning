// Compile ordered curriculum references without loading media or running the player.
// Editing a path changes story order. Changing an ID affects stored progress and GitHub.
const {readFileSync,readdirSync,writeFileSync} = require('node:fs')
const {join} = require('node:path')
const root = join(__dirname,'../courses/ja/aobane')
const generated = join(__dirname,'../web/courses/ja/aobane/course-map.js')
const positive = n=>Number.isSafeInteger(n) && n>0
const text = s=>typeof s==='string' && s.trim()
function check(ok,message) { if (!ok) throw Error(message) }
function unique(index,id,kind) {
  check(!index.has(id),'Duplicate '+kind+' '+id)
  index.add(id)
}

function readSources(dir=root) {
  const read = (...parts)=>JSON.parse(readFileSync(join(dir,...parts),'utf8'))
  const list = (...parts)=>readdirSync(join(dir,...parts),{withFileTypes:true})
    .filter(e=>!e.name.startsWith('.')).map(e=>e.name).sort()
  const paths = list('paths').flatMap(track=>list('paths',track).map(file=>{
    const row = read('paths',track,file)
    check(row.track===track && file===row.level+'.json','Path mismatch '+track+'/'+file)
    return row
  }))
  const arcs = list('arcs').map(file=>{
    const arc = read('arcs',file)
    check(file===arc.id+'.json','Arc mismatch '+file)
    return arc
  })
  // An outline has exactly one owner. Promote it by moving the record out of
  // the registry and splitting its episode records into individual files.
  const modules = read('registry','outlines.json')
  for (const id of list('modules')) {
    const m = read('modules',id,'module.json')
    check(id===m.id,'Module mismatch '+id)
    const folder = ['modules',id,'episodes']
    const entries = new Map(list(...folder).map(local=>{
      const ep = read(...folder,local,'episode.json')
      check(ep.id===id+'-'+local,'Episode mismatch '+id+'/'+local)
      return [ep.id,ep]
    }))
    m.episodes = m.episodes.map(key=>{
      const ep = entries.get(key)
      check(entries.delete(key),'Unknown or repeated episode '+key)
      return ep
    })
    check(!entries.size,'Unlisted episode in '+id)
    modules.push(m)
  }
  return {paths,arcs,modules,aliases:read('compat','v1-aliases.json')}
}

function validate({paths,arcs,modules,aliases}) {
  const pathIds = new Set(), arcIds = new Set(), moduleIds = new Set()
  const episodeIds = new Set(), sessionIds = new Set()
  for (const path of paths) {
    check(/^[a-z][a-z0-9-]*$/.test(path.track) && /^[a-z]+$/.test(path.level),'Invalid path')
    unique(pathIds,path.track+'/'+path.level,'path')
    check([path.targetMinutes,path.moduleMinutes,path.episodeMinutes,path.arcMinutes].every(positive),
      'Missing path budgets for '+path.track+'/'+path.level)
    check(Array.isArray(path.arcs) && path.arcs.length,'Empty path '+path.track+'/'+path.level)
    for (const id of path.arcs) unique(arcIds,id,'arc placement')
  }
  for (const arc of arcs) {
    check(/^ARC\d{3,}$/.test(arc.id) && arcIds.delete(arc.id),'Unlisted or repeated arc '+arc.id)
    check(text(arc.title) && text(arc.focus) && Array.isArray(arc.modules) && arc.modules.length,'Incomplete arc '+arc.id)
    for (const id of arc.modules) unique(moduleIds,id,'module placement')
  }
  check(!arcIds.size,'Missing arcs '+[...arcIds].join(', '))
  for (const m of modules) {
    check(/^[A-Z]+\d{2,}$/.test(m.id) && moduleIds.delete(m.id),'Unlisted or repeated module '+m.id)
    check(positive(m.targetMinutes) && text(m.theme) && Array.isArray(m.episodes),'Incomplete module '+m.id)
    const slots = new Set()
    for (const ep of m.episodes) {
      check(ep.id.startsWith(m.id+'-') && /^[A-Z]+\d{2,}-E\d{2,}$/.test(ep.id),'Invalid episode parent '+ep.id)
      unique(episodeIds,ep.id,'episode')
      check(positive(ep.sourceSlot) && ep.sourceSlot<=m.episodes.length,'Invalid source slot for '+ep.id)
      unique(slots,ep.sourceSlot,'source slot in '+m.id)
      check(positive(ep.targetMinutes) && Array.isArray(ep.sessions),'Incomplete episode '+ep.id)
      for (const id of ep.sessions) {
        check(id.startsWith(ep.id+'-') && /^[A-Z]+\d{2,}-E\d{2,}-S\d{3,}$/.test(id),'Invalid session parent '+id)
        unique(sessionIds,id,'session')
      }
    }
    check(m.episodes.some(ep=>ep.id===m.checkpoint),'Missing checkpoint for '+m.id)
  }
  check(!moduleIds.size,'Missing modules '+[...moduleIds].join(', '))
  // The lesson query parameter accepts both alias types and canonical IDs.
  const oldSessions = new Set(), links = new Map()
  for (const [key,id] of Object.entries(aliases)) {
    check(/^(lesson|session):[\w-]+$/.test(key) && sessionIds.has(id),'Unknown session alias '+key+' → '+id)
    const name = key.split(':')[1]
    check((!sessionIds.has(name) || name===id) && (!links.has(name) || links.get(name)===id),
      'Ambiguous session alias '+key)
    links.set(name,id)
    if (key.startsWith('session:')) unique(oldSessions,id,'legacy session target')
  }
}

// These are allocation guides, independent of the number of entries in a route.
const modulePace = [
  ['Story and explanation',4],['Listening and shadowing',4],
  ['Vocabulary and grammar',3],['Reading',3],
  ['Speaking and role-play',4],['Spaced review',3],
  ['Cultural context',2],['Independent assessment',2]
]

// The browser only needs a compact index. Titles, scripts and example text
// remain in the existing curriculum, in their original source slots.
function pack(source) {
  validate(source)
  const paths = Object.fromEntries(source.paths.map(({track,level,...path})=>[track+'/'+level,path]))
  const arcs = Object.fromEntries(source.arcs.map(({id,...arc})=>[id,arc]))
  const modules = Object.fromEntries(source.modules.map(m=>[m.id,[
    m.theme,m.targetMinutes,m.checkpoint,m.episodes.map(ep=>
      [ep.id,ep.sourceSlot,ep.targetMinutes,...ep.sessions])
  ]]))
  return {paths,arcs,modules,aliases:source.aliases}
}

// This function also runs as a classic script for offline copies. No imports.
function assemble(index,curriculum,tracks,levels,chapters,modulePace) {
  const content = new Map(curriculum.map(m=>[m.id,m]))
  const byId = new Map(), episodes = new Map(), sessions = new Map()
  const chapterSlots = new Map(chapters.map((c,i)=>[c.id,i]))
  const readingOrder = []
  const paths = tracks.map((track,trackIndex)=>levels.map((level,band)=>{
    const key = track.id+'/'+level.toLowerCase()
    const path = index.paths[key]
    if (!path || path.targetMinutes!==track.hours[band]*60) throw Error('Unmatched course path '+key)
    const items = []
    const arcs = path.arcs.map(arcId=>{
      const {title,focus,modules} = index.arcs[arcId]
      const entries = modules.map(id=>{
        const [theme,targetMinutes,checkpointId,rows] = index.modules[id]
        const original = content.get(id)
        if (original?.episodes.length!==rows.length) throw Error('Unmatched curriculum '+id)
        // The IDs and order come from the manifests. sourceSlot is the
        // append-only index used by legacy Ways, recordings and review cards.
        const ordered = rows.map(([epId,sourceSlot,minutes,...keys])=>{
          const ep = {...original.episodes[sourceSlot-1],id:epId,sourceSlot,targetMinutes:minutes,sessions:keys}
          episodes.set(epId,ep)
          for (const key of keys) sessions.set(key,epId)
          return ep
        })
        const module = {...original,targetMinutes,checkpointId,episodes:ordered}
        const chapter = chapterSlots.get(id)
        if (chapter!==undefined) readingOrder.push(chapter)
        const entry = {module,theme,track:trackIndex,band,chapter,number:items.length+1,arcId}
        byId.set(id,entry)
        items.push(entry)
        return entry
      })
      return {id:arcId,title,focus,entries}
    })
    const count = items.reduce((total,x)=>total+x.module.episodes.length,0)
    const moduleHours = path.moduleMinutes/60
    const pace = modulePace.map(([activity,h])=>[activity,h*moduleHours/25])
    return {arcs,items,episodes:count,hours:path.targetMinutes/60,moduleHours,pace,
      episodeMinutes:path.episodeMinutes,arcMinutes:path.arcMinutes}
  }))
  if (byId.size!==curriculum.length || byId.size!==Object.keys(index.modules).length)
    throw Error('Unmatched course modules')
  return {byId,paths,readingOrder,episodes,sessions,aliases:index.aliases}
}

function render(source) {
  const index = pack(source)
  const data = Object.entries(index).map(([k,rows])=>
    '  '+k+':{\n'+Object.entries(rows).map(([id,row])=>'    '+JSON.stringify(id)+':'+JSON.stringify(row)).join(',\n')+'\n  }')
  return '// Generated from courses/ja/aobane by node tools/course-map.cjs write.\n'+
    'const modulePace = '+JSON.stringify(modulePace)+'\n'+
    'const courseMap = ('+assemble.toString()+')({\n'+data.join(',\n')+'\n},curriculum,tracks,levels,chapters,modulePace)\n'
}
function sync(write=false) {
  const js = render(readSources())
  if (write) writeFileSync(generated,js)
  else check(readFileSync(generated,'utf8')===js,'Stale course map. Run node tools/course-map.cjs write')
}
if (require.main===module) {
  const command = process.argv[2] || 'check'
  if (!['check','write'].includes(command)) throw Error('Use node tools/course-map.cjs check or write')
  sync(command==='write')
}
module.exports = {readSources,pack,assemble,render,sync,modulePace}
