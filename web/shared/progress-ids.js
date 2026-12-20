// Decode the numeric slots used by the first player at the storage boundary.
// Keep its original data shape in memory and on disk. The index contains IDs
// only: attempts, grades and due dates still have exactly one source of truth.
const ProgressIds = (() => {
  const serial = (prefix,i) => prefix+String(i+1).padStart(3,'0')
  const sessionKey = (aliases,key) => aliases['session:'+key] ?? key

  function create({aliases,scenes,arrivals,chapters,tracks,legacySlots,audioLessons}) {
    const session = key => sessionKey(aliases,key)
    const sceneIds = scenes.map(s=>s.sessionId ?? session(s.ref))
    const arrivalIds = arrivals.map(a=>a.sessionId ?? session(a.id))
    const arrivalsById = new Map(arrivals.map((a,i)=>[a.id,arrivalIds[i]]))
    // Legacy links can have several slugs for one session. The playlist,
    // independent of alias order, determines the active storage key.
    const byLesson = new Map()
    for (const [alias,owner] of Object.entries(aliases)) {
      if (!alias.startsWith('lesson:')) continue
      const slug=alias.slice(7)
      if (!audioLessons || audioLessons.has(slug)) byLesson.set(owner,slug)
    }
    const ownerOf = (slug,ids) => ids?.audio?.[slug] ?? aliases['lesson:'+slug] ?? slug
    const readerIds = chapters.map(c=>c.id)
    const trackIds = tracks.map(t=>t.id)
    const legacy = {...legacySlots,scenes:legacySlots.scenes.map(session),
      arrivals:legacySlots.arrivals.map(session)}
    // Explicit IDs support reordering. Existing card and reader line slots
    // without an ID remain append-only, just like the original episode slots.
    const families = {
      '':{owners:sceneIds,items:i=>scenes[i]?.cards,slots:'scenes',prefix:'R',ids:i=>scenes[i]?.cardIds},
      'intro-':{owners:arrivalIds,items:i=>arrivals[i]?.cards,slots:'arrivals',prefix:'R'},
      'line-':{owners:readerIds,items:i=>chapters[i]?.lines,slots:'chapters',prefix:'L'}
    }
    const indexedCard = /^(intro-|line-)?(\d+)-(\d+)$/
    const part = (f,i,j) => f.ids?.(i)?.[j] ?? f.items(i)?.[j]?.id ?? serial(f.prefix,j)
    const unsafe = new WeakSet()
    const count = values=>Object.keys(values||{}).length
    const pilotsIn = db=>db.sessions.filter(s=>count(s)>0).length + count(db.retiredPilots)
    const cardsIn = db=>count(db.cards) + count(db.retiredCards)
    const bookmarksIn = db=>count(db.audioLessons) + Number(db.meetRen!=null)

    function snapshot(db) {
      // Only index touched sessions and cards. Do not walk the whole course
      // every time a podcast checkpoint is saved.
      const index = {version:2,scenes:{},tracks:trackIds,cards:{},arrivals:{},audio:{}}
      for (const i of [db.current,...db.tracks]) index.scenes[i]=sceneIds[i]
      db.sessions.forEach((s,i)=>{
        if (s && Object.keys(s).length) index.scenes[i]=sceneIds[i]
      })
      if (db.lastChapter!=null) index.reader=readerIds[db.lastChapter]
      for (const key of Object.keys(db.arrivals)) index.arrivals[key]=arrivalsById.get(key) ?? session(key)
      if (db.meetRen) index.audio['meet-ren']=ownerOf('meet-ren',db.progressIds)
      for (const key of Object.keys(db.audioLessons||{})) index.audio[key]=ownerOf(key,db.progressIds)
      for (const key of Object.keys(db.cards)) {
        const m=indexedCard.exec(key)
        if (!m) continue // Foundations, references and Ways already use stable IDs.
        const f=families[m[1]||'']
        index.cards[key]=[f.owners[m[2]],part(f,+m[2],+m[3])]
      }
      return {...db,progressIds:index}
    }

    function restore(db) {
      if (!Array.isArray(db.sessions)) return db
      const ids = db.progressIds
      const saved = ids?.version===2 && ids.scenes && Array.isArray(ids.tracks) ? ids : legacy
      const newSlots = key=>sceneIds.indexOf(key)
      const pilots = new Map(Object.entries(db.retiredPilots||{}))
      db.sessions.forEach((state,i)=>{
        if (state && Object.keys(state).length) pilots.set(saved.scenes[i] ?? sceneIds[i] ?? 'slot:'+i,state)
      })
      const result = {...db,sessions:sceneIds.map(id=>pilots.get(id) ?? {})}
      for (const id of sceneIds) pilots.delete(id)
      if (pilots.size) result.retiredPilots=Object.fromEntries(pilots)
      else delete result.retiredPilots
      const current = newSlots(saved.scenes[db.current])
      result.current = current<0 ? 0 : current
      result.tracks=trackIds.map(id=>{
        const i=db.tracks?.[saved.tracks.indexOf(id)]
        const last=newSlots(saved.scenes[i])
        return last>=0 ? last : Math.max(0,scenes.findIndex(s=>s.trackId===id))
      })
      if (db.lastChapter!=null) {
        const i=readerIds.indexOf(saved.reader ?? legacy.chapters[db.lastChapter])
        if (i>=0) result.lastChapter=i
        else delete result.lastChapter
      }
      const bySession = new Map(arrivals.map((a,i)=>[arrivalIds[i],a.id]))
      result.arrivals=Object.fromEntries(Object.entries(db.arrivals||{}).map(([id,value])=>
        [bySession.get(saved===legacy ? session(id) : saved.arrivals?.[id] ?? session(id)) ?? id,value]))
      // The original player kept Ren's bookmark outside the playlist map.
      // Move it through the same identity lookup in either upgrade direction.
      const audio=Object.entries(db.audioLessons||{})
      if (db.meetRen!=null) audio.push(['meet-ren',db.meetRen])
      delete result.meetRen
      const bookmarks=[]
      let wrongOwner=false
      for (const [slug,mark] of audio) {
        const owner=ownerOf(slug,saved)
        if (aliases['lesson:'+slug] && aliases['lesson:'+slug]!==owner) wrongOwner=true
        const target=byLesson.get(owner) ?? slug
        if (target==='meet-ren') result.meetRen=mark
        else bookmarks.push([target,mark])
      }
      if (db.audioLessons || bookmarks.length) result.audioLessons=Object.fromEntries(bookmarks)

      const cards=[], retired=[]
      function restoreCard(key,grade,identity) {
        const m=indexedCard.exec(key)
        if (!m) return cards.push([key,grade])
        const f=families[m[1]||'']
        const [owner,child]=Array.isArray(identity) ? identity : [legacy[f.slots][m[2]],serial(f.prefix,+m[3])]
        const i=f.owners.indexOf(owner)
        const j=i<0 ? -1 : f.items(i)?.findIndex((_,slot)=>part(f,i,slot)===child) ?? -1
        if (j<0) retired.push([key,grade,[owner,child]])
        else cards.push([(m[1]||'')+i+'-'+j,grade])
      }
      for (const [key,grade] of Object.entries(db.cards||{})) restoreCard(key,grade,saved.cards?.[key])
      if (Array.isArray(db.retiredCards))
        for (const item of db.retiredCards) if (Array.isArray(item)) restoreCard(...item)
      result.cards=Object.fromEntries(cards)
      if (retired.length) result.retiredCards=retired
      else delete result.retiredCards
      // A conflicting alias or corrupt identity must never overwrite the
      // learner's original save. Keep the session usable until a reload.
      const restored=snapshot(result)
      if (pilotsIn(db)!==pilotsIn(restored) || cardsIn(db)!==cardsIn(restored) ||
          count(db.arrivals)!==count(restored.arrivals) ||
          wrongOwner || bookmarksIn(db)!==bookmarksIn(restored)) unsafe.add(restored)
      return restored
    }
    return {restore,snapshot,canSave:db=>!unsafe.has(db)}
  }

  function markAudio(record,chapter) {
    if (!chapter.id) return
    record.chapterId=chapter.id
    const cue=chapter.cues.findLast(c=>c.at<=record.position)
    if (cue?.id) {
      record.cueId=cue.id
      record.cueOffset=record.position-cue.at
    }
  }
  function resumeAudio(bookmark,mixes) {
    // v1 bookmarks predate explicit chapter keys. Chapter C01 was index 0.
    if (!bookmark.chapterId && !Number.isInteger(bookmark.index)) return
    const chapter=bookmark.chapterId ?? 'C'+String(bookmark.index+1).padStart(2,'0')
    const index=mixes.findIndex(c=>c.id===chapter)
    if (index<0 && !bookmark.chapterId) return
    if (index<0) {bookmark.index=0; bookmark.position=0; return}
    bookmark.index=index
    if (!bookmark.cueId) return
    const {cues,duration}=mixes[index]
    const i=cues.findIndex(c=>c.id===bookmark.cueId)
    if (i<0) {bookmark.position=0; return}
    const end=cues[i+1]?.at ?? duration
    const offset=Number.isFinite(bookmark.cueOffset) ? Math.max(0,bookmark.cueOffset) : 0
    if (bookmark.position-cues[i].at===offset && bookmark.position<end) return
    bookmark.position=Math.max(cues[i].at,Math.min(cues[i].at+offset,end-.01))
  }

  // A new step can be inserted before an unfinished exchange. Restore both
  // turns and the help flags by ID, preserving the current speaker.
  function markSteps(entry,steps) {
    const attempt=entry.attempt
    attempt.stepId=steps[entry.step]?.id
    attempt.rounds.forEach((r,i)=>{if(r) r.activityId=steps[i]?.id})
  }
  function resumeSteps(entry,steps) {
    const attempt=entry.attempt
    if (!steps[0]?.id || !entry.inProgress) return
    const target=attempt.stepId ?? serial('A',entry.step)
    entry.step=Math.max(0,steps.findIndex(s=>s.id===target))
    const rounds=new Map(Object.entries(attempt.retiredRounds||{}))
    attempt.rounds.forEach((r,i)=>{if(r) rounds.set(r.activityId ?? serial('A',i),r)})
    attempt.rounds=[]
    steps.forEach(({id},i)=>{
      if (rounds.has(id)) attempt.rounds[i]=rounds.get(id)
      rounds.delete(id)
    })
    if (rounds.size) attempt.retiredRounds=Object.fromEntries(rounds)
    else delete attempt.retiredRounds
    markSteps(entry,steps)
  }
  return {create,markAudio,resumeAudio,markSteps,resumeSteps}
})()
if(typeof module!=='undefined') module.exports=ProgressIds
