// Short, context-specific entries. Translation links use the Japanese role,
// even when English changes word order or uses a different part of speech.
const WordGuide = (() => {
  const roles = {
    noun:'Noun', name:'Proper noun', pronoun:'Pronoun', verb:'Verb', adverb:'Adverb',
    adjective:'Adjective', particle:'Particle', grammar:'Grammar', phrase:'Expression'
  }
  const entry = (text, role, kana, roman, meaning, usage, note) =>
    ({text, role, kana, roman, meaning, usage, note})
  const words = {
    hello: entry('こんにちは','phrase','こんにちは','konnichiwa','Hello · Good afternoon',
      'A daytime greeting. Emi and Ren use it with someone they’ve just met.',
      'Write は at the end and pronounce it wa. In はな (flower), the same kana sounds like ha.'),
    ren: entry('レン','name','れん','ren','Ren · a given name',
      'Ren gives his first name. He leaves off さん when speaking about himself.',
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
      'You can say this on its own to a friend. Ren adds ございます when speaking to a customer.',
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
      'Here Ren agrees. In other conversations it may simply show that you are following along.',
      'Pronounce the は as ha here.'),
    games: entry('ゲーム','noun','ゲーム','gēmu','Game · games',
      'Japanese often leaves the number unstated. Ren is talking about games in general.',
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
  const lines = {
    emiHello:hello, renHello:hello, renName:intro('ren','Ren'), emiName:intro('emi','Emi'),
    question:{ja:['prefix','name','topic'], en:[['And',-1],' ',['your',-2],' ',['name',1],'?']},
    thanks:{ja:['thanks','polite'], en:[['Thank you',0],'.']}
  }
  const examples = {
    viewer:{
      title:'Catching up on an anime', ja:['i','topic','two','through','watched','three','topic','yet','short'],
      stops:{4:'。',8:'。'}, en:[['I',0],'’ve ',['watched',4],' ',['through',3],' ',['episode two',2],
        '. I haven’t seen ',['episode three',5],' ',['yet',7],'.'],
      clip:'viewer.mp3', cuts:[[25,395],[395,580],[580,875],[875,1095],[1095,1640],[2030,2450],[2450,2620],[2620,2900],[2900,3190]]
    },
    games:{
      title:'Talking about games', ja:['yes','games','ga','like','ending'], stops:{0:'、',4:'。'},
      en:[['Yes',0],', I ',['like',3],' ',['games',1],'.'],
      clip:'FB01-last.mp3', cuts:[[30,380],[740,1120],[1120,1210],[1210,1445],[1445,1790]]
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
  function timed(cue, model, take) {
    const edges = (take === 'natural' && cue.naturalEdges) || boundaries[take][model]
    const wordTimes = edges.slice(1).map((end,i) => [edges[i]/1000,release(model,take,i,end)/1000])
    const slots = take === 'english' ? lines[model].en.filter(Array.isArray).map(part=>part[1]) : null
    const ticks = [...new Set([...(cue.marks || []), ...wordTimes.flat()])].sort((a,b) => a-b)
    return {...cue, pair:model, wordTimes, slots, boundaries:ticks}
  }

  function part(model,index) {
    const pair = lines[model] || examples[model]
    const id = pair ? pair.ja[index] : model
    return words[id]
  }
  function token(model,index,label) {
    if (index < 0) return `<span class="wg-context" data-slot="${index}">${label}</span>`
    const w = part(model,index)
    const lang = label ? 'en' : 'ja'
    return `<button type="button" class="wg-token" lang="${lang}" data-model="${model}" data-slot="${index}"
      data-role="${w.role}" aria-label="${label || w.text} · ${roles[w.role]} · Word guide">${label || w.text}</button>`
  }
  function japanese(model) {
    const pair = lines[model] || examples[model]
    const stops = pair.stops || {[pair.ja.length-1]:model==='question'?'？':'。'}
    return pair.ja.map((id,i) => token(model,i) + (stops[i] || '')).join('')
  }
  function english(model) {
    const pair = lines[model] || examples[model]
    return pair.en.map(piece => typeof piece === 'string' ? piece : token(model,piece[1],piece[0])).join('')
  }
  function host(text) {
    return text.replace('さん',token('san',0)).replace('です',token('desu',0))
  }
  function panels() {
    return `<div class="wg-tools">
      <button type="button" data-wg="follow" aria-pressed="true" title="Highlight the spoken word">Follow audio</button>
      <button type="button" data-wg="english" aria-pressed="false">English</button>
      <button type="button" data-wg="options" aria-expanded="false" aria-controls="wg-options">${icon('book')} Word guide ${icon('chev')}</button>
    </div>
    <div id="wg-options" hidden>
      <div class="wg-setting"><strong>Word colours</strong>
        <select id="wg-colours" aria-label="Word colours"><option value="inspect">On hover or tap</option><option value="always">Always</option><option value="off">Off</option></select>
      </div>
      <p>Tap a word or hover over it to see its meaning. Matching colours show how the Japanese translates. Some words have no direct match.</p>
      <div class="wg-key">${Object.entries(roles).map(([id,title]) =>
        `<span data-role="${id}">${title}</span>`).join('')}</div>
      <details class="wg-samples"><summary>Try two more sentences ${icon('chev')}</summary>
        ${Object.entries(examples).map(([id,pair]) => `<div class="wg-sample wg-pair">
          <div class="wg-setting"><strong>${pair.title}</strong><button type="button" data-sample="${id}">${icon('audio')} Listen</button></div>
          <div class="wg-ja" lang="ja">${japanese(id)}</div><div class="wg-en">${english(id)}</div>
        </div>`).join('')}
      </details>
    </div>`
  }
  function transcript(t, clock) {
    function jump(c,i) {
      return `<button class="wg-jump" type="button" data-cue="${i}" aria-label="Play ${c.who} at ${clock(c.at)} · ${c.text}">${icon('play')}<time>${clock(c.at)}</time></button>`
    }
    function by(c) { return c.who + (c.take ? ' · ' + dialogueLabels[c.take] : '') }
    return t.cues.map((cue,i) => {
      if (cue.translation) return ''
      const gloss = t.cues[i+1]?.translation ? t.cues[i+1] : null
      const ja = cue.model
      if (!ja && !/さん|です/.test(cue.text)) {
        return `<button type="button" class="wg-speech" data-cue="${i}"><time>${clock(cue.at)}</time><span><b>${by(cue)}</b>${cue.text}</span></button>`
      }
      return `<div class="wg-transcript wg-pair" data-pair="${i}">
        <div class="wg-row">${jump(cue,i)}<div><b>${by(cue)}</b>
          ${ja ? `<div lang="ja" class="wg-ja">${japanese(ja)}</div><small>${cue.reading}</small>` : host(cue.text)}
        </div></div>
        ${gloss ? `<div class="wg-row">${jump(gloss,i+1)}<div><b>${by(gloss)}</b>
          <div class="wg-en">${english(ja)}</div></div></div>` : ja ? `<div class="wg-en wg-extra">${english(ja)}</div>` : ''}
      </div>`
    }).join('')
  }

  // Isolate the approved slower take. Keep the player's current chapter, loop
  // and seek state separate from short dictionary listens.
  function clip(model,slot) {
    if (model === 'san') return ['audio/intro-14.mp3',.275,.54]
    if (model === 'desu') { model = 'renName'; slot = 1 }
    const sample = examples[model]
    if (sample) {
      const [a,b] = sample.cuts[slot] || [0,sample.cuts.at(-1)[1]+140]
      return ['audio/'+sample.clip,a/1000,b/1000]
    }
    const replay = meetRen.at(-1)
    const mix = replay.versions.practice
    const at = mix.at[replay.cues.findIndex(c=>c.model===model)]
    const seq = boundaries.practice[model]
    const end = release(model,'practice',slot,seq[slot+1])
    return ['lessons/meet-ren/'+mix.file+'?v='+mix.audioRevision,at+seq[slot]/1000,at+end/1000]
  }
  function pronunciation() {
    let context, current, seq = 0, timer, frame
    const files = new Map()
    function stop() {
      seq++
      clearTimeout(timer)
      if (frame) cancelAnimationFrame(frame)
      if (current) {
        current.onended = current.onerror = null
        if (current.stop) current.stop()
        else current.pause()
        current = null
      }
    }
    async function play(model,slot,done,highlight) {
      stop()
      const id = seq
      const [file,start,end] = clip(model,slot)
      const url = course.root + file
      function followSample(clock) {
        if (slot !== -1) return
        let previous = -1
        function update() {
          if (seq !== id) return
          const ms = clock()*1000
          const index = examples[model].cuts.findIndex(([a,b])=>ms>=a && ms<b)
          if (previous !== index) highlight(index)
          previous = index
          frame = requestAnimationFrame(update)
        }
        update()
      }
      function finish(error = false) {
        if (seq !== id) return
        stop()
        done(error)
      }
      try {
        const AudioContext = window.AudioContext || window.webkitAudioContext
        if (AudioContext && !url.startsWith('file:') && !(location.protocol === 'file:' && course.root)) {
          context ??= new AudioContext()
          await context.resume()
          if (!files.has(url)) files.set(url, fetch(url).then(r => {
            if (!r.ok) throw Error('Recording unavailable')
            return r.arrayBuffer()
          }).then(bytes=>context.decodeAudioData(bytes)))
          const buffer = await files.get(url)
          if (seq !== id) return
          const source = current = context.createBufferSource()
          source.buffer = buffer
          const gain = context.createGain()
          const now = context.currentTime, duration = end-start
          gain.gain.setValueAtTime(0,now)
          gain.gain.linearRampToValueAtTime(1,now+.004)
          gain.gain.setValueAtTime(1,now+duration-.006)
          gain.gain.linearRampToValueAtTime(0,now+duration)
          source.connect(gain).connect(context.destination)
          source.onended = () => finish()
          source.start(now,start,duration)
          followSample(()=>context.currentTime-now)
          return
        }
        // Extracted offline copies can load relative MP3s even when fetch is blocked.
        const audio = current = new Audio(url)
        audio.onloadedmetadata = () => { if (seq === id) audio.currentTime = start }
        audio.onplaying = () => {
          if (seq !== id) return
          clearTimeout(timer)
          if (frame) cancelAnimationFrame(frame)
          followSample(()=>audio.currentTime)
          timer = setTimeout(()=>finish(),Math.max(0,end-audio.currentTime)*1000)
        }
        audio.onended = () => finish()
        audio.onerror = () => finish(true)
        await audio.play()
      } catch {
        files.delete(url)
        finish(true)
      }
    }
    return {play, stop, close(){stop(); context?.close(); files.clear()}}
  }


  function mount(root) {
    const prefs = db.wordGuide = {
      colours:['always','off'].includes(db.wordGuide?.colours) ? db.wordGuide.colours : 'inspect',
      follow:db.wordGuide?.follow !== false,
      english:db.wordGuide?.english === true
    }
    const card = $('wg-card')
    const panel = $('wg-options')
    const sound = pronunciation()
    let active, pinned = false, dismissTimer, previous, listening, keyboardReturn, bilingual = false
    const setting = name => root.querySelector('[data-wg="'+name+'"]')
    function preferences() {
      root.setAttribute('data-colours',prefs.colours)
      for (const name of ['english','follow']) {
        const on = prefs[name] || (name === 'english' && bilingual)
        root.setAttribute('data-'+name,on)
        setting(name).setAttribute('aria-pressed',on)
      }
      setting('english').disabled = bilingual
      setting('english').title = bilingual ? 'This chapter always pairs Japanese and English' : 'Show English translations'
      $('wg-colours').value = prefs.colours
    }
    preferences()
    $('wg-colours').addEventListener('change',e=>{
      prefs.colours = e.target.value
      preferences()
      save()
    })
    function stopSound() {
      sound.stop()
      listening?.removeAttribute('aria-busy')
      if (listening?.dataset.sample) highlightSample(-1)
      listening = null
    }
    function highlightSample(slot) {
      listening.closest('.wg-sample').querySelectorAll('.wg-token').forEach(el=>{
        el.classList.toggle('wg-spoken',Number(el.dataset.slot)===slot)
      })
    }
    function clear() {
      clearTimeout(dismissTimer)
      if (!active) return
      stopSound()
      active.removeAttribute('aria-describedby')
      root.querySelectorAll('.wg-match').forEach(el=>el.classList.remove('wg-match'))
      active = null
      card.hidden = true
      pinned = false
    }
    function place() {
      if (!active) return
      const box = active.getBoundingClientRect()
      // Keep both highlighted words visible, even when they are on different rows.
      const pair = active.closest('.wg-pair').getBoundingClientRect()
      const top = Math.max(10,(document.querySelector('body > header')?.getBoundingClientRect().bottom || 0)+6)
      const above = pair.top - top - 6, below = innerHeight - pair.bottom - 16
      const up = above >= card.scrollHeight+2 || above >= below
      card.style.maxHeight = Math.min(innerHeight-20,Math.max(180,up ? above : below))+'px'
      const {width,height} = card.getBoundingClientRect()
      const y = up ? pair.top-height-6 : pair.bottom+6
      card.style.top = Math.max(10,Math.min(Math.max(top,y),innerHeight-height-10))+'px'
      card.style.left = Math.max(10,Math.min(box.left+(box.width-width)/2,innerWidth-width-10))+'px'
    }
    function show(el,pin = false) {
      clearTimeout(dismissTimer)
      if (pinned && !pin) return
      if (active !== el) {
        clear()
        active = el
        const {model,slot} = el.dataset
        const w = part(model,slot)
        const scope = el.closest('.wg-pair')
        scope.querySelectorAll('[data-slot="'+slot+'"]').forEach(other=>other.classList.add('wg-match'))
        const reading = w.kana === w.text ? '' : `<span lang="ja">${w.kana}</span> · `
        card.innerHTML = `<div class="wg-setting">
            <span class="wg-class" data-role="${w.role}">${roles[w.role]}</span>
            <button type="button" data-wg="close" aria-label="Close word guide">${icon('close')}</button>
          </div>
          <div class="wg-head"><strong lang="ja">${w.text}</strong>
            <span>${reading}${w.roman}</span></div>
          <div id="wg-description"><b>${w.meaning}</b><p>${w.usage}</p><p>${w.note}</p></div>
          <div class="wg-setting wg-actions">
            <button type="button" data-wg="listen">${icon('audio')} Hear word</button>
            <button type="button" data-wg="resume" hidden>${icon('play')} Resume lesson</button>
          </div><span role="status" id="wg-status"></span>`
        card.hidden = false
        card.scrollTop = 0
        el.setAttribute('aria-describedby','wg-description')
      }
      if (pin) {
        pinned = true
        if (lessonDeck.playing) lessonDeck.pause()
        setting('resume').hidden = false
      }
      place()
    }
    function later() {
      clearTimeout(dismissTimer)
      if (!pinned) dismissTimer = setTimeout(clear,180)
    }
    function hideAndReturn() {
      const target = active
      clear()
      keyboardReturn = target
      target?.focus({preventScroll:true})
      keyboardReturn = null
    }
    function click(el,event) {
      const {model, wg, sample} = el.dataset
      if (model) {
        show(el,true)
        if (event.detail === 0) setting('listen').focus({preventScroll:true})
        return true
      }
      if (wg === 'close') hideAndReturn()
      else if (wg === 'resume') {
        hideAndReturn()
        lessonDeck.play()
      } else if (wg === 'listen' || sample) {
        if (sample) {clear(); lessonDeck.pause()}
        else show(active,true)
        stopSound()
        listening = el
        el.setAttribute('aria-busy','true')
        if (!sample) $('wg-status').textContent = ''
        sound.play(sample || active.dataset.model, sample ? -1 : Number(active.dataset.slot), error=>{
          stopSound()
          if (error) {
            if (sample) signal('Recording unavailable. Try again.')
            else $('wg-status').textContent = 'Audio unavailable. Try again.'
          }
        },highlightSample)
      } else if (wg === 'options') {
        panel.hidden = !panel.hidden
        el.setAttribute('aria-expanded',!panel.hidden)
      } else if (wg === 'follow' || wg === 'english') {
        prefs[wg] = !prefs[wg]
        preferences()
        save()
      } else return false
      return true
    }
    root.addEventListener('pointerover',e=>{
      if (e.pointerType === 'touch') return
      const el = e.target.closest('.wg-token')
      if (el) show(el)
      else if (card.contains(e.target)) clearTimeout(dismissTimer)
    })
    root.addEventListener('pointerout',e=>{
      if (e.target.closest('.wg-token,#wg-card') && !card.contains(e.relatedTarget)) later()
    })
    root.addEventListener('focusin',e=>{
      if (e.target===keyboardReturn) return
      if (card.contains(e.target)) return clearTimeout(dismissTimer)
      if (e.target.matches('.wg-token:focus-visible')) {
        if (e.target !== active) clear()
        show(e.target)
      } else if (e.target !== active) clear()
    })
    root.addEventListener('focusout',e=>{
      if (active && !root.contains(e.relatedTarget)) later()
    })
    function outside(e) {
      if (card.contains(e.target) || e.target === active) return
      clear()
      stopSound()
    }
    function escape(e) {
      if (e.key === 'Escape' && active) {
        if (pinned || card.contains(document.activeElement)) hideAndReturn()
        else clear()
      }
    }
    const handlers = {pointerdown:outside,keydown:escape,resize:place,scroll:place}
    for (const [event,fn] of Object.entries(handlers)) window.addEventListener(event,fn)

    function update(s,changed) {
      const cue = s.track.cues[s.line]
      if (changed) {
        bilingual = s.track.cues.some(c=>c.translation)
        preferences()
      }
      if (changed || s.finished || (active && !active.isConnected)) clear()
      if (s.playing && listening) stopSound()
      const slot = !cue?.pair || s.word < 0 || s.finished ? null : cue.slots?.[s.word] ?? s.word
      const key = [s.index,s.line,slot].join('/')
      if (key === previous && !changed) return
      previous = key
      root.querySelectorAll('.pod-now .wg-spoken, #pod-lines .wg-spoken').forEach(el=>el.classList.remove('wg-spoken'))
      if (slot === null) return
      const i = cue.translation ? s.line-1 : s.line
      const sel = '[data-slot="'+slot+'"]'
      root.querySelectorAll('.pod-now '+sel+', [data-pair="'+i+'"] '+sel).forEach(el=>el.classList.add('wg-spoken'))
    }
    function close() {
      clear()
      sound.close()
      for (const [event,fn] of Object.entries(handlers)) window.removeEventListener?.(event,fn)
    }
    return {click,update,close}
  }
  return {mount, panels, transcript, japanese, english, host, timed}
})()
