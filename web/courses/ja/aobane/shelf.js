// The shelf is a modal over the current course screen. Never re-render a
// lesson when opening or closing it, including when a quiz is half answered.
const Shelf = (() => {
  const F = Foundations
  const sheet = () => F.sheets.get(topic)
  const chart = () => F.kanaIds.includes(topic)
  const escape = s => String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;')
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
  let dialog, origin, topic, query, selectedGroup, tab, tile, mode, drill, resume, scroll, lastShelfTop
  let lastKana = 'hiragana'
  let comparison, currentPractice, playback = 0
  let progressChanged, reviewChanged
  let view, revision = 0
  const btn = (action, content, extra='') => `<button type="button" data-fd="${action}" ${extra}>${content}</button>`
  function mount() {
    $('sound').insertAdjacentHTML('beforebegin', `<div class="fd-access">
      <button type="button" aria-haspopup="dialog" aria-label="Kana charts" onclick="Shelf.open('kana',this)"><b lang="ja">あ</b> Kana</button>
      <button type="button" aria-haspopup="dialog" aria-label="Foundations" onclick="Shelf.open('topics',this)">${icon('book')}<span>Foundations</span></button>
    </div>`)
    $('sound').setAttribute('aria-label','Audio')
  }
  function classicDialog() {
    dialog = document.createElement('dialog')
    dialog.className = 'fd-shelf'
    dialog.setAttribute('aria-labelledby','fd-title')
    dialog.innerHTML = `<div class="fd-frame">
      <div class="fd-top"><div class="between"><h2 id="fd-title">${icon('book')} Foundations</h2>
      ${btn('close',icon('close'),'class="fd-x" aria-label="Close Foundations"')}</div>
      <div id="fd-tabs" role="group" aria-label="Reference views"></div></div>
      <div id="fd-body" tabindex="-1"></div>
      <div class="fd-foot"><div id="fd-message" role="status" hidden></div>
      ${btn('close','','class="btn" id="fd-return"')}</div></div>`
    document.body.append(dialog)
    dialog.addEventListener('cancel', e => {e.preventDefault(); dismiss()})
    dialog.addEventListener('click', e => {
      if (e.target === dialog) return dismiss()
      const b = e.target.closest('[data-fd]')
      if (b && !b.disabled) act(b)
    })
    dialog.addEventListener('input', e => {
      if (e.target.id !== 'fd-search') return
      query = e.target.value
      $('fd-quick').hidden = !!query.trim()
      $('fd-list').innerHTML = results()
    })
  }

  function open(id, opener) {
    if (dialog?.open) return navigate(id)
    comparison = null
    currentPractice = null
    query = ''
    selectedGroup = -1
    lastShelfTop = 0
    progressChanged = reviewChanged = false
    tab = 'basic'
    tile = null
    const pod = lessonDeck
    const reader = !!$('playlines') && storyPlaying
    const sceneAt = storyCursor
    const autoplay = pod?.playing
    resume = () => {
      if (autoplay && pod === lessonDeck) pod.play()
      else if (reader && $('playlines')) playLines(sceneAt)
    }
    if (pod) pod.pause()
    if (reader) stopLines()
    stopAudio()
    setStationNoise(false)
    const context = currentAudioLesson?.title || main.querySelector('.arrival h1, .lessonbar h2, .reader h1')?.textContent
    const label = context || ({learn:'lessons',curriculum:'curriculum',review:'review',progress:'progress'})[page]
    const playing = !!(autoplay || reader)
    const bookmark = pod ? $('pod-index').textContent.split(' of ')[0] + ' · ' + $('pod-elapsed').textContent : ''
    if (studioView?.enabled) {
      view = studioView.openShelfDialog({
        opener,label,playing,bookmark,close:dismiss,navigate,action:act,
        search(value) { query = value; update() },
        load:studioView.openShelf,refresh:paint
      })
      dialog = view.dialog
    } else {
      classicDialog()
      origin = opener
      scroll = window.scrollY
      $('fd-return').innerHTML = (playing ? icon('play') + ' Resume ' : '<span aria-hidden="true">←</span> Back to ') +
        escape(label) + (bookmark ? `<small>${escape(bookmark)}</small>` : '')
      document.documentElement.classList.add('fd-open')
      dialog.showModal()
    }
    navigate(id === 'kana' ? lastKana : id)
    view?.start()
  }
  function dismiss(restore=true) {
    if (!dialog?.open) return
    playback++
    stopAudio()
    if (view) {
      view.destroy(restore)
      view = undefined
    } else {
      dialog.close()
      dialog.remove?.()
      document.documentElement.classList.remove('fd-open')
      if (restore) {
        origin?.focus({preventScroll:true})
        window.scrollTo(0,scroll)
      }
    }
    dialog = undefined
    if (restore) {
      if (page==='progress' && progressChanged) progress()
      if (page==='review' && reviewChanged) review()
      resume()
    }
    origin = resume = null
  }
  function message(text) {
    if (!dialog?.open) return false
    if (view) { view.message(text); return true }
    $('fd-message').textContent = text
    $('fd-message').hidden = !text
    return true
  }
  function navigate(id, view='read') {
    if (dialog.open && $('fd-search')) lastShelfTop = $('fd-body').scrollTop
    topic = id
    if (id.startsWith('ways:')) comparison = Ways.entries.get(id.slice(5))
    mode = view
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
    if (view) view.select(active)
    else {
      $('fd-tabs').hidden = comparing
      $('fd-title').innerHTML = comparing ? icon('talk')+' Ways to say it' : icon('book')+' Foundations'
      dialog.querySelector('.fd-x').setAttribute('aria-label',comparing ? 'Close Ways to say it' : 'Close Foundations')
      $('fd-tabs').innerHTML = [['hiragana','Hiragana'],['katakana','Katakana'],['topics','All topics']].map(([id,label]) =>
        btn(id,label,`aria-pressed="${id===active}"`)).join('')
    }
    revision++
    if (!view || view.ready) paint(focus)
  }
  function update() {
    const comparing = topic.startsWith('ways:')
    const content = comparing ? waysPage() : topic==='topics'
      ? {kind:'library',query,quick:links(quick),results:searchResults()}
      : chart() && mode==='read' && !drill ? kanaPage() : lessonPage()
    view.update({revision,back:!!comparison && !comparing,content})
  }
  function paint(focus) {
    if (view) {
      update()
      return view.focus(focus,topic === 'topics' ? lastShelfTop : 0,!!drill?.show)
    }
    const body = $('fd-body')
    const comparing = topic.startsWith('ways:')
    const back = comparison && !comparing ? btn('back-ways','Return to Ways to say it','class="link ways-back"') : ''
    body.innerHTML = back + (comparing ? waysPanel() : topic === 'topics' ? library() : drill ? exercise() :
      chart() && mode==='read' ? kanaChart() : lesson())
    body.scrollTop = topic === 'topics' ? lastShelfTop : 0
    const target = focus && dialog.querySelector(focus)
    const focusTarget = target || body
    focusTarget.focus({preventScroll:true})
    if (drill?.show) {
      const rates = body.querySelector('.fd-rates')
      if (rates && rates.getBoundingClientRect().bottom > body.getBoundingClientRect().bottom)
        body.querySelector('.fd-task .fd-example')?.scrollIntoView({block:'start'})
    }
  }

  function library() {
    return `<div class="fd-library"><h3>Explore Japanese</h3>
      <label class="fd-search"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><circle cx="10" cy="10" r="7"/><path d="m15 15 6 6"/></svg>
      <input type="search" id="fd-search" value="${escape(query)}" aria-label="Find a topic or word" placeholder="Find a topic or word" autocomplete="off"></label>
      <div id="fd-quick" ${query.trim() ? 'hidden' : ''}>${F.links(quick,false)}</div>
      <div id="fd-list">${results()}</div></div>`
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
  function results() {
    const result = searchResults()
    const entry = item => btn('open',`<span>${escape(item.title)}<small>${escape(item.detail)}</small></span>${icon('chev')}`,
      `class="fd-entry" data-id="${item.id}" data-match="${item.match}"`)
    if (result.matches) return `<p class="small" role="status">${result.status}</p>` + result.matches.map(entry).join('')
    return result.groups.map(({title,seal,count,items},i)=>
      `<div class="fd-group">${btn('group',`<span class="fd-seal" lang="ja">${seal}</span><span>${title}<small>${count} topics</small></span>${icon('chev')}`,
        `data-i="${i}" aria-expanded="${!!items}"`)}
      ${items ? items.map(entry).join('') : ''}</div>`
    ).join('')
  }
  function selectKana(index) {
    tile = index
    if (view) update()
    else {
      dialog.querySelector('.fd-kana [aria-pressed=true]')?.setAttribute('aria-pressed','false')
      dialog.querySelector(`[data-fd="kana"][data-row="${index}"]`).setAttribute('aria-pressed','true')
      $('fd-tile').innerHTML=tileInfo()
    }
    dialog.querySelector('.fd-kana [aria-pressed=true]')?.scrollIntoView({block:'nearest'})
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
    if (index >= 0) {
      const word = dialog.querySelectorAll('.fd-word')[index]
      word.classList.add('fd-match')
      word.scrollIntoView({block:'nearest'})
    }
  }
  function saveLabel(row) {
    return '<span class="fd-save-label">'+(F.alreadySaved(row)?'In review':'Add to review')+'</span>'
  }
  function saved(row) {
    const added = F.alreadySaved(row)
    return btn('save',icon(added ? 'check' : 'plus'),
      `class="fd-save" data-row="${rowIndex(row)}" aria-label="${added?'In review':'Add to review'} · ${escape(row[0])}" ${added?'disabled':''}`)
  }
  function rowIndex(row) { return sheet().rows.indexOf(row) }
  function at(n) { return n < 0 ? sheet().example : sheet().rows[n] }
  function listenButton(row, label = '') {
    return btn('hear', icon('audio') + label,`class="fd-hear" data-row="${rowIndex(row)}" aria-label="Listen to ${escape(row[0])}"`)
  }
  function reading(row) {
    return `<strong lang="ja">${escape(row[0])}</strong>` +
      (row[0] === row[1] ? '' : `<span lang="ja">${escape(row[1])}</span>`) +
      (!db.hideRoman && !chart() ? `<small>${escape(F.roman(row))}</small>` : '')
  }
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
  function kanaChart() {
    const page = kanaPage()
    const table = page.cells.map(cell=>{
      if (!cell) return '<span aria-hidden="true"></span>'
      const {symbol,partner,index,roman} = cell
      return btn('kana',`<span lang="ja">${symbol}${page.both ? '<i>'+partner+'</i>' : ''}</span>${page.roman?'<small>'+roman+'</small>':''}`,
        `aria-label="${symbol} · ${roman}" aria-pressed="${tile===index}" data-row="${index}"`)
    }).join('')
    return `<div class="fd-chart">
      <div class="fd-controls" role="group" aria-label="Sound groups">${page.groups.map(c=>
        btn('chart',c.title,`data-id="${c.id}" aria-pressed="${c.id===tab}"`)).join('')}</div>
      <div class="fd-opts">${btn('roman','Rōmaji',`aria-pressed="${page.roman}"`)}
      ${tab==='loan'?'':btn('pair','Pair scripts',`aria-pressed="${page.both}"`)}
      ${btn('practice','Practise '+icon('chev'),'class="link"')}</div>
      <div class="fd-kana ${tab}${page.both?' paired':''}${page.roman?'':' plain'}" role="group" aria-label="${page.label}">${table}</div>
      <div id="fd-tile">${tileInfo()}</div>
      <p class="fd-hint">${page.hint}</p>
      ${F.links(page.related.map(item=>item.id))}
    </div>`
  }
  function tileInfo() {
    if (tile === null) return '<p class="fd-tap">' + icon('audio') + ' Tap a kana to hear it.</p>'
    const row = at(tile)
    return `<div class="fd-pick">${listenButton(row)}<b lang="ja">${row[0]}</b> ${escape(row[2])}${saveLabel(row)}${saved(row)}</div>`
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
      ...page,screen:'sheet',rows:s.rows.map(row=>({...word(row),colour:swatchColour(row)}))
    }
    return {
      ...page,screen:'guide',intro:s.intro,point:s.point,example:word(s.example),tip:s.tip,
      cue:topicCue(),count:s.rows.length,related:links(relatedTopics())
    }
  }

  function modes() {
    return `<div class="fd-controls" role="group" aria-label="Topic view">${topicViews().map(({id,label,active})=>
      btn('view',label,`data-id="${id}" aria-pressed="${active}"`)).join('')}</div>`
  }
  function heading() {
    return `<div class="fd-heading"><div class="label">${F.groups[sheet().group]}</div><h3>${sheet().title}</h3></div>` + modes()
  }
  function swatch(row) {
    const colour = swatchColour(row)
    if (!colour) return ''
    return `<i class="fd-swatch" style="background:${colour}" aria-hidden="true"></i>`
  }
  function listeningPause() {
    const cue = topicCue()
    if (!cue) return ''
    return `<section class="fd-pause">
      <div class="between"><h4>Listen in context</h4>${btn('cue',icon('audio')+' Listen','class="link"')}</div>
      <p>${escape(cue.question)}</p>
      <details><summary>Read the line and explanation</summary>
        <p lang="ja" class="jp">${escape(cue.line)}</p><p>${escape(cue.detail)}</p>
      </details>
    </section>`
  }
  function lesson() {
    const s = sheet()
    if (mode === 'practice') return chooseSkill()
    const related = relatedTopics()
    const roman = btn('roman','Rōmaji',`aria-pressed="${!db.hideRoman}"`)
    if (mode === 'sheet') return heading() + `
      <div class="fd-opts"><span>${s.rows.length} entries</span>${roman}</div>
      <div class="fd-rows">${s.rows.map(row=>`<div class="fd-word">
      ${listenButton(row)}<div class="fd-definition">${swatch(row)}<div>${reading(row)}</div><p>${escape(row[2])}</p></div>${saved(row)}</div>`).join('')}</div>
      <p class="fd-hint">Tap the speaker to listen or + to add an entry to Review.</p>
      ${btn('practice','Practise this topic','class="btn fd-wide"')}`
    return heading() + `
      <div class="fd-guide"><p class="fd-intro">${escape(s.intro)}</p><p>${escape(s.point)}</p>
      <div class="fd-example"><div class="between"><span class="label">In Aobane</span>${listenButton(s.example)}</div>
        ${reading(s.example)}<p>${escape(s.example[2])}</p>
        <div class="fd-opts">${roman}${saveLabel(s.example)}${saved(s.example)}</div>
      </div>
      <p class="fd-tip">${escape(s.tip)}</p>
      ${listeningPause()}
      ${btn('view','Open cheat sheet · '+s.rows.length+' entries '+icon('chev'),'data-id="sheet" class="btn fd-wide"')}
      <div class="fd-related">Related topics${F.links(related)}</div></div>`
  }
  function chooseSkill() {
    return heading() + `<div class="fd-guide"><p>Pick a skill for a five-item self-check.</p>${topicSkills().map(({label,description},i)=>
      btn('start',`<span>${label}<small>${description}</small></span>${icon('chev')}`,`data-i="${i}" class="fd-entry"`)
    ).join('')}<p class="fd-hint">Audio uses the lesson cast where available and your device’s Japanese voice for other entries.</p></div>`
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
  function exercise() {
    const {rows,index,show,skill,n} = drill
    if (index===rows.length) return heading()+`
      <div class="fd-guide"><h3>${n} of ${rows.length} recalled</h3>
      <p>Saved to your ${F.skills[skill].toLowerCase()} progress. Keep any tricky items in Review for later.</p>
      ${rows.map(row=>`<div class="fd-word">${listenButton(row)}<div>${reading(row)}<p>${escape(row[2])}</p></div>${saved(row)}</div>`).join('')}
      ${btn('again','Another five','class="btn fd-wide"')} ${btn('practice','Choose a skill','class="link fd-wide"')}</div>`
    const row = rows[index]
    const {label,task,prompt,text} = drillPrompt()
    const content = prompt==='read' ? `<span lang="ja">${escape(text)}</span>` :
      prompt==='listen' ? btn('sound',icon('audio')+' Listen','class="btn"') : escape(text)
    return heading()+`<div class="fd-task">
      <span class="label">${label}</span>
      <p>${task}</p><div class="fd-prompt">${content}</div>
      ${show ? `<div class="fd-example">${reading(row)}<p>${escape(row[2])}</p>
      <div class="fd-opts">${listenButton(row)}${saveLabel(row)}${saved(row)}</div></div>
      <p>Did you recall it on your own?</p><div class="fd-rates">${btn('miss','Not yet','class="btn outline"')}${btn('hit','Got it','class="btn"')}</div>`
      : btn('reveal','Reveal answer','class="btn fd-wide"')}</div>`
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

  function wayRow({text,reading,roman,audience,style,label,saved,index}) {
    const extra = `data-i="${index}"`
    return `<section class="way-line">
      <div class="way-context"><b>${escape(audience)}</b><span class="ways-badge ways-${style}">${label}</span></div>
      <p class="jp" lang="ja">${escape(text)}</p>
      ${reading?`<p class="way-sound" lang="ja">${escape(reading)}</p>`:''}
      ${roman?`<p class="way-roman">${escape(roman)}</p>`:''}
      <div class="way-buttons">
      ${btn('way-hear',icon('audio')+' Listen',extra+` aria-label="Listen · ${escape(audience)}"`)}
      ${btn('way-slow','Slow',extra+` aria-label="Slow · ${escape(audience)}"`)}
      ${btn('way-save',icon(saved?'check':'plus')+(saved?'In review':'Review'),extra+` aria-label="${saved?'In review':'Add to review'} · ${escape(audience)}" ${saved?'disabled':''}`)}
      </div></section>`
  }
  function waysPanel() {
    const {ref,title,gloss,modes,active,panel} = waysPage()
    const head = `<div class="fd-heading"><div class="label">${ref} · ${escape(title)}</div><h3>${escape(gloss)}</h3></div>
      <div class="fd-controls" role="group" aria-label="Ways to say it">${modes.map(([id,name])=>
        btn('way-mode',name,`data-id="${id}" aria-pressed="${id===active}"`)).join('')}</div>`
    if (panel.view!=='compare') return head+wayExercise(panel)
    return head+`<div class="fd-opts way-controls">
      ${btn('way-all',icon('audio')+' Compare aloud','class="link"')}
      ${panel.roman!==undefined?btn('way-roman','Rōmaji',`aria-pressed="${panel.roman}"`):''}
      </div>
      ${panel.versions.map(wayRow).join('')}
      <p class="fd-tip"><b>Why it changes</b><br>${escape(panel.detail)}</p>
      <button type="button" class="btn fd-wide" data-fd="way-mode" data-id="say">Change the audience</button>
      <p class="fd-hint">The first line is from the lesson. ${panel.hint}</p>
      ${F.links(panel.related.map(link=>link.id))}`
  }
  function wayExercise(panel) {
    let content
    if (panel.view==='notice') {
      content = `<p>Which situation did we pair with this version?</p>
        ${btn('way-hear',icon('audio')+' Listen',`data-i="${panel.index}" class="btn"`)}
        <details class="way-transcript"><summary>Read the line</summary><p class="jp" lang="ja">${escape(panel.text)}</p></details>
        ${panel.audiences.map((audience,i)=>btn('way-choose',escape(audience),`class="btn outline fd-wide" data-i="${i}"`)).join('')}`
    } else if (panel.view==='say') {
      content = `<p>Change the audience</p><h3>${escape(panel.audience)}</h3><p>Say it aloud in your own words. Which ending would fit?</p>
        ${btn('way-reveal','Show one way to say it','class="btn fd-wide"')}`
    } else {
      const next = panel.feedback
        ? `<p role="status">${panel.feedback}</p>${btn('way-next','Next audience','class="btn fd-wide"')}`
        : `<p>Did your wording suit this listener?</p><div class="fd-rates">${btn('way-miss','Not yet','class="btn outline"')}${btn('way-hit','Yes','class="btn"')}</div>`
      content = wayRow(panel.version)+`<p class="fd-tip">${escape(panel.note)}</p>`+next
    }
    return `<div class="way-exercise">${content}<p class="fd-hint">Recognition and speaking are tracked separately. No microphone needed.</p></div>`
  }
  function waysAction(b) {
    const {fd,id,i} = b.dataset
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
      const source = main.querySelector('[data-review-id="'+card+'"]')
      if (source && !studioView?.visible && !studioView?.reading) {
        source.textContent = 'In review deck'
        source.disabled = true
      }
      if (view) update()
      else {
        b.innerHTML = icon('check')+'In review'
        b.setAttribute('aria-label','In review · '+options[index].audience)
        b.disabled = true
      }
      message('Saved with the audience in your review prompt.')
      return
    }
    if (fd==='way-roman') {
      db.hideRoman = !db.hideRoman
      save()
      return render('[data-fd="way-roman"]')
    }
    if (['way-hear','way-slow','way-all'].includes(fd)) {
      message('')
      const run = ++playback
      const play = n=>{
        if (run!==playback || !dialog.open) return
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
  function act(b) {
    const {fd,id,row,i} = b.dataset
    if (fd==='back-ways') return navigate('ways:'+comparison.key)
    if (fd.startsWith('way-')) return waysAction(b)
    switch (fd) {
      case 'close': return dismiss()
      case 'hiragana': case 'katakana': case 'topics': return navigate(fd)
      case 'related': return navigate(id)
      case 'open': return openResult(id, Number(b.dataset.match))
      case 'view': return navigate(topic,id)
      case 'group':
        selectedGroup = selectedGroup===Number(i) ? -1 : Number(i)
        if (view) update()
        else $('fd-list').innerHTML = results()
        const group = dialog.querySelector(`[data-fd="group"][data-i="${i}"]`)
        group.focus({preventScroll:true})
        group.scrollIntoView({block:'nearest'})
        return
      case 'chart':
        tab = id
        tile = null
        return render(`[data-fd="chart"][data-id="${id}"]`)
      case 'roman': case 'pair': {
        const key = fd==='roman' ? 'hideRoman' : 'pairKana'
        db[key] = !db[key]
        save()
        const top = $('fd-body').scrollTop
        render(`[data-fd="${fd}"]`)
        $('fd-body').scrollTop = top
        return
      }
      case 'kana':
        selectKana(Number(row))
        return speak(at(tile))
      case 'save':
        F.addCard(topic,at(Number(row)))
        reviewChanged=true
        if (view) update()
        else {
          if (b.previousElementSibling?.matches('span.fd-save-label')) b.previousElementSibling.textContent = 'In review'
          b.outerHTML = saved(at(Number(row)))
        }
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
        return render('[data-fd="miss"]')
      case 'miss': case 'hit':
        F.rate(topic,drill.rows[drill.index],drill.skill,fd==='hit')
        progressChanged=true
        if (fd==='hit') drill.n++
        drill.index++
        drill.show=false
        return render()
    }
  }
  return {mount,open,dismiss,message, get isOpen(){return !!dialog?.open}}
})()
