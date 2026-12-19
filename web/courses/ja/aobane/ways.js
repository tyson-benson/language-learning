// Comparison keys follow permanent module IDs and one-based episode numbers.
// A pair describes a single exchange, never an entire character or track.
const Ways = (() => {
  const labels = {
    c:'Casual', p:'Everyday polite', r:'Respectful', h:'Humble',
    f:'Formal', s:'Special context'
  }
  const guides = {c:'speech-endings', p:'politeness', r:'respectful', h:'humble', f:'workplace', s:'character-voice'}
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
      const pilot = scenes.find(s => s.ref===m.id && s.ep===i+1 && s.phrase===e.example)
      add(m.id+'-'+(i+1),m.id,e.title,e.example,e.gloss,pairs[m.id][i],pilot && lessonAudio[m.id].phrase)
    })
  }
  // Ren’s name is written in hiragana for the first curriculum example.
  entries.get('B01-1').options[0].clip = 'intro-0'
  // A third audience makes sense for an interview, but would be unusual in the club.
  const fan = entries.get('FB02-2')
  fan.options.push({style:'r',audience:'Invited guest at a screening',text:'何話までご覧になりましたか。',reading:'なんわ まで ごらん に なりました か。'})
  fan.note += ' ご覧になる honours the guest who watched. For your own viewing, use 見ました.'
  const bus = scenes.find(s=>s.ref==='B01')
  add('bus','B01',bus.title,bus.phrase,bus.meaning,
    ['pc','Driver at the station','Friend beside you','ねえ、これ青羽行き？','すみません gets the driver’s attention. A friend can follow your glance and これ.',
     'ねえ、これ あおばねゆき？','すみません。あおばねゆき です か。'],lessonAudio.B01.phrase)
  function pilotKey(s) { return s.ref==='B01' ? 'bus' : s.ref+'-'+s.ep }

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
  const arrivalsKeys = ['greet','ren','ren','hello','confirm','repeat','name','who','who']
  const podcastKeys = ['greet','hello','thanks','hello','ren','name','ren','thanks']
  function roman(reading) {
    const particles = {'は':'wa','へ':'e','を':'o','こんにちは':'konnichiwa','こんばんは':'konbanwa'}
    return reading.replace(/[ぁ-ゖーァ-ヺ]+/gu,word=>particles[word] || Kana.romaji(word))
      .replaceAll('。','. ').replaceAll('、',', ').replaceAll('？','? ').replaceAll('！','! ').replace(/ +/g,' ').trim()
  }
  function button(key) {
    const {style} = entries.get(key).options[0]
    return `<button type="button" class="ways-open" aria-haspopup="dialog" onclick="Shelf.open('ways:${key}',this)">
      <span class="ways-badge ways-${style}">${labels[style]}</span><span>${icon('talk')} Ways to say it</span></button>`
  }
  function related(entry) {
    const topics = entry.options.map(o=>guides[o.style])
    return [...new Set(['politeness',...topics,...(conversationLinks[entry.ref]||[])])]
  }
  // Share the existing curriculum and reader keys for unchanged source lines.
  function reviewKey(entry,index) {
    if (index===0 && entry.key.startsWith(entry.ref+'-'))
      return 'ex-'+entry.ref+'-'+(Number(entry.key.split('-')[1])-1)
    if (index===0 && entry.key.startsWith('story-'))
      return 'line-'+courseMap.byId.get(entry.ref).chapter+'-'+storyWays[entry.ref][0]
    return 'way:'+entry.key+':'+index
  }
  function card(id) {
    const [,key,i] = id.split(':')
    const {track,ref,band,title,gloss,options,note} = entries.get(key)
    const {audience,style,text,reading,clip} = options[i]
    return {track,ref,level:levels[band],title,prompt:audience+' · '+gloss,text,clip,reading,
      voice:reading?.replaceAll(' ','') || text,style:labels[style],note}
  }
  function rate(key,index,skill,ok) {
    const scores = db.speechPractice ??= {}
    const results = scores[key] ??= {}
    const attempts = results[skill] ??= {}
    attempts[index] = ok
    save()
  }
  function progress(track) {
    const items = Object.entries(db.speechPractice||{}).filter(([key])=>entries.get(key)?.track===track)
    if (!items.length) return ''
    return `<div class="box fd-progress"><h2>Ways to say it</h2>
      <p>Latest self-checks in this track, counted separately for each audience.</p>
      ${[['notice','Recognised the context'],['say','Said it independently']].map(([id,title])=>{
        const answers=items.flatMap(([,item])=>Object.values(item[id]||{}))
        return `<p><b>${title}</b> · ${answers.length ? answers.filter(Boolean).length+' of '+answers.length : 'Not tried yet'}</p>`
      }).join('')}</div>`
  }
  return {entries,labels,button,related,card,reviewKey,roman,pilotKey,arrivalsKeys,podcastKeys,rate,progress}
})()
