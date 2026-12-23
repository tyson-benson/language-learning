// Build production records from the actual Japanese curriculum in story order.
// Short lessons remain sessions, regardless of how many are in one episode.
const {readFileSync,writeFileSync} = require('node:fs')
const {join} = require('node:path')
const data = require('../../tools/course-reader.cjs').readCourse('ja-aobane')
const pilots = require('./pilots.cjs')
const checks = require('./checklists.json')
const ledger = require('./ledger.json')
const {model,estimate,label,reconcile,minute,hour} = require('./timing.cjs')

const sum = (rows,field='ms')=>rows.reduce((n,row)=>n+row[field],0)
const decimal = ms=>Number((ms/minute).toFixed(2))
const display = ms=>ms ? 'about '+label(ms) : 'No timed material yet'
function status(row,record) {
  if (record && !row.ms) throw Error('No material to sign off for '+row.key)
  if (record && (!record.review?.trim() || !record.release?.trim()))
    throw Error('Missing review or release evidence for '+row.key)
  row.complete = !!record
  row.status = record ? 'Released' : row.ms ? 'Partial' : 'Outlined'
}
function build(input,existing) {
  return buildFrom(data,input,existing)
}
function buildFrom(reader,input=ledger,existing=pilots(reader)) {
  const {courseMap,tracks,levels,entries,sheets,foundationTopics} = reader
  const modules = new Map(), episodes = new Map(), sessions = new Map(), bands = []
  const sessionsById = new Map()
  for (const [ti,paths] of courseMap.paths.entries()) for (const [bi,path] of paths.entries()) {
    const track = tracks[ti], level = levels[bi]
    const band = {track:track.id,trackName:track.title,level,modules:[],targetMs:path.hours*hour,
      episodeMs:path.episodeMinutes*minute,arcMs:path.arcMinutes*minute,arcs:path.arcs.length}
    bands.push(band)
    for (const [ai,arc] of path.arcs.entries()) for (const {module:m,number,theme} of arc.entries) {
      const shared = {track:track.id,trackName:track.title,level,arc:arc.title,arcId:arc.id,arcNumber:ai+1,theme,number}
      const parent = {...shared,key:m.id,title:m.title,brief:m,focus:arc.focus,episodes:[],
        topics:foundationTopics[m.id].map(id=>sheets.get(id).title),targetMs:m.targetMinutes*minute}
      if (modules.has(m.id)) throw Error('Repeated module '+m.id)
      modules.set(m.id,parent)
      band.modules.push(parent)
      for (const [i,ep] of m.episodes.entries()) {
        const key = ep.id
        const row = {...shared,...ep,key,parent:m.id,position:i+1,ways:entries.get(m.id+'-'+ep.sourceSlot),
          checkpoint:m.checkpointId===key,targetMs:ep.targetMinutes*minute,sessionIds:ep.sessions,sessions:[]}
        episodes.set(key,row)
        parent.episodes.push(row)
      }
    }
  }
  const missing = new Set(courseMap.sessions.keys())
  function include(s,playable) {
    // Retain legacy lookup for existing reports and callers. Count a session
    // just once, even if a ledger entry uses a different spelling of its ID.
    const canonicalId = courseMap.aliases['session:'+s.id] ?? s.id
    const parent = courseMap.sessions.get(canonicalId)
    const ep = episodes.get(s.episode)
    if (s.canonicalId && s.canonicalId!==canonicalId) throw Error('Wrong session key '+s.id)
    if (parent && parent!==s.episode) throw Error('Wrong session parent '+s.id)
    if (!ep || !s.title || !s.id || sessionsById.has(canonicalId)) throw Error('Unknown episode or duplicate session '+s.id)
    if (!parent && (playable || /-E\d+-S\d+$/.test(canonicalId))) throw Error('Unlisted session '+s.id)
    missing.delete(canonicalId)
    const result = estimate({...s,canonicalId},ep.level)
    sessions.set(s.id,result)
    sessionsById.set(canonicalId,result)
    ep.sessions.push(result)
  }
  for (const s of existing) include(s,true)
  // Supplementary ledger work must never conceal a missing lesson in the player.
  if (missing.size) throw Error('Missing playable sessions '+[...missing].join(', '))
  for (const s of input.sessions) include(s,false)
  for (const key of Object.keys(input.episodes)) if (!episodes.has(key)) throw Error('Unknown episode '+key)
  for (const key of Object.keys(input.modules)) if (!modules.has(key)) throw Error('Unknown module '+key)
  for (const ep of episodes.values()) {
    const order = new Map(ep.sessionIds.map((key,i)=>[key,i]))
    ep.sessions.sort((a,b)=>(order.get(a.canonicalId)??Infinity)-(order.get(b.canonicalId)??Infinity))
    ep.ms = sum(ep.sessions)
    status(ep,input.episodes[ep.key])
    if (ep.complete && !ep.sessions.some(s=>s.components.audio && s.components.clear))
      throw Error('A released episode needs its audio lesson and Clear replay '+ep.key)
    ep.releasedMs = ep.complete ? ep.ms : 0
  }
  for (const m of modules.values()) {
    m.ms = sum(m.episodes)
    m.releasedMs = sum(m.episodes,'releasedMs')
    status(m,input.modules[m.key])
    if (m.complete && !m.episodes.every(e=>e.complete)) throw Error('Unreleased episode in '+m.key)
  }
  for (const b of bands) {
    b.complete = b.modules.every(m=>m.complete)
    b.ms = sum(b.modules)
    b.releasedMs = sum(b.modules,'releasedMs')
    b.decision = reconcile(b)
  }
  const paths = tracks.map(({id})=>{
    const levels = bands.filter(b=>b.track===id)
    return {key:id,levels,ms:sum(levels),complete:levels.every(b=>b.complete)}
  })
  return {modules,episodes,sessions,sessionsById,bands,paths,ms:sum(bands),targetMs:sum(bands,'targetMs'),releasedMs:sum(bands,'releasedMs')}
}

