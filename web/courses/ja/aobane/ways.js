// Comparison keys follow permanent module IDs and one-based episode numbers.
// A pair describes a single exchange, never an entire character or track.
const Ways = (() => {
  const labels = {
    c:'Casual', p:'Everyday polite', r:'Respectful', h:'Humble',
    f:'Formal', s:'Special context'
  }
  const guides = {c:'speech-endings', p:'politeness', r:'respectful', h:'humble', f:'workplace', s:'character-voice'}
  const {entries,pilotKey,arrivalsKeys,podcastKeys} = CourseReader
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
