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
    save({type:'drill',slot:'way:'+key+':'+index,skillId:skill==='say' ? 'speak' : skill,
      outcome:ok ? 'independent' : 'miss'})
  }
  return {entries,labels,related,card,reviewKey,roman,pilotKey,arrivalsKeys,podcastKeys,rate}
})()
