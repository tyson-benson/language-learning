// Shared course data for the player, dashboard and production tooling.
// Packages register by the permanent ID and revision from session-index.js.
// Only the browser installs a network loader. The CLI registers from disk.
const SessionPackages = (() => {
  const loaded=new Map()
  function revision(id) {
    if (!Object.hasOwn(sessionRevisions,id)) throw Error('Unknown lesson package')
    return sessionRevisions[id]
  }
  function register(id,version,payload) {
    if (version!==revision(id)) throw Error('Lesson version mismatch')
    // A package is optional until requested. Check its links before making it
    // available to either player, including the alternate practice branches.
    const {sequence,chapters} = payload
    const owner = CourseReader.sessions.get(id)
    const lesson = stationAudio.find(row=>row.sessionId===id)
    if ((owner.kind==='arrival' && arrivals[owner.index].kind==='sequence')!==!!sequence?.steps?.length ||
        chapters?.length!==lesson?.summary.length)
      throw Error('Incomplete lesson package '+id)
    if (sequence) {
      if (sequence.finishTopics.some(topic=>!CourseReader.sheets.has(topic)))
        throw Error('Unknown practice topic for '+id)
      for (const step of sequence.steps) {
        for (const branch of [step,step.alternate].filter(Boolean)) {
          if (branch.way && !CourseReader.entries.has(branch.way))
            throw Error('Unknown practice Way for '+id)
          if (branch.model) GuideData.checkLine(id,branch.model)
          for (const clip of [...branch.clips||[],...branch.models||[]]) GuideData.checkLine(id,clip)
        }
      }
    }
    for (const chapter of chapters||[]) {
      for (const cue of chapter.cues) {
        if (cue.model) GuideData.checkLine(id,cue.model,cue.text)
        if (cue.translation) GuideData.checkLine(id,cue.translation)
        for (const mention of cue.mentions||[]) GuideData.checkLine(id,mention)
      }
    }
    loaded.set(id,payload)
  }
  function get(id) {
    if (!loaded.has(id)) throw Error('Lesson package unavailable '+id)
    return loaded.get(id)
  }
  return {register,get,has:id=>loaded.has(id),revision}
})()