function checklist(kind) {
  return checks[kind].map(stage=>'### '+stage.stage+'\n\n'+stage.tasks.map(t=>'- [ ] '+t).join('\n')).join('\n\n')
}
function brief(plan,key) {
  const row = plan.episodes.get(key) || plan.modules.get(key)
  if (!row) throw Error('Unknown key '+key)
  const {title,parent,trackName,level,arc,ms,targetMs} = row
  const m = plan.modules.get(parent||key)
  const b = m.brief
  const header = [
    '<!-- aobane:'+key+' -->',
    '**'+trackName+' · '+level+' · '+arc+'**',
    (parent ? 'Parent module **'+parent+' · '+m.title+'**' : 'Module '+m.number+' · '+m.theme)+
      '\n\nTarget **'+label(targetMs)+'** · '+row.status+' at planning · '+display(ms),
    (ms ? 'Estimate at issue creation. Recalculate when the route changes. ' : '')+
      'Count only the standard learner route. Keep optional study separate.',
    '## Story and outcome',b.story
  ]
  if (parent) {
    header.push('**Episode '+row.position+'** · '+row.task,
      'Model for teaching or debrief · '+row.example+' — '+row.gloss,
      '**Change of audience** · '+row.ways.options.map(o=>o.audience).join(' → ')+'. '+row.ways.note,
      row.checkpoint ? '**Independent checkpoint** · '+b.checkpoint+' Attempt before revealing any model.'
        : '**Build towards** · '+b.checkpoint)
  } else {
    header.push('**Arc** · '+m.focus,'**Independent checkpoint** · '+b.checkpoint,
      '## Episodes',m.episodes.map(e=>'- '+e.key+' · '+e.title+' · '+label(e.targetMs)+' target · '+display(e.ms)).join('\n'))
  }
  header.push('## Module learning objectives',
    ['Reading','Listening','Speaking','Language','Script'].map(k=>'- **'+k+'** · '+b[k.toLowerCase()]).join('\n')+
      '\n- **Foundations** · '+m.topics.join(', '))
  if (row.sessions?.length) header.push('## Playable sessions',
    row.sessions.map(s=>'- '+s.id+' · '+s.title+' · '+label(s.ms)).join('\n'),
    [...new Set(row.sessions.map(s=>s.notes).filter(Boolean))].join(' '))
  header.push('## Production checklist',checklist(parent?'episode':'module'),
    '## Release evidence','Record the reviewer, change link, time breakdown, target variance, live URL and outstanding work here.')
  return {key,parent:parent||null,title:'[JA '+key+'] '+(parent?'':'Module · ')+title,body:header.join('\n\n')}
}

