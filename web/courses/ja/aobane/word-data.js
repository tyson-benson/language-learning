// Only course content lives here. The same line can appear in a podcast,
// an exercise or both. Its recording key identifies a particular performance.
const GuideData = (() => {
  const entry = (text, role, kana, roman, meaning, usage, note) =>
    ({text, role, kana, roman, meaning, usage, note})
  const words = {
    hello: entry('こんにちは','phrase','こんにちは','konnichiwa','Hello · Good afternoon',
      'A daytime greeting. Use it with someone you know or someone you’ve just met.',
      'Write は at the end and pronounce it wa. In はな (flower), the same kana sounds like ha.'),
    ren: entry('レン','name','れん','ren','Ren · a given name',
      'When introducing yourself, use just your name with です. Add さん when addressing someone politely.',
      'Give レ and ン one beat each. れん is the same name in hiragana.'),
    emi: entry('えみ','name','えみ','emi','Emi · a given name',
      'Emi introduces herself using her name followed by です.',
      'The katakana spelling エミ sounds the same.'),
    desu: entry('です','grammar','です','desu','Am · is · are',
      'A polite ending. After a name it can introduce the speaker. English supplies “I” when the speaker is understood.',
      'The final u is often very light. In a casual introduction you may hear just the name.'),
    prefix: entry('お','grammar','お','o','Respectful prefix',
      'お makes the question about the other person’s name more polite. English supplies “your” from context.',
      'Keep it attached to 名前 when speaking. You can also hear it in お茶 (おちゃ), tea.'),
    name: entry('名前','noun','なまえ','namae','Name',
      'Use 名前 for a person’s name or the name of a thing. When asking someone’s name, add お for courtesy.',
      '名前 is なまえ. Compare 名 in 有名 (ゆうめい, famous) and 前 in 午前 (ごぜん, a.m.).'),
    topic: entry('は','particle','わ','wa','Topic marker · as for',
      'Marks the topic just before it. In お名前は？ the rising pitch turns a short phrase into a question.',
      'Say wa for the particle and ha in はな (flower).'),
    thanks: entry('ありがとう','phrase','ありがとう','arigatō','Thank you · Thanks',
      'Say this on its own to a friend. Add ございます for a more polite thank-you.',
      'Hold the long ō across と and う. The whole expression translates as “Thank you.”'),
    polite: entry('ございます','grammar','ございます','gozaimasu','Polite ending for thanks',
      'Adds courtesy to ありがとう. Both parts together give the English “Thank you.”',
      'This is a polite form of ござる (gozaru). The final u is often faint.'),
    san: entry('さん','grammar','さん','san','Respectful name suffix',
      'Add it to someone else’s name, as in レンさん. Leave it off your own name when you introduce yourself.',
      'The ん gets its own beat.'),
    i: entry('私','pronoun','わたし','watashi','I · me',
      'The viewer says who is speaking. When it’s clear you mean yourself, you can usually leave 私は out.',
      'わたくし (watakushi) is a more formal reading of 私.'),
    two: entry('２話','noun','にわ','niwa','Episode two',
      '話 counts episodes. まで includes episode two in the number watched.',
      '話 here is わ. As a word on its own it can be はなし, a story or conversation.'),
    through: entry('まで','particle','まで','made','Until · through · as far as',
      'Marks the endpoint. The viewer has watched up to and including episode two.',
      'The same particle can mark a time, as in ５時まで (until five).'),
    watched: entry('見ました','verb','みました','mimashita','Watched · saw · looked at',
      'The polite past of 見る (みる, to see or watch). Here the speaker means watching an anime.',
      '見ます (みます) is the polite non-past form. The past ending is ました.'),
    three: entry('３話','noun','さんわ','sanwa','Episode three',
      'The speaker now contrasts the next episode with the ones already watched.',
      'Count the nasal ん as its own beat in さんわ.'),
    yet: entry('まだ','adverb','まだ','mada','Still · yet',
      'まだです is a short way to answer “Not yet.” The viewer leaves the verb “watch” understood.',
      'まだ with an affirmative verb can mean “still”, as in まだ見ています (still watching).'),
    short: entry('です','grammar','です','desu','Polite ending',
      'まだです politely answers “Not yet.” English fills in what hasn’t happened.',
      'The final u often sounds very light.'),
    yes: entry('はい','phrase','はい','hai','Yes · I’m listening',
      'Use はい to agree or confirm. It can also show that you are following along.',
      'Pronounce the は as ha here.'),
    games: entry('ゲーム','noun','ゲーム','gēmu','Game · games',
      'Japanese often leaves the number unstated. Here the topic is games in general.',
      'The long vowel mark ー holds the e for a second beat.'),
    ga: entry('が','particle','が','ga','Subject marker',
      'With 好き, が marks the thing the speaker likes. Here that’s ゲーム.',
      'Say ga directly after the noun.'),
    like: entry('好き','adjective','すき','suki','Liked · fond of',
      'A Japanese な-adjective. English uses the verb “like” in this sentence. The speaker is understood.',
      'Before a noun, add な as in 好きなゲーム (a game you like).'),
    ending: entry('です','grammar','です','desu','Polite ending',
      'Ren ends 好きです politely. There is no separate word for this courtesy in “I like games.”',
      'Keep the final す light.')
  }

  // A plain string is punctuation or wording supplied by the English context.
  // [surface, Japanese token index] makes the same link work in either direction.
  // Negative indices let English-only words follow the voice without inventing a link.
  const intro = (id, name) => ({ja:[id,'desu'], en:['I',["'m",1],' ',[name,0],'.']})
  const hello = {ja:['hello'], en:[['Hello',0],'.']}
  const station = {
    emiHello:hello, renHello:hello, renName:intro('ren','Ren'), emiName:intro('emi','Emi'),
    question:{text:'お名前は？',ja:['prefix','name','topic'], en:[['And',-1],' ',['your',-2],' ',['name',1],'?']},
    thanks:{ja:['thanks','polite'], en:[['Thank you',0],'.']}
  }
  const examples = {
    viewer:{
      title:'Catching up on an anime', ja:['i','topic','two','through','watched','three','topic','yet','short'],
      en:[['I',0],'’ve ',['watched',4],' ',['through',3],' ',['episode two',2],
        '. I haven’t seen ',['episode three',5],' ',['yet',7],'.'],
      cuts:[[25,395],[395,580],[580,875],[875,1095],[1095,1640],[2030,2450],[2450,2620],[2620,2900],[2900,3190]]
    },
    games:{
      title:'Talking about games', ja:['yes','games','ga','like','ending'],
      en:[['Yes',0],', I ',['like',3],' ',['games',1],'.'],
      cuts:[[30,380],[740,1120],[1120,1210],[1210,1445],[1445,1790]]
    }
  }
  // Milliseconds from the matching cue, including a short lead-in. Last point is release.
  const boundaries = {
    natural:{emiHello:[85,825], renHello:[85,665], renName:[85,280,610],
      question:[85,145,505,700], emiName:[85,345,670], thanks:[100,625,1315]},
    clear:{emiHello:[80,1320], renHello:[85,1040], renName:[85,510,845],
      question:[80,200,720,980], emiName:[80,490,985], thanks:[85,865,1640]},
    practice:{emiHello:[80,1710], renHello:[80,1670], renName:[80,620,1040],
      question:[80,235,860,1270], emiName:[80,1015,1560], thanks:[80,1270,2080]},
    english:{emiHello:[130,550],renHello:[120,490],renName:[90,320,710],
      question:[95,380,575,945],emiName:[90,380,780],thanks:[115,620]}
  }
  // Some Sound it out takes include a pause before the second word.
  const releases = {emiName:680,thanks:1030}
  function release(model,take,index,edge) {
    return take === 'practice' && index === 0 ? releases[model] ?? edge : edge
  }

  const lines = new Map()
  function register(id, spec) {
    if (lines.has(id)) throw new Error('Duplicate word guide '+id)
    const ja = spec.ja.map(item=>typeof item==='string' ? words[item] : Array.isArray(item) ? entry(...item) : item)
    const text = spec.text ?? ja.map(w=>w.text).join('')+'。'
    lines.set(id,{...spec,text,ja})
  }

  // These six performances share a clean pronunciation source. An occurrence
  // in a different mix can override the timing without changing the dictionary.
  const replay = pronunciationReplay
  const practice = replay.practice
  for (const [model,spec] of Object.entries(station)) {
    const takes = {}
    for (const [take,table] of Object.entries(boundaries)) {
      const points = table[model]
      takes[take] = points.slice(1).map((end,i)=>[points[i],release(model,take,i,end)])
    }
    const offset = practice.at[replay.models.indexOf(model)]
    register(model,{...spec,takes,beats:meetRenBeats[model],
      audio:{file:replay.path+practice.file+'?v='+practice.audioRevision,offset,cuts:takes.practice}})
  }

  function recording(clip,spec,text=recordings[clip].text) {
    register(clip,{...spec,text,clip,takes:{natural:spec.cuts},
      audio:{file:'audio/'+clip+'.mp3',offset:0,cuts:spec.cuts}})
  }
  const samples = ['viewer','FB01-last']
  recording('FB01-last',examples.games)
  for (const group of [stationWords,dialogueWords,coreTurns,fandomTurns,snowTurns,snowAdvancedTurns,loveTurns,advancedTurns]) {
    for (const [id,spec] of Object.entries(group)) recording(id,spec)
  }

  // The same thank-you is translated more fully in Aki's scene.
  lines.get('B01-last').glosses = {LB01:[['Thank you very much',0],'.']}
  const replies = {...coreReplies,...fandomReplies,...snowReplies,...loveReplies, FB02:examples.viewer}
  // A rehearsal can share an earlier recording. Build its word guide once,
  // using the original scene's furigana even if the rehearsal comes first.
  const guided = new Set()
  const originals = new Set(scenes.map(scene=>scene.ref))
  for (const s of scenes) {
    const ref = s.audioRef ?? s.ref
    if (guided.has(ref) || (ref!==s.ref && originals.has(ref))) continue
    if (!Object.hasOwn(lessonAudio,ref)) throw Error('Missing scene recordings '+ref)
    guided.add(ref)
    const {phrase,listen} = lessonAudio[ref]
    // Retain the authored furigana on just the kanji, including in inflected words.
    const ruby = new Map()
    let pos = 0
    for (const [,base,reading] of s.ruby.matchAll(/<ruby>(.+?)<rt>(.*?)<\/rt><\/ruby>/g)) {
      const start = s.phrase.indexOf(base,pos)
      ruby.set(start,{base,reading})
      pos = start+base.length
    }
    recording(phrase,{...pilotWords[ref],cuts:pilotTimes[ref],ruby},s.phrase)
    recording(listen,replies[ref],s.listen.jp)
  }
  // Keep Ono's sentence timings. Use his clearer が for isolated playback.
  for (const [id,slot] of [[lessonAudio.SB02.phrase,2],[lessonAudio.SI03.phrase,2],
    ['SB02-answer',7],['SI03-answer',2],['SI03-last',11],['SI03-alt-last',9]]) {
    lines.get(id).pronunciations = {[slot]:['audio/SI03-card1.mp3',.906,1.060]}
  }

  // Inline Japanese in host commentary points at a specific recorded token.
  function mention(id,source,i) {
    const {audio,ja} = lines.get(source)
    const word = ja[i]
    register(id,{ja:[word],text:word.text,en:[],audio:{...audio,cuts:[audio.cuts[i]]}})
  }
  mention('san','intro-14',1)
  mention('desu','renName',1)
  mention('donata','intro-17',3)
  mention('kochira','intro-8',0)
  mention('sakuradai','bus-sakura',0)
  mention('hoshikawa','bus-hoshi',0)
  function checkLine(id,clip,text) {
    const line = lines.get(clip)
    if (!line || (text!=null && line.text!==text)) throw Error('Invalid word guide '+clip+' for '+id)
  }
  return {lines,samples,register,recording,checkLine}
})()