const CourseReader = (() => {
  const sheets = new Map(foundationSheets.map(sheet => [sheet.id, sheet]))
  const kanaIds = ['hiragana', 'katakana']
  for (const [index, id] of kanaIds.entries()) {
    const rows = Kana.charts.filter(chart => index || chart.id !== 'loan')
      .flatMap(chart => chart.rows.flat().filter(Boolean)).map(sound => [
        index ? sound.k : sound.h, index ? sound.k : sound.h, sound.r, sound.r
      ])
    sheets.set(id, {id, title: index ? 'Katakana' : 'Hiragana', rows, group: 0})
  }

  // Keep existing positional saves stable when publishing earlier episodes.
  const slots = new Map(legacySlots.scenes.map((key,i)=>[key,i]))
  scenes.sort((a,b)=>(slots.get(a.ref) ?? slots.size)-(slots.get(b.ref) ?? slots.size))

  // A playable session has one permanent ID and one player key. Static
  // pilots still use the original key, so resolve those via the alias table.
  const sessions = new Map()
  const byKey = new Map()
  function indexSession(row,kind,index,key) {
    const alias = courseMap.aliases['session:'+key]
    const id = row.sessionId ?? alias
    const episodeId = courseMap.sessions.get(id)
    if (!episodeId) throw Error('Orphaned playable session '+(id ?? key))
    if (key!==id && alias!==id) throw Error('Wrong session alias '+key+' for '+id)
    const moduleId = episodeId.split('-')[0]
    const episode = courseMap.episodes.get(episodeId)
    if (!episode?.sessions.includes(id) || !courseMap.byId.has(moduleId) ||
        (row.moduleId!=null && row.moduleId!==moduleId) ||
        (row.episodeId!=null && row.episodeId!==episodeId) ||
        (kind==='pilot' && (row.ep!==episode.sourceSlot || (row.moduleId ?? key)!==moduleId)))
      throw Error('Wrong episode or module for '+id)
    if (sessions.has(id) || byKey.has(key)) throw Error('Duplicate playable session '+id)
    Object.assign(row,{sessionId:id,moduleId,episodeId})
    const info = {id,episodeId,moduleId,kind,index,key,title:row.title}
    if (Object.hasOwn(sessionRevisions,id)) info.packageId = id
    sessions.set(id,info)
    byKey.set(key,info)
  }
  arrivals.forEach((row,index)=>indexSession(row,'arrival',index,row.id))
  scenes.forEach((row,index)=>indexSession(row,'pilot',index,row.ref))
  for (const id of courseMap.sessions.keys())
    if (!sessions.has(id)) throw Error('Missing playable session '+id)
  for (const [alias,id] of Object.entries(courseMap.aliases))
    if (alias.startsWith('session:') && byKey.get(alias.slice(8))?.id!==id)
      throw Error('Unresolved session alias '+alias)

  const spoken = text=>text.normalize('NFKC').replaceAll('青羽','あおばね').replace(/[、。！？!?…「」\s]/g,'')
  const examples = new Map()
  for (const scene of scenes) {
    const ref = scene.audioRef ?? scene.ref
    const audio = lessonAudio[ref]
    if (!audio) throw Error('Missing scene recordings '+ref)
    const {phrase,listen,answer,reply,last,alt,cards,sessionId} = scene
    const parts = {phrase,listen:listen.jp,answer,reply,last}
    cards.forEach((card,i)=>parts['card'+i]=card[1])
    if (alt) Object.assign(parts,{'alt.reply':alt.reply,'alt.last':alt.last})
    for (const [slot,text] of Object.entries(parts)) {
      const clip = audio[slot]
      if (!recordings[clip] || spoken(recordings[clip].text)!==spoken(text))
        throw Error('Wrong recording for '+sessionId+' '+slot)
      if (!slot.startsWith('card')) GuideData.checkLine(sessionId,clip)
    }
    lessonAudio[scene.ref] = audio
    pilotTopics[scene.ref] = scene.topics ?? pilotTopics[ref] ?? foundationTopics[scene.moduleId]
    const key = scene.moduleId+'-'+scene.ep
    if (!examples.has(key) && scene.phrase===courseMap.episodes.get(scene.episodeId).example)
      examples.set(key,audio.phrase)
  }

  const pairs = {...coreWays,...advancedWays,...fandomWays,...snowWays,...loveWays,...moreWays}
  const entries = new Map()
  function add(key, ref, title, text, gloss, pair, clip) {
    const [styles, here, other, alternate, note, altKana, kana] = pair
    const {track,band} = courseMap.byId.get(ref)
    const options = [
      {style:styles[0], audience:here, text, reading:kana, clip},
      {style:styles[1], audience:other, text:alternate, reading:altKana}
    ]
    entries.set(key, {key,ref,title,gloss,note,track,band,options})
  }
  for (const m of curriculum) {
    m.episodes.forEach((e,i) => {
      const key = m.id+'-'+(i+1)
      add(key,m.id,e.title,e.example,e.gloss,pairs[m.id][i],examples.get(key))
    })
  }
  // Ren’s name is written in hiragana for the first curriculum example.
  entries.get('B01-1').options[0].clip = 'intro-0'
  // A third audience makes sense for an interview, but would be unusual in the club.
  const fan = entries.get('FB02-2')
  fan.options.push({style:'r',audience:'Invited guest at a screening',text:'何話までご覧になりましたか。',reading:'なんわ まで ごらん に なりました か。'})
  fan.note += ' ご覧になる honours the guest who watched. For your own viewing, use 見ました.'
  const bus = scenes[byKey.get('B01').index]
  add('bus','B01',bus.title,bus.phrase,bus.meaning,
    ['pc','Driver at the station','Friend beside you','ねえ、これ青羽行き？','すみません gets the driver’s attention. A friend can follow your glance and これ.',
     'ねえ、これ あおばねゆき？','すみません。あおばねゆき です か。'],lessonAudio.B01.phrase)
  function pilotKey(s) { return s.way ?? (s.ref==='B01' ? 'bus' : s.moduleId+'-'+s.ep) }

  for (const chapter of chapters) {
    const [index,pair] = storyWays[chapter.id]
    const [who,text,en] = chapter.lines[index]
    const clip = Object.keys(recordings).find(k=>recordings[k].text===text && cast[recordings[k].speaker].name===who)
    add('story-'+chapter.id,chapter.id,courseMap.byId.get(chapter.id).module.title,text,en,pair,clip)
  }
  const desk = [
    ['greet','intro-0','Hello. I’m Ren.','ph','New passenger','Visiting delegation','こんにちは。レンと申します。','です suits a first meeting at the station. と申します gives a more formal introduction.','こんにちは。れん と もうします。','こんにちは。れん です。'],
    ['name','intro-11','And your name?','ph','Passenger at the desk','Guest on a business call','お名前を伺ってもよろしいですか。','The desk gives お名前は？ a clear context. With a caller, 伺う presents your request humbly.','おなまえ を うかがって も よろしい です か。','おなまえ は？'],
    ['ren','intro-6','I’m Ren.','ph','Passenger arriving in town','Hosts at a reception','レンと申します。','Keep both beats of レン in either introduction. Use 申します when giving your own name formally.','れん と もうします。','れん です。'],
    ['hello','intro-10','Hello.','pc','New arrival','Close friend at the café','やっほー！','A cheerful やっほー fits a reunion with a friend. Start with こんにちは when you meet the staff.','やっほー！','こんにちは。'],
    ['confirm','intro-14','Are you Ren?','pc','Someone at the station','Online friend you know well','レン？','When meeting someone in person for the first time, さんですか makes a gentle check.','れん？','れん さん です か。'],
    ['repeat','intro-12','Sorry. Could you say that again?','pc','Station worker','Friend on the platform','ごめん、もう一回言って。','The apology changes too. Try ごめん with a friend and すみません at the desk.','ごめん、もう いっかい いって。','すみません。もう いちど おねがいします。'],
    ['yes','intro-15','Yes, that’s right.','pc','Someone checking a name','Friend checking a name','うん、そうだよ。','はい confirms the name here. Mid-story, the same はい can just show that you’re listening.','うん、そう だ よ。','はい、そう です。'],
    ['who','intro-17','Which person is Ren?','rc','Staff at the desk','Friend looking at a photo','レンってどの人？','どなた asks about a person respectfully. Friends going through photos might ask どの人？','れん って どの ひと？','れん さん は どなた です か。'],
    ['thanks','B01-last','Thank you.','pc','Passenger at the desk','Friend handing you a badge','ありがとう。','Listen for ございます after ありがとう. Even with a friend, keeping it can give a thank-you extra weight.','ありがとう。','ありがとう ございます。']
  ]
  for (const [key,clip,gloss,...pair] of desk)
    add(key,'B01','At the station',recordings[clip].text,gloss,pair,clip)
  // A sound drill has no politeness level. Use Ren’s introduction for transfer.
  const arrivalsKeys = arrivals.map(s=>s.way)
  const renLesson = stationAudio.find(a=>a.sessionId===courseMap.aliases['lesson:meet-ren'])
  if (!renLesson) throw Error('Missing introductory lesson')
  const podcastKeys = renLesson.ways

  function checkLinks(id,topics,way) {
    if (!topics?.length || topics.some(topic=>!sheets.has(topic)))
      throw Error('Unknown foundation topic for '+id)
    if (!entries.has(way)) throw Error('Unknown Way for '+id)
  }
  for (const scene of scenes) checkLinks(scene.sessionId,pilotTopics[scene.ref],pilotKey(scene))
  for (const row of arrivals) {
    checkLinks(row.sessionId,row.topics,row.way)
    for (const line of row.lines) {
      GuideData.checkLine(row.sessionId,line.clip,line.ja)
      if (recordings[line.clip]?.speaker!==line.speaker)
        throw Error('Wrong speaker for '+row.sessionId+' '+line.clip)
    }
  }
  const audioLessons = buildAudioLessons(pilotKey,byKey)
  const withAudio = new Set()
  for (const lesson of audioLessons.values()) {
    const owner = byKey.get(lesson.practice)
    if (!owner || courseMap.aliases['lesson:'+lesson.id]!==owner.id ||
        (!lesson.short && lesson.sessionId!==owner.id) ||
        tracks[courseMap.byId.get(owner.moduleId).track].id!==lesson.track)
      throw Error('Wrong session for audio lesson '+lesson.id)
    if (withAudio.has(owner.id)) throw Error('Duplicate lesson for '+owner.id)
    lesson.topics.forEach((topics,i)=>checkLinks(owner.id,topics,lesson.ways[i]))
    withAudio.add(owner.id)
  }
  // Historical slugs remain usable after a rename if their session still
  // has a published recording. They must never create a second playlist.
  for (const [alias,owner] of Object.entries(courseMap.aliases))
    if (alias.startsWith('lesson:') && !withAudio.has(owner))
      throw Error('Unresolved lesson alias '+alias)
  // A recorded scene keeps the pilot's native practice. Only full audio
  // lessons and sequences have lazy packages, never the short dialogues.
  const packaged = new Set(stationAudio.map(lesson=>lesson.sessionId))
  for (const row of arrivals) if (row.kind==='sequence') packaged.add(row.sessionId)
  for (const id of Object.keys(sessionRevisions))
    if (!packaged.has(id)) throw Error('Orphaned lesson package '+id)
  for (const id of packaged)
    if (!sessions.get(id)?.packageId) throw Error('Missing lesson package '+id)

  function delivery(track,{scene,examples}) {
    return track.versions?.guided ? examples : track.versions ? scene : 'natural'
  }
  function sequence(session) {
    return SessionPackages.get(session.sessionId).sequence
  }
  return {
    tracks, levels, courseMap, scenes, arrivals, chapters, lessonAudio, recordings, cast,
    foundationTopics, sheets, kanaIds, entries, pilotKey, arrivalsKeys, podcastKeys,
    sessions, audioLessons, renLesson, delivery, sequence, GuideData
  }
})()

// Existing lesson controllers read this name directly.
const {audioLessons} = CourseReader
