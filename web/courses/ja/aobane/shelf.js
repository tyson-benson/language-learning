// The shelf is a modal over the current course screen. Never re-render a
// lesson when opening or closing it, including when a quiz is half answered.
const Shelf = (() => {
  const F = Foundations
  const sheet = () => F.sheets.get(topic)
  const chart = () => F.kanaIds.includes(topic)
  const lookup = s => s.normalize('NFKD').replace(/[\u0300-\u036f]/g,'').normalize('NFC').toLowerCase().trim()
  const aliases = {
    fillers:'filler words hesitation pauses あの えーと フィラー つなぎ言葉',
    aizuchi:'aizuchi ai zuchi backchannels active listening noises responses 相槌 相づち あいづち うなずき',
    interjections:'interjection exclamation reaction 感動詞 surprise',
    onomatopoeia:'onomatopoeia onomatopeia オノマトペ おのまとぺ sound effects 擬音語 擬声語 擬態語 giongo giseigo gitaigo rain snow',
    mimetics:'onomatopoeia オノマトペ 擬態語 gitaigo mimetic words texture motion',
    'feelings-sounds':'onomatopoeia オノマトペ 擬情語 emotions sensations mimetics gijogo ドキドキ',
    politeness:'politeness register keigo speech styles 丁寧語 敬語', familiarity:'titles suffixes さん honorifics',
    respectful:'honorifics sonkeigo keigo 尊敬語', humble:'kenjogo keigo 謙譲語', workplace:'business etiquette keigo',
    'character-voice':'anime character dialogue slang commands language',
    numbers:'counting digits', counters:'counting', hours:'clock hours time', duration:'duration time',
    months:'calendar',weekdays:'weekdays calendar', colours:'colors', verbs:'actions', signs:'bus directions',
    desu:'desu introductions', tense:'tense nonpast', scripts:'hiragana katakana kanji', names:'introductions',
    'te-form':'te form', adjectives:'adjectives', adverbs:'adverbs frequency', comparison:'comparisons'
  }
  const entries = [...F.sheets.values()].map(s => ({
    ...s, terms:lookup([s.title, s.id, F.groups[s.group], aliases[s.id] || '', s.intro || ''].join(' ')),
    words:s.rows.map(row => lookup([...row,F.roman(row)].join(' ')))
  }))
  let topic, query, selectedGroup, tab, tile, mode, drill, resume
  let lastKana = 'hiragana'
  let comparison, currentPractice, playback = 0
  let progressChanged, reviewChanged
  let view, revision = 0

  function open(id, opener) {
    if (view?.dialog.open) return navigate(id)
    comparison = null
    currentPractice = null
    query = ''
    selectedGroup = -1
    progressChanged = reviewChanged = false
    tab = 'basic'
    tile = null
    const pod = lessonDeck
    const resumeStory = interruptStory()
    const autoplay = pod?.playing
    resume = () => {
      if (autoplay && pod === lessonDeck) pod.play()
      else resumeStory?.()
    }
    if (pod) pod.pause()
    stopAudio()
    setStationNoise(false)
    const label = ({learn:'lessons',curriculum:'curriculum',review:'review',progress:'progress'})[page]
    view = studioView.openShelfDialog({
      opener,host:main,label,lesson:currentAudioLesson?.title,podcast:!!pod,playing:!!(autoplay || resumeStory),
      close:dismiss,navigate,action:act,
      search(value) { query = value; update() },
      load:studioView.openShelf,refresh:paint
    })
    navigate(id === 'kana' ? lastKana : id)
    view.start()
  }
  function dismiss(restore=true) {
    if (!view?.dialog.open) return
    playback++
    stopAudio()
    view.destroy(restore)
    view = undefined
    if (restore) {
      if (page==='progress' && progressChanged) progress()
      if (page==='review' && reviewChanged) review()
      resume()
    }
    resume = null
  }
  function message(text) {
    if (!view?.dialog.open) return false
    view.message(text)
    return true
  }
  function navigate(id, section='read') {
    topic = id
    if (id.startsWith('ways:')) comparison = Ways.entries.get(id.slice(5))
    mode = section
    drill = null
    if (chart()) {
      lastKana = id
      if (id === 'hiragana' && tab === 'loan') tab = 'basic'
      tile = null
    }
    render()
  }
  function render(focus) {
    playback++
    stopAudio()
    message('')
    const comparing = topic.startsWith('ways:')
    const active = comparing ? 'ways' : chart() ? topic : 'topics'
    view.select(active)
    revision++
    if (view.ready) paint(focus)
  }
  function update() {
    const comparing = topic.startsWith('ways:')
    const content = comparing ? waysPage() : topic==='topics'
      ? {kind:'library',query,quick:links(quick),results:searchResults()}
      : chart() && mode==='read' && !drill ? kanaPage() : lessonPage()
    view.update({revision,back:!!comparison && !comparing,content})
  }
  function paint(focus) {
    update()
    view.focus(focus,topic === 'topics',!!drill?.show)
  }
  function links(ids) {
    return ids.map(id=>({id,title:F.sheets.get(id).title}))
  }
  function word(row) {
    return {
      index:rowIndex(row),jp:row[0],reading:row[1],meaning:row[2],
      roman:db.hideRoman || chart() ? '' : F.roman(row),saved:F.alreadySaved(row)
    }
  }
  const quick = ['politeness','fillers','aizuchi','interjections','onomatopoeia']
  function entryData(s,match=-1) {
    const row = s.rows[match]
    const detail = row ? row[0] + ' · ' + row[2] : s.rows.length + (F.kanaIds.includes(s.id) ? ' sounds' : ' entries')
    return {id:s.id,title:s.title,match,detail}
  }
  function searchResults() {
    const q = lookup(query)
    if (q) {
      const matches = entries.flatMap(s => {
        const i = s.words.findIndex(text=>text.includes(q))
        return s.terms.includes(q) || i >= 0 ? [entryData(s,i)] : []
      })
      const status = matches.length ? matches.length+' matching '+(matches.length===1?'topic':'topics') :
        'No matches. Try another word in English, kana or kanji.'
      return {matches,status}
    }
    return {groups:F.groups.map((title,i)=>{
      const items=entries.filter(s=>s.group===i)
      return {
        title,seal:'あ数時人生家動文話'[i],count:items.length,
        items:selectedGroup===i ? items.map(s=>entryData(s)) : undefined
      }
    })}
  }
  function selectKana(index) {
    tile = index
    update()
    view.revealKana()
  }
  function openResult(id, index) {
    if (F.kanaIds.includes(id)) {
      const match = F.sheets.get(id).rows[index]?.[0]
      tab = Kana.charts.find(c=>c.rows.flat().some(p=>p && (p.k===match || p.h===match)))?.id || 'basic'
      navigate(id)
      if (match) selectKana(index)
      return
    }
    navigate(id,lookup(query) ? 'sheet' : 'read')
    if (index >= 0) view.highlightMatch(index)
  }
  function rowIndex(row) { return sheet().rows.indexOf(row) }
  function at(n) { return n < 0 ? sheet().example : sheet().rows[n] }
  function speak(row) {
    message('')
    playCard(F.voiceFor(row))
  }
  function kanaPage() {
    const isK = topic === 'katakana'
    const current = Kana.charts.find(c=>c.id===tab)
    const cells = current.rows.flat().map(c=>{
      if (!c) return null
      const symbol = isK ? c.k : c.h
      return {symbol,partner:isK ? c.h : c.k,roman:c.r,index:sheet().rows.findIndex(([jp])=>jp===symbol)}
    })
    const hint = {
      basic:'Each row follows a, i, u, e, o. The final ん or ン takes one beat of its own.',
      voiced:'Two strokes change the first sound, as in か → が. A small circle gives the p sound in ぱ.',
      combined:'The smaller second kana joins the first. Say each pair in one beat.',
      loan:'These combinations help write borrowed sounds, as in ティー for tea.'
    }[tab]
    return {
      kind:'kana',tab,label:sheet().title+' · '+current.title,
      groups:Kana.charts.filter(c=>isK||c.id!=='loan').map(({id,title})=>({id,title})),
      both:!!db.pairKana && tab!=='loan',roman:!db.hideRoman,cells,
      selected:tile===null ? undefined : word(at(tile)),hint,related:links(['vowels','beats','small-kana'])
    }
  }
  function topicViews() {
    const list = [['read',chart()?'Chart':'Lesson'],['sheet','Cheat sheet'],['practice','Practise']]
    return list.filter(([id])=>id!=='sheet'||!chart()).map(([id,label])=>({id,label,active:mode===id}))
  }
  function swatchColour([jp]) {
    if (topic !== 'colours') return
    return {赤:'#d32e3f', 青:'#265db5', 白:'#fff', 黒:'#161a22', 黄色:'#ffdc27', 緑:'#008958', 茶色:'#824c2e', 紫:'#8241a5', ピンク:'#ff98bd', オレンジ色:'#ff8a29', 灰色:'#8f959a', 水色:'#9bdffa', 紺色:'#172d59'}[jp]
  }
  function topicCue() {
    const cue = conversationCues[topic]
    if (cue) return {question:cue.question, line:cue.clip ? recordings[cue.clip].text : cue.line, detail:cue.detail}
  }
  function relatedTopics() {
    return F.related[topic] || entries.filter(x=>x.group===sheet().group && x.id!==topic).slice(0,2).map(x=>x.id)
  }
  function topicSkills() {
    const names = chart() ? ['Say the sound','Recall the kana','Say the sound from rōmaji'] :
      ['Read the Japanese and recall the meaning.','Listen and recall the meaning.','Say the Japanese from an English prompt.']
    return F.skills.map((title,i)=>{
      const {count,recalled}=F.results(topic,i)
      const detail = count ? ` · ${recalled}/${count} recalled` : ''
      return {label:title+detail, description:names[i]}
    })
  }
  function drillPrompt() {
    const {rows,index,skill} = drill
    const tasks = chart() ? ['Read this kana aloud.','Picture the kana you hear.','Say the sound, then picture the kana.'] :
      ['What does this mean?','What did you hear?','How would you say this in Japanese?']
    return {
      label:F.skills[skill]+' · '+(index+1)+' of '+rows.length,
      task:tasks[skill], prompt:['read','listen','say'][skill],
      text:skill===1 ? '' : rows[index][skill]
    }
  }
  function lessonPage() {
    const s = sheet()
    const page = {kind:'lesson',group:F.groups[s.group],title:s.title,views:topicViews(),roman:!db.hideRoman}
    if (drill) {
      const {rows,index,skill,show,n} = drill
      if (index===rows.length) return {
        ...page,screen:'summary',recalled:n,skill:F.skills[skill].toLowerCase(),rows:rows.map(row=>word(row))
      }
      return {...page,screen:'question',...drillPrompt(),answer:show ? word(rows[index]) : undefined}
    }
    if (mode==='practice') return {...page,screen:'skills',skills:topicSkills()}
    if (mode==='sheet') return {
      ...page,screen:'sheet',dictionary:canSaveWord(),rows:s.rows.map(row=>({...word(row),colour:swatchColour(row)}))
    }
    return {
      ...page,screen:'guide',intro:s.intro,point:s.point,example:word(s.example),tip:s.tip,
      cue:topicCue(),count:s.rows.length,related:links(relatedTopics())
    }
  }

  function canSaveWord() {
    return !!studioView.saveWord && mode==='sheet' && !drill && !chart()
  }
  function saveWord(index) {
    if (!canSaveWord()) return
    const s = sheet()
    const row = s?.rows[index]
    if (!row) return
    const [text,kana,meaning] = row
    try {
      studioView.saveWord(course.language,{
        word:{text,kana,meaning,roman:F.roman(row),role:'reference',label:s.title,usage:s.point,note:s.tip},
        source:{kind:'reference',course:course.id,reference:s.id,track:'Foundations',title:s.title,
          example:s.example[0],translation:s.example[2]},
        savedAt:Date.now()
      })
      message(text+(progressStore.study?' added to My words.':' saved to My words in this browser.'))
    } catch {
      message('Could not save this word. Check browser storage and try again.')
    }
  }

  function begin(skill) {
    const source = chart() ? Kana.charts.find(c=>c.id===tab).rows.flat().filter(Boolean).map(c=>
      sheet().rows.find(r=>r[0]===(topic==='katakana'?c.k:c.h))) : sheet().rows
    const rows = source.slice()
    for(let i=rows.length-1;i>0;i--) {
      const j = Math.floor(Math.random()*(i+1))
      ;[rows[i],rows[j]]=[rows[j],rows[i]]
    }
    drill = {skill, rows:rows.slice(0,5), index:0, show:false, n:0}
    render()
  }
  function wayKey(index) { return Ways.reviewKey(comparison,index) }
  function wayVersion({audience,style,text,reading},index) {
    return {
      index, audience, style, text, reading, label:Ways.labels[style],
      roman:reading && !db.hideRoman ? Ways.roman(reading) : undefined,
      saved:!!db.cards[wayKey(index)]
    }
  }
  function waysPage() {
    const {ref,title,gloss,note,options,key} = comparison
    const modes = [['compare','Compare'],['notice','Recognise'],['say','Say it']]
    const active = currentPractice?.skill || 'compare'
    const page = {kind:'ways',ref,title,gloss,modes,active}
    if (!currentPractice) {
      const extra = key==='story-LA06' ? ' At Mori’s lodge, よろしいですか genuinely checks a busy owner’s convenience.' :
        options.some(o=>o.style==='s') ? ' Learn to recognise this special use before trying it in conversation.' : ''
      const hint = options[0].clip ? 'Hear the recorded cast first, then your device’s Japanese voice.' :
        'Audio uses your device’s Japanese voice.'
      return {...page,panel:{
        view:'compare',versions:options.map(wayVersion),detail:note+extra,hint,related:links(Ways.related(comparison)),
        roman:options.every(o=>o.reading) ? !db.hideRoman : undefined
      }}
    }
    const {index,revealed,result} = currentPractice
    const item = options[index]
    if (!revealed) {
      return {...page,panel:active==='notice'
        ? {view:'notice',index,text:item.text,audiences:options.map(o=>o.audience)}
        : {view:'say',audience:item.audience}}
    }
    let feedback
    if (result!==undefined) {
      feedback = active==='notice'
        ? result ? 'You recognised the context.' : 'Compare the wording and try again later.'
        : result ? 'You recalled it independently.' : 'Keep practising this version.'
    }
    return {...page,panel:{view:'answer',version:wayVersion(item,index),note,feedback}}
  }

  function waysAction({fd,id,i}) {
    const index = Number(i)
    const {key,options} = comparison
    if (fd==='way-save') {
      const card = wayKey(index)
      if (!db.cards[card]) {
        db.cards[card] = {stage:0,at:0}
        save()
        nav()
        reviewChanged=true
      }
      update()
      message('Saved with the audience in your review prompt.')
      return
    }
    if (fd==='way-roman') {
      db.hideRoman = !db.hideRoman
      save()
      return render({fd})
    }
    if (['way-hear','way-slow','way-all'].includes(fd)) {
      message('')
      const run = ++playback
      const play = n=>{
        if (run!==playback || !view?.dialog.open) return
        const card = Ways.card('way:'+key+':'+n)
        const done = fd==='way-all' && n+1<options.length ? ()=>play(n+1) : undefined
        if (card.clip) playRecorded(card.clip,fd==='way-slow',done)
        else say(card.voice,fd==='way-slow',done)
      }
      return play(fd==='way-all'?0:index)
    }
    if (fd==='way-mode') {
      currentPractice = id==='compare' ? null : {skill:id,index:id==='say'?1:Math.floor(Math.random()*options.length)}
    } else if (fd==='way-next') {
      currentPractice = {skill:currentPractice.skill,index:(currentPractice.index+1)%options.length}
    } else if (fd==='way-reveal') currentPractice.revealed = true
    else {
      if (!currentPractice || currentPractice.result!==undefined) return
      const ok = fd==='way-choose' ? index===currentPractice.index : fd==='way-hit'
      Ways.rate(key,currentPractice.index,currentPractice.skill,ok)
      currentPractice.revealed = true
      currentPractice.result = ok
      progressChanged = true
    }
    render()
  }
  function act(action) {
    const {fd,id,row,i,match} = action
    if (fd==='back-ways') return navigate('ways:'+comparison.key)
    if (fd.startsWith('way-')) return waysAction(action)
    switch (fd) {
      case 'topics': return navigate(fd)
      case 'related': return navigate(id)
      case 'open': return openResult(id, Number(match))
      case 'view': return navigate(topic,id)
      case 'group':
        selectedGroup = selectedGroup===Number(i) ? -1 : Number(i)
        update()
        return view.focusGroup(Number(i))
      case 'chart':
        tab = id
        tile = null
        return render({fd,id})
      case 'roman': case 'pair': {
        const key = fd==='roman' ? 'hideRoman' : 'pairKana'
        db[key] = !db[key]
        save()
        return render({fd})
      }
      case 'kana':
        selectKana(Number(row))
        return speak(at(tile))
      case 'save-word': return saveWord(Number(row))
      case 'save':
        F.addCard(topic,at(Number(row)))
        reviewChanged=true
        update()
        message('Saved to your review deck.')
        return
      case 'hear': return speak(at(Number(row)))
      case 'cue': {
        message('')
        const cue = conversationCues[topic]
        return playCard({clip:cue.clip,voice:cue.reading})
      }
      case 'practice': return navigate(topic,'practice')
      case 'start': return begin(Number(i))
      case 'again': return begin(drill.skill)
      case 'sound': return speak(drill.rows[drill.index])
      case 'reveal':
        drill.show=true
        return render({fd:'miss'})
      case 'miss': case 'hit':
        F.rate(topic,drill.rows[drill.index],drill.skill,fd==='hit')
        progressChanged=true
        if (fd==='hit') drill.n++
        drill.index++
        drill.show=false
        return render()
    }
  }
  return {open,dismiss,message, get isOpen(){return !!view?.dialog.open}}
})()
