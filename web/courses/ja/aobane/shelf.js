// The shelf is a modal over the current course screen. Never re-render a
// lesson when opening or closing it, including when a quiz is half answered.
const Shelf = (() => {
  const F = Foundations
  const sheet = () => F.sheets.get(topic)
  const chart = () => F.kanaIds.includes(topic)
  const escape = s => String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;')
  const lookup = s => s.normalize('NFKD').replace(/[\u0300-\u036f]/g,'').normalize('NFC').toLowerCase().trim()
  const aliases = {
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
  let progressChanged, reviewChanged
  const btn = (action, content, extra='') => `<button type="button" data-fd="${action}" ${extra}>${content}</button>`
  function mount() {
    $('sound').insertAdjacentHTML('beforebegin', `<div class="fd-access">
      <button type="button" aria-haspopup="dialog" aria-label="Kana charts" onclick="Shelf.open('kana',this)"><b lang="ja">あ</b> Kana</button>
      <button type="button" aria-haspopup="dialog" aria-label="Foundations" onclick="Shelf.open('topics',this)">${icon('book')}<span>Foundations</span></button>
    </div>`)
    $('sound').setAttribute('aria-label','Audio')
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
      $('fd-list').innerHTML = results()
    })
  }

  function open(id, opener) {
    if (dialog.open) return navigate(id)
    origin = opener
    scroll = window.scrollY
    query = ''
    selectedGroup = -1
    lastShelfTop = 0
    progressChanged = reviewChanged = false
    tab = 'basic'
    tile = null
    const pod = lessonDeck
    const reader = $('playlines')?.textContent.includes('Stop')
    const sceneAt = storyCursor
    const autoplay = pod?.playing
    resume = () => {
      if (autoplay && pod === lessonDeck) pod.play()
      else if (reader && $('playlines')) playLines(sceneAt)
    }
    if (recorder?.state === 'recording') recorder.stop()
    if (pod) pod.pause()
    if (reader) stopLines()
    stopAudio()
    setStationNoise(false)
    const context = pod ? 'Meet Ren' : main.querySelector('.arrival h1, .lessonbar h2, .reader h1')?.textContent
    const label = context || ({learn:'lessons',curriculum:'curriculum',review:'review',progress:'progress'})[page]
    $('fd-return').innerHTML = (autoplay || reader ? icon('play') + ' Resume ' : '<span aria-hidden="true">←</span> Back to ') +
      escape(label) + (pod ? `<small>${escape($('pod-index').textContent.split(' of ')[0])} · ${$('pod-elapsed').textContent}</small>` : '')
    document.documentElement.classList.add('fd-open')
    dialog.showModal()
    navigate(id === 'kana' ? lastKana : id)
  }
  function dismiss(restore=true) {
    if (!dialog?.open) return
    stopAudio()
    dialog.close()
    document.documentElement.classList.remove('fd-open')
    if (restore) {
      origin?.focus({preventScroll:true})
      if (page==='progress' && progressChanged) progress()
      if (page==='review' && reviewChanged) review()
      window.scrollTo(0,scroll)
      resume()
    }
    origin = resume = null
  }
  function message(text) {
    if (!dialog?.open) return false
    $('fd-message').textContent = text
    $('fd-message').hidden = !text
    return true
  }
  function navigate(id, view='read') {
    if (dialog.open && $('fd-search')) lastShelfTop = $('fd-body').scrollTop
    topic = id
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
    stopAudio()
    message('')
    const active = chart() ? topic : 'topics'
    $('fd-tabs').innerHTML = [['hiragana','Hiragana'],['katakana','Katakana'],['topics','All topics']].map(([id,label]) =>
      btn(id,label,`aria-pressed="${id===active}"`)).join('')
    const body = $('fd-body')
    body.innerHTML = topic === 'topics' ? library() : drill ? exercise() :
      chart() && mode==='read' ? kanaChart() : lesson()
    body.scrollTop = topic === 'topics' ? lastShelfTop : 0
    const target = focus && dialog.querySelector(focus)
    const focusTarget = target || body
    focusTarget.focus({preventScroll:true})
  }

  function library() {
    return `<div class="fd-library"><h3>Explore Japanese</h3>
      <label class="fd-search"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><circle cx="10" cy="10" r="7"/><path d="m15 15 6 6"/></svg>
      <input type="search" id="fd-search" value="${escape(query)}" aria-label="Find a topic or word" placeholder="Find a topic or word" autocomplete="off"></label>
      <div id="fd-list">${results()}</div></div>`
  }
  function entry(s, matched) {
    const detail = matched ? matched[0] + ' · ' + matched[2] : s.rows.length + (F.kanaIds.includes(s.id) ? ' sounds' : ' entries')
    return btn('open', `<span>${escape(s.title)}<small>${escape(detail)}</small></span>${icon('chev')}`,`class="fd-entry" data-id="${s.id}" data-match="${s.rows.indexOf(matched)}"`)
  }
  function openResult(id, index) {
    if (F.kanaIds.includes(id)) {
      const match = F.sheets.get(id).rows[index]?.[0]
      tab = Kana.charts.find(c=>c.rows.flat().some(p=>p && (p.k===match || p.h===match)))?.id || 'basic'
      navigate(id)
      if (match) {
        tile = index
        dialog.querySelector(`[data-fd="kana"][data-row="${index}"]`).setAttribute('aria-pressed','true')
        $('fd-tile').innerHTML=tileInfo()
      }
      return
    }
    navigate(id,lookup(query) ? 'sheet' : 'read')
    if (index >= 0) {
      const word = dialog.querySelectorAll('.fd-word')[index]
      word.classList.add('fd-match')
      word.scrollIntoView({block:'nearest'})
    }
  }
  function results() {
    const q = lookup(query)
    if (q) {
      const matches = entries.flatMap(s => {
        const i = s.words.findIndex(text=>text.includes(q))
        return s.terms.includes(q) || i >= 0 ? [entry(s,s.rows[i])] : []
      })
      return `<p class="small" role="status">${matches.length ? matches.length+' matching '+(matches.length===1?'topic':'topics') : 'No matches. Try another word in English, kana or kanji.'}</p>` + matches.join('')
    }
    return F.groups.map((g, i) => {
      const items = entries.filter(s=>s.group===i)
      return `<div class="fd-group">${btn('group',`<span class="fd-seal" lang="ja">${'あ数時人生家動文'[i]}</span><span>${g}<small>${items.length} topics</small></span>${icon('chev')}`,
        `data-i="${i}" aria-expanded="${selectedGroup===i}"`)}
      ${selectedGroup===i ? items.map(s=>entry(s)).join('') : ''}</div>`
    }).join('')
  }
  function saved(row) {
    const added = F.alreadySaved(row)
    return btn('save',added ? icon('check') : '<span aria-hidden="true">＋</span>',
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
  function kanaChart() {
    const isK = topic === 'katakana'
    const current = Kana.charts.find(c=>c.id===tab)
    const both = db.pairKana && tab !== 'loan'
    const table = current.rows.map(row=>row.map(c=>{
      if (!c) return '<span aria-hidden="true"></span>'
      const symbol = isK ? c.k : c.h
      const partner = isK ? c.h : c.k
      const index = sheet().rows.findIndex(([jp])=>jp===symbol)
      return btn('kana',`<span lang="ja">${symbol}${both ? '<i>'+partner+'</i>' : ''}</span>${db.hideRoman?'':'<small>'+c.r+'</small>'}`,
        `aria-label="${symbol} · ${c.r}" aria-pressed="${tile===index}" data-row="${index}"`)
    }).join('')).join('')
    return `<div class="fd-chart">
      <div class="fd-controls" role="group" aria-label="Sound groups">${Kana.charts.filter(c=>isK||c.id!=='loan').map(c=>
        btn('chart',c.title,`data-id="${c.id}" aria-pressed="${c.id===tab}"`)).join('')}</div>
      <div class="fd-opts">${btn('roman','Rōmaji',`aria-pressed="${!db.hideRoman}"`)}
      ${tab==='loan'?'':btn('pair','Pair scripts',`aria-pressed="${!!both}"`)}
      ${btn('practice','Practise '+icon('chev'),'class="link"')}</div>
      <div class="fd-kana ${current.id}${both?' paired':''}${db.hideRoman?' plain':''}" role="group" aria-label="${sheet().title} · ${current.title}">${table}</div>
      <div id="fd-tile">${tileInfo()}</div>
      <p class="fd-hint">${({
        basic:'Each row follows a, i, u, e, o. The final ん or ン takes one beat of its own.',
        voiced:'Two strokes change the first sound, as in か → が. A small circle gives the p sound in ぱ.',
        combined:'The smaller second kana joins the first. Say each pair in one beat.',
        loan:'These combinations help write borrowed sounds, as in ティー for tea.'
      })[tab]}</p>
      ${F.links(['vowels','beats','small-kana'])}
    </div>`
  }
  function tileInfo() {
    if (tile === null) return '<p class="fd-tap">' + icon('audio') + ' Tap a kana to hear it.</p>'
    const row = at(tile)
    return `<div class="fd-pick">${listenButton(row)}<b lang="ja">${row[0]}</b> ${escape(row[2])}<span>Add to review</span>${saved(row)}</div>`
  }
  function modes() {
    return `<div class="fd-controls" role="group" aria-label="Topic view">${[['read',chart()?'Chart':'Lesson'],['sheet','Cheat sheet'],['practice','Practise']].filter(([id])=>id!=='sheet'||!chart()).map(([id,label]) =>
      btn('view',label,`data-id="${id}" aria-pressed="${mode===id}"`)).join('')}</div>`
  }
  function heading() {
    return `<div class="fd-heading"><div class="label">${F.groups[sheet().group]}</div><h3>${sheet().title}</h3></div>` + modes()
  }
  function swatch([jp]) {
    if (topic !== 'colours') return ''
    const colour = {赤:'#d32e3f', 青:'#265db5', 白:'#fff', 黒:'#161a22', 黄色:'#ffdc27', 緑:'#008958', 茶色:'#824c2e', 紫:'#8241a5', ピンク:'#ff98bd', オレンジ色:'#ff8a29', 灰色:'#8f959a', 水色:'#9bdffa', 紺色:'#172d59'}[jp]
    return `<i class="fd-swatch" style="background:${colour}" aria-hidden="true"></i>`
  }
  function lesson() {
    const s = sheet()
    if (mode === 'practice') return chooseSkill()
    const related = F.related[topic] || entries.filter(x=>x.group===s.group && x.id!==topic).slice(0,2).map(x=>x.id)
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
        <div class="fd-opts">${roman}<span>Add to review</span>${saved(s.example)}</div>
      </div>
      <p class="fd-tip">${escape(s.tip)}</p>
      ${btn('view','Open cheat sheet · '+s.rows.length+' entries '+icon('chev'),'data-id="sheet" class="btn fd-wide"')}
      <div class="fd-related">Related topics${F.links(related)}</div></div>`
  }
  function chooseSkill() {
    const names = chart() ? ['Say the sound','Recall the kana','Say the sound from rōmaji'] :
      ['Read the Japanese and recall the meaning.','Listen and recall the meaning.','Say the Japanese from an English prompt.']
    return heading() + `<div class="fd-guide"><p>Pick a skill for a five-item self-check.</p>${F.skills.map((title,i)=>{
      const {count,recalled}=F.results(topic,i)
      const detail = count ? ` · ${recalled}/${count} recalled` : ''
      return btn('start',`<span>${title}${detail}<small>${names[i]}</small></span>${icon('chev')}`,`data-i="${i}" class="fd-entry"`)
    }).join('')}<p class="fd-hint">Audio uses the lesson cast where available and your device’s Japanese voice for other entries.</p></div>`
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
    const task = chart() ? ['Read this kana aloud.','Picture the kana you hear.','Say the sound, then picture the kana.'] :
      ['What does this mean?','What did you hear?','How would you say this in Japanese?']
    const prompt = [`<span lang="ja">${escape(row[0])}</span>`,btn('sound',icon('audio')+' Listen','class="btn"'),escape(row[2])][skill]
    return heading()+`<div class="fd-task">
      <span class="label">${F.skills[skill]} · ${index+1} of ${rows.length}</span>
      <p>${task[skill]}</p><div class="fd-prompt">${prompt}</div>
      ${show ? `<div class="fd-example">${reading(row)}<p>${escape(row[2])}</p>
      <div class="fd-opts">${listenButton(row)}<span>Add to review</span>${saved(row)}</div></div>
      <p>Did you recall it on your own?</p><div class="fd-rates">${btn('miss','Not yet','class="btn outline"')}${btn('hit','Got it','class="btn"')}</div>`
      : btn('reveal','Reveal answer','class="btn fd-wide"')}</div>`
  }
  function act(b) {
    const {fd,id,row,i} = b.dataset
    switch (fd) {
      case 'close': return dismiss()
      case 'hiragana': case 'katakana': case 'topics': return navigate(fd)
      case 'open': return openResult(id, Number(b.dataset.match))
      case 'view': return navigate(topic,id)
      case 'group':
        selectedGroup = selectedGroup===Number(i) ? -1 : Number(i)
        $('fd-list').innerHTML = results()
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
        tile = Number(row)
        dialog.querySelector('.fd-kana [aria-pressed=true]')?.setAttribute('aria-pressed','false')
        b.setAttribute('aria-pressed','true')
        $('fd-tile').innerHTML=tileInfo()
        return speak(at(tile))
      case 'save':
        F.addCard(topic,at(Number(row)))
        reviewChanged=true
        b.outerHTML = saved(at(Number(row)))
        message('Saved to your review deck.')
        return
      case 'hear': return speak(at(Number(row)))
      case 'practice': return navigate(topic,'practice')
      case 'start': return begin(Number(i))
      case 'again': return begin(drill.skill)
      case 'sound': return speak(drill.rows[drill.index])
      case 'reveal':
        drill.show=true
        return render()
      case 'miss': case 'hit':
        F.rate(topic,drill.rows[drill.index],drill.skill,fd==='hit')
        progressChanged=true
        if (fd==='hit') drill.n++
        drill.index++
        drill.show=false
        return render()
    }
  }
  return {mount,open,dismiss,message}
})()