function wave(plan,key) {
  const m = plan.modules.get(key)
  if (!m) throw Error('Choose one module by its permanent key')
  return [m,...m.episodes].map(row=>brief(plan,row.key))
}

// Use the register's categories and full-precision inputs for issue updates.
function breakdown(s) {
  const {audio=0,clear=0,clip=0,english=0,japanese=0} = s.components
  return [audio,clear,clip,english+japanese,s.ms-audio-clear-clip-english-japanese]
}
function progress(plan,key) {
  const row = plan.episodes.get(key) || plan.modules.get(key)
  if (!row) throw Error('Choose a module or episode by its permanent key')
  const {episodes,ms,targetMs} = row
  const sessions = episodes ? episodes.flatMap(e=>e.sessions) : row.sessions
  const gap = targetMs-ms
  const totals = [0,0,0,0,0]
  for (const session of sessions) breakdown(session).forEach((v,i)=>totals[i]+=v)
  const report = [
    '### '+key+' · '+row.title,'',
    'Target **'+decimal(targetMs)+' min** · Estimated first pass **'+decimal(ms)+' min** · '+
      (gap ? decimal(Math.abs(gap))+' min '+(gap>0?'below':'above')+' target' : 'On target'),
    '',
    'Playable sessions **'+sessions.length+'** · '+(episodes
      ? 'Episodes signed off **'+episodes.filter(e=>e.complete).length+' / '+episodes.length+'**'
      : 'Episode signed off **'+(row.complete?'Yes':'No')+'**')
  ]
  if (sessions.length) {
    const names = ['Default audio','Clear replay','Practice clips','Reading','Other activities']
    report.push('',names.map((name,i)=>name+' '+decimal(totals[i])+' min').join(' · '))
  }
  const title = r=>r.title.replaceAll('|','\\|').replaceAll(/\r?\n/g,' ')
  if (episodes) {
    report.push('','| Episode | Sessions | Target min | First pass min | Signed off |',
      '| --- | ---: | ---: | ---: | --- |')
    for (const e of episodes) report.push('| '+[e.key+' · '+title(e),e.sessions.length,
      decimal(e.targetMs),decimal(e.ms),e.complete?'Yes':'No'].join(' | ')+' |')
  } else if (sessions.length) {
    report.push('','| Session | First pass min | Learner guide |','| --- | ---: | --- |')
    for (const s of sessions) report.push('| '+[s.canonicalId+' · '+title(s),decimal(s.ms),s.display].join(' | ')+' |')
  }
  return report.join('\n')
}

function csv(plan) {
  const rows = [['Key','Parent','Type','Track','Level','Arc','Module order','Title','Stage','Target min',
    'Estimated min','Remaining min','Overrun min','Released min','Sessions','Outcome']]
  for (const m of plan.modules.values()) for (const r of [m,...m.episodes]) {
    rows.push([r.key,r.parent||'',r.parent?'Episode':'Module',r.trackName,r.level,r.arc,r.number,r.title,
      r.status,decimal(r.targetMs),decimal(r.ms),decimal(Math.max(0,r.targetMs-r.ms)),decimal(Math.max(0,r.ms-r.targetMs)),
      decimal(r.releasedMs),r.sessions?.length??m.episodes.flatMap(e=>e.sessions).length,r.task||r.brief.checkpoint])
  }
  return rows.map(row=>row.map(v=>'"'+String(v).replaceAll('"','""')+'"').join(',')).join('\n')+'\n'
}

