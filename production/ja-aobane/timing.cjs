// Study time on one successful route. The model is kept separate from production targets.
const model = {
  version: 1,
  wordsPerMinute: 220,
  charactersPerMinute: {Beginner:60, Intermediate:120, Advanced:200},
  seconds: {mcq:15, listen:10, speak:30, reflect:15, recall:10, review:12}
}
const minute = 60_000
const hour = minute*60

// Keep full precision through aggregation. Round only the final label.
function label(ms) {
  if (!Number.isFinite(ms) || ms<0) throw Error('Invalid estimated time')
  if (!ms) return 'Unproduced'
  const step = ms<10*minute ? 1 : ms<hour ? 5 : ms<4*hour ? 15 : 30
  const mins = Math.max(1,Math.round(ms/minute/step)*step)
  const h = Math.floor(mins/60)
  return [h && h+' h',mins%60 && mins%60+' min'].filter(Boolean).join(' ')
}
const positive = n=>Number.isSafeInteger(n) && n>0
const nonnegative = n=>n===0 || positive(n)

function estimate(session,level,profile=model) {
  const cpm = profile.charactersPerMinute[level]
  if (!positive(cpm) || !positive(profile.wordsPerMinute)) throw Error('Unknown reading rate for '+level)
  const used = new Set()
  const components = {}
  const add = (key,ms)=>{components[key]=(components[key]||0)+ms}
  if (!session.activities?.length) throw Error('No activities for '+session.id)
  // Activities are sequential. For simultaneous work use the longest clock only.
  for (const row of session.activities) {
    const {id,kind,ms,count,enWords,jaChars,source} = row
    const name = session.id+'/'+id
    if (!id || used.has(id)) throw Error('Missing or repeated activity '+name)
    used.add(id)
    if (row.optional) continue
    if (kind==='read') {
      if (!nonnegative(enWords)||!nonnegative(jaChars)||!(enWords+jaChars)) throw Error('Invalid reading '+name)
      add('english',enWords*minute/profile.wordsPerMinute)
      add('japanese',jaChars*minute/cpm)
    } else if (['audio','clear','clip','shadow','timed'].includes(kind)) {
      if (!positive(ms) || !source?.trim()) throw Error('Missing media or task timing '+name)
      if (kind==='clear' && components.clear) throw Error('Duplicate Clear replay in '+session.id)
      add(kind,ms)
    } else if (Object.hasOwn(profile.seconds,kind) && positive(count) && positive(profile.seconds[kind])) {
      add(kind,count*profile.seconds[kind]*1000)
    } else {
      throw Error('Unknown activity or invalid count '+name)
    }
  }
  const ms = Object.values(components).reduce((sum,n)=>sum+n,0)
  if (ms<=0) throw Error('No measured activities in '+session.id)
  return {...session,components,ms,display:label(ms)}
}

// Evaluate top-ups only when the existing level is fully timed. A draft
// backlog must never be mistaken for thousands of hours of missing writing.
function reconcile({targetMs,ms,complete,episodeMs,arcMs}) {
  const gap = targetMs-ms
  if (!complete) return 'Finish planned work'
  if (gap<=0) return gap<0 ? 'Keep overrun' : 'On target'
  if (gap<episodeMs/2) return 'Extend practice'
  if (gap>=arcMs*.75) return 'Scope new arc'
  if (gap>=episodeMs*4) return 'Scope new module'
  return 'Scope extra episodes'
}

module.exports = {model,minute,hour,label,estimate,reconcile}
