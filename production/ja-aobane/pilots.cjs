// The first successful pass through the current pilot screens. These are
// estimates of playable material, independent of the old tile labels (s.min).
// Do not charge for controls, transcript/reading aids alongside playback,
// optional model buttons, retries, alternate branches or the open review deck.
const recordings = require('../../courses/ja/aobane/shared/word-recordings.json')

function reading(id, fields) {
  let enWords = 0, jaChars = 0
  for (const field of fields) {
    const text = field.replace(/<[^>]+>/g, ' ').normalize('NFC')
    // Use script, not spaces, for mixed-language explanations. A timetable
    // with no Latin text counts its digits as part of the Japanese passage.
    const japanese = /[\p{sc=Han}\p{sc=Hiragana}\p{sc=Katakana}ー０-９]/gu
    jaChars += text.match(japanese)?.length ?? 0
    if (/\p{sc=Latin}/u.test(text)) {
      enWords += text.match(/\p{sc=Latin}+(?:['’‑-]\p{sc=Latin}+)*|[0-9]+(?:[:.][0-9]+)*/gu)?.length ?? 0
    } else {
      jaChars += text.match(/[0-9]/g)?.length ?? 0
    }
  }
  return {id,kind:'read',enWords,jaChars}
}

// One successful pass. The second rehearsal, transcript help, repeated takes and
// model playback are optional. Reading an audio transcript is never charged twice.
function measureSequence({steps,ending},{read,play,act}) {
  steps.forEach((q,i)=>{
    const key = 'desk-'+(i+1)
    read(key+'-task', q.title, ...(q.prompts || [q.prompt]), ...(q.slip || []), ...(q.options || []))
    q.clips?.forEach((clip,n)=>play(key+'-line-'+n,clip))
    if (q.options) {
      if (q.clips) act(key+'-listen','listen')
      act(key+'-choice','mcq')
    } else {
      if (q.clips) act(key+'-turns','speak',q.prompts.length)
      else act(key+'-recall','recall')
      act(key+'-check','reflect')
    }
    read(key+'-feedback',q.feedback)
  })
  read('desk-end',ending)
}

module.exports = function pilots({arrivals,scenes,lessonAudio,audioLessons,delivery,sequence,courseMap}) {
  // Select the same takes as the player, without rendering words or slides.
  function performance(track,scene) {
    const mode = delivery(track,{scene,examples:'guided'})
    return track.versions?.[mode] ?? track
  }
  const sessions = []
  const lessons = new Map()
  for (const lesson of audioLessons.values()) {
    if (lessons.has(lesson.practice)) throw Error('Choose one default playlist for '+lesson.practice)
    lessons.set(lesson.practice,lesson)
  }
  function session(id,{sessionId,episodeId,title}) {
    const canonicalId = sessionId ?? courseMap.aliases['session:'+id]
    const episode = courseMap.sessions.get(canonicalId)
    if (!episode || episodeId && episode!==episodeId) throw Error('Unknown or misplaced session '+id)
    const activities = []
    const lesson = lessons.get(id)
    let notes = 'Practice only. No audio lesson or Clear replay credited.'
    if (lesson) {
      if (lesson.sessionId && lesson.sessionId!==canonicalId) throw Error('Wrong playlist owner '+id)
      lessons.delete(id)
      const chapters = lesson.chapters.map(t=>performance(t,'natural'))
      for (const [i,track] of chapters.entries()) {
        activities.push({id:'chapter-'+(i+1),kind:'audio',source:lesson.path+track.file,
          ms:Math.round(track.duration*1000)})
      }
      // Keep the natural replay in the complete lesson. Add only the separate
      // Clear dialogue. The embedded speaking windows already run on this clock.
      if (lesson.chapters[lesson.replay]?.versions?.clear) {
        const clear = performance(lesson.chapters[lesson.replay],'clear')
        activities.push({id:'clear-replay',kind:'clear',source:lesson.path+clear.file,
          ms:Math.round(clear.duration*1000)})
        notes = 'Natural scene and Guided examples, including the final natural replay. One additional Clear replay. Embedded answer windows count only inside the audio.'
      } else {
        notes = 'One playlist pass. No separate Clear recording available. Reused clips count again only for distinct exercises on a new screen.'
      }
    }
    sessions.push({id,canonicalId,episode,title,activities,notes})
    function read(id,...fields) { activities.push(reading(id,fields)) }
    function act(id,kind,count=1) { activities.push({id,kind,count}) }
    function play(id,clip) {
      const source = 'audio/'+clip+'.mp3'
      const ms = recordings[source]?.ms
      if (!ms) throw Error('Missing measured exercise clip '+source)
      activities.push({id,kind:'clip',source,ms})
    }
    return {read,act,play}
  }

  // The original station activities include some bespoke on-screen instructions.
  // Match them by their permanent keys, independent of position and episode.
  for (const s of arrivals) {
    const {read,act,play} = session(s.id,s)
    if (s.kind==='sequence') {
      measureSequence(sequence(s),{read,act,play})
      continue
    }
    if (s.kind!=='station') throw Error('Unsupported practice kind '+s.id)
    const hear = (id,i)=>play(id,s.lines[i].clip)
    const vowels = s.id==='B01-02'
    if (s.id==='B01-08') {
      // Only Haru's greeting is presented here. The coach and script open on demand.
      read('intro','Haru has just arrived. Hear his greeting and answer with your own name before opening the script.')
      hear('greeting',0)
      act('introduce-yourself','speak')
    } else {
      read('intro',s.goal,s.coach)
      // One guided listen per discovery example. A beat tile can play the
      // same recording, so playing the whole bank again earns no extra time.
      s.lines.forEach((line,i)=>hear('discover-'+(i+1),i))
      if (vowels) {
        read('vowel-instruction','Use the speaker to hear Ren. Tap a vowel for a pronunciation tip.')
      } else if (s.id==='B01-05') {
        read('badge-instruction','Read each name, then check the printed badge.',...s.pattern)
      } else if (s.pattern?.length) {
        const names = s.id==='B01-03'
        read('beat-instruction',names ? 'Give each name two taps. You’ll hear the speaker after the second beat.' : 'Tap each tile as you say it.')
        act('beat-sequence','recall',names ? 2 : 1)
      }
    }
    read('read-question',s.read.prompt,...s.read.options)
    act('read-choice','mcq')
    read('read-feedback',s.read.why)

    // The five shuffled vowels are five independent questions. Read the
    // unchanged instructions and answer bank once, in deterministic order.
    const bank = vowels ? s.lines.map(l=>l.ja) : s.listen.options
    read('listen-question',s.listen.prompt,...bank)
    const rounds = vowels ? s.lines.map((_,i)=>i) : [s.listen.line]
    if (s.id==='B01-06') {
      read('noise-instruction','Try the clean clip first. Then listen again at the bus stop.')
      hear('clean-reference',s.listen.line)
    }
    for (const line of rounds) {
      const key = 'listen-'+(line+1)
      hear(key+'-clip',line)
      act(key+'-process','listen')
      act(key+'-choice','mcq')
      read(key+'-feedback',line===s.listen.line ? s.listen.why :
        'Say '+s.lines[line].ja+' in one beat, then listen again to compare.')
    }
    read('speaking-prompt',s.speak.prompt)
    switch (s.id) {
      case 'B01-01':
        hear('name-question',1)
        act('give-name','speak')
        break
      case 'B01-02':
        // Two short runs, then a single え. These are not eleven open answers.
        act('vowel-sequences','recall',3)
        break
      case 'B01-03':
        act('introduce-ren','speak')
        break
      case 'B01-04':
        hear('emi-greeting',0)
        act('greet-emi','speak')
        break
      case 'B01-05':
        act('ask-name','speak')
        hear('confirmation',1)
        break
      case 'B01-06':
        hear('noisy-introduction',0)
        act('request-repeat','speak')
        hear('short-reply',2)
        act('recall-name','recall')
        break
      case 'B01-07':
        read('desk','Ask for a name. Listen and hand over a badge.')
        act('desk-question','speak')
        hear('visitor',1)
        read('badges','レン','ハル','エミ')
        act('identify-badge','listen')
        act('choose-badge','mcq')
        read('visitor-instruction','Listen and answer with your name.')
        hear('desk-clip',0)
        act('visitor-reply','speak')
        break
      case 'B01-08':
        hear('haru-greeting',0)
        act('greet-haru','speak')
        hear('haru-question',1)
        act('introduce-ren','speak')
        read('last-sound','What vowel starts Emi’s name? Say it first.')
        act('recall-vowel','recall')
        hear('check-vowel',4)
        break
      default:
        // One reply to the authored prompt. The model button is optional.
        act('spoken-reply','speak')
    }
    read('check',s.speak.check)
    act('self-assess','reflect')
  }

  for (const s of scenes) {
    const {read,act,play} = session(s.ref,s)
    const clips = lessonAudio[s.ref]
    if (!clips) throw Error('Missing scene audio '+s.ref)
    read('intro',s.about,s.notice)
    play('example',clips.phrase)
    for (const step of ['read','listen']) {
      const q = s[step]
      read(step+'-question',q.q,q.context,q.text ?? '',...q.opts)
      if (step==='listen') {
        play('listen-clip',clips.listen)
        act('listen-process','listen')
      }
      act(step+'-choice','mcq')
      read(step+'-feedback',q.explain)
    }
    read('first-prompt',s.speak)
    act('first-turn','speak')
    play('partner',clips.reply)
    read('second-prompt',s.follow)
    act('second-turn','speak')
    // The comparison is printed after responding. The optional Listen button
    // and the first turn's hidden model add no playback on this route.
    read('comparison',s.last,s.lastEn,...s.criteria)
    act('self-assess','reflect')
  }
  if (lessons.size) throw Error('Unmatched audio lessons for '+[...lessons.keys()].join(', '))
  return sessions
}