function overview(plan) {
  const {bands,modules,episodes,sessions,ms,targetMs,releasedMs} = plan
  const out = ['# Aobane production register','',
    'Generated from the course map and timed activities. [Production guide](README.md) · [All modules and episodes](backlog.csv) · [First module](B01.md)','',
    '**'+bands.reduce((n,b)=>n+b.arcs,0)+' arcs · '+modules.size+' modules · '+episodes.size+' episodes · '+targetMs/hour+' planned hours**','',
    sessions.size+' playable sessions across '+[...episodes.values()].filter(e=>e.ms).length+
    ' episodes. The standard route is '+decimal(ms)+' minutes. '+decimal(releasedMs)+' minutes have full episode sign-off. Partial pilots still count towards playable time.','',
    '## Coverage by track and level','',
    '| Track | Level | Arcs | Modules | Episodes | Target h | Playable min | Signed off min | Next action |',
    '| --- | --- | ---: | ---: | ---: | ---: | ---: | ---: | --- |']
  for (const b of bands) out.push('| '+[b.trackName,b.level,b.arcs,b.modules.length,
    b.modules.flatMap(m=>m.episodes).length,b.targetMs/hour,decimal(b.ms),decimal(b.releasedMs),b.decision].join(' | ')+' |')
  out.push('','## Playable sessions','','The final column rounds only for display. The preceding columns use seconds. Activity time includes decisions, retrieval and self-assessment.','',
    '| Episode | Session | Audio lesson | Clear | Clips | Reading | Activities | Total | Learner guide |',
    '| --- | --- | ---: | ---: | ---: | ---: | ---: | ---: | --- |')
  for (const s of sessions.values()) {
    const times = [...breakdown(s),s.ms]
    out.push('| '+[s.episode,s.title,...times.map(n=>(n/1000).toFixed(1)),s.display].join(' | ')+' |')
  }
  out.push('','## Module queue','','Each row refers to a module and all of its episodes. The CSV contains both levels, so filter by type before summing.','')
  for (const b of bands) {
    out.push('### '+b.trackName+' · '+b.level,'','| Key | Story arc | Module | Target | Playable min | Episodes signed off |',
      '| --- | --- | --- | ---: | ---: | ---: |')
    for (const m of b.modules) out.push('| '+[m.key,m.arc,m.title,label(m.targetMs),decimal(m.ms),
      m.episodes.filter(e=>e.complete).length+' / '+m.episodes.length].join(' | ')+' |')
    out.push('')
  }
  return out.join('\n')
}
function web(plan) {
  const labels = rows=>Object.fromEntries([...rows].filter(r=>r.ms).map(r=>[r.key||r.id,r.display||label(r.ms)]))
  const group = rows=>Object.fromEntries([...rows].filter(r=>r.ms).map(r=>[r.key,{time:label(r.ms),complete:r.complete}]))
  const times = {sessions:labels(plan.sessions.values()),episodes:group(plan.episodes.values()),modules:group(plan.modules.values()),
    tracks:group(plan.paths),levels:group(plan.bands.map(b=>({...b,key:b.track+'-'+b.level})))}
  return '// Generated by production/ja-aobane/plan.cjs. Do not edit by hand.\nconst studyTimes = '+JSON.stringify(times,null,2)+'\n'
}
function outputs(plan) {
  const preview = ['# B01 issue drafts',
    'One module and five episode briefs. Each checklist is a starting point for its own GitHub issue. Record progress on the issue, since regenerating this preview replaces edits.',
    ...wave(plan,'B01').map(row=>'## '+row.title+'\n\n'+row.body.replace(/^##/gm,'###'))]
  return {'register.md':overview(plan),'backlog.csv':csv(plan),'B01-drafts.md':preview.join('\n\n')+'\n',
    '../../web/courses/ja/aobane/study-times.js':web(plan)}
}
function sync(plan,write=false) {
  for (const [file,contents] of Object.entries(outputs(plan))) {
    const path = join(__dirname,file)
    if (write) writeFileSync(path,contents)
    else if (readFileSync(path,'utf8')!==contents) throw Error('Stale '+file+'. Run node production/ja-aobane/plan.cjs write')
  }
}
if (require.main===module) {
  const [cmd='summary',key] = process.argv.slice(2)
  const plan = build()
  switch (cmd) {
    case 'summary': console.log(overview(plan).split('## Module queue')[0]); break
    case 'show': console.log(brief(plan,key).body); break
    case 'wave': console.log(JSON.stringify(wave(plan,key),null,2)); break
    case 'progress': console.log(progress(plan,key)); break
    case 'audit': console.log(JSON.stringify(key ? plan.sessionsById.get(key) ?? plan.sessions.get(key) ?? plan.episodes.get(key)?.sessions ?? brief(plan,key)
      : {model,sessions:[...plan.sessions.values()]},null,2)); break
    case 'write': case 'check': sync(plan,cmd==='write'); break
    default: throw Error('Use summary, show KEY, wave MODULE, progress KEY, audit [SESSION], write or check')
  }
}
module.exports = {build,buildFrom,brief,wave,progress,csv,overview,outputs,sync}
