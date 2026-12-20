// Short, context-specific entries. Translation links use the Japanese role,
// even when English changes word order or uses a different part of speech.
const WordGuide = (() => {
  const roles = {
    noun:'Noun', name:'Proper noun', pronoun:'Pronoun', verb:'Verb', adverb:'Adverb',
    adjective:'Adjective', particle:'Particle', grammar:'Grammar', phrase:'Expression', sound:'Sound'
  }
  const {lines,samples} = GuideData
  const escapeText = value=>value.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;')
  function timed(cue, model, take) {
    const line = lines.get(model)
    const intervals = cue.timings?.[take] ?? line?.takes?.[take]
    if (!intervals) throw Error('Missing word timings for '+model+' ('+take+')')
    const wordTimes = intervals.map(([a,b])=>[a/1000,b/1000])
    const slots = take === 'english' ? line.en.filter(Array.isArray).map(part=>part[1]) : null
    const ticks = [...new Set([...(cue.marks || []), ...wordTimes.flat()])].sort((a,b) => a-b)
    return {...cue, pair:model, wordTimes, slots, boundaries:ticks}
  }

  // Both renderers use the same unescaped text, dictionary slots and readings.
  // A negative English slot follows the recording but has no dictionary link.
  function token(model,slot,gloss) {
    if (slot < 0) return {slot,text:gloss}
    const word = lines.get(model).ja[slot]
    const text = gloss ?? word.text
    return {model,slot,text,lang:gloss == null ? 'ja' : 'en',role:word.role,
      label:text+' · '+roles[word.role]+' · Word guide'}
  }
  function readings(ruby,text,start,end) {
    const groups = []
    let plain = start
    for (let pos=start;pos<end;pos++) {
      const group = ruby.get(pos)
      if (!group) continue
      if (pos > plain) groups.push({base:text.slice(plain,pos)})
      groups.push(group)
      plain = pos + group.base.length
    }
    if (!groups.length) return
    if (plain < end) groups.push({base:text.slice(plain,end)})
    return groups
  }
  function japaneseParts(model,furigana=false,practice=false) {
    const {text,ja,ruby} = lines.get(model)
    const parts = []
    let offset = 0
    for (const [i,word] of ja.entries()) {
      const start = text.indexOf(word.text,offset)
      if (start < 0) throw new Error('Unmatched word in '+model+' at '+i)
      if (start > offset) parts.push(text.slice(offset,start))
      offset = start + word.text.length
      const part = token(model,i)
      if (furigana && ruby?.size) part.ruby = readings(ruby,text,start,offset)
      // Browsers can break before punctuation following an inline button.
      // In practice keep it beside the word, outside its dictionary target.
      const suffix = practice && text.slice(offset).match(/^[。、！？?!…」』）]+/)?.[0]
      if (suffix) {
        part.suffix = suffix
        offset += suffix.length
      }
      parts.push(part)
    }
    if (offset < text.length) parts.push(text.slice(offset))
    return parts
  }
  function englishParts(model,context) {
    const line = lines.get(model)
    const parts = line.glosses?.[context] ?? line.en
    return parts.map(piece => typeof piece === 'string' ? piece : token(model,piece[1],piece[0]))
  }
  function hostParts({text,mentions=[]}) {
    const parts = []
    let pos = 0
    for (const id of mentions) {
      const word = lines.get(id).ja[0].text
      const at = text.indexOf(word,pos)
      if (at<0) throw Error('Missing Japanese term '+id+' in '+text)
      if (at > pos) parts.push(text.slice(pos,at))
      parts.push(token(id,0))
      pos = at + word.length
    }
    if (pos < text.length) parts.push(text.slice(pos))
    return parts
  }
  const parts = {japanese:japaneseParts, english:englishParts, host:hostParts}

  function renderPart(part) {
    if (typeof part === 'string') return escapeText(part)
    const {slot,text,model,role,lang,label,ruby,suffix} = part
    if (slot < 0) return `<span class="wg-context" data-slot="${slot}">${escapeText(text)}</span>`
    const content = ruby ? ruby.map(({base,reading}) => reading == null ? escapeText(base) :
      `<ruby>${escapeText(base)}<rt>${escapeText(reading)}</rt></ruby>`).join('') : escapeText(text)
    const button = `<button type="button" class="wg-token" lang="${lang}" data-model="${model}" data-slot="${slot}"
      data-role="${role}" aria-label="${escapeText(label)}">${content}</button>`
    return suffix ? `<span class="wg-tied">${button}${suffix}</span>` : button
  }
  const japanese = (model,furigana,practice) => parts.japanese(model,furigana,practice).map(renderPart).join('')
  const english = (model,context) => parts.english(model,context).map(renderPart).join('')
  const host = cue => parts.host(cue).map(renderPart).join('')
  function pair(clip,{furigana=false,optional=false,context}={}) {
    return `<div class="wg-pair" data-word-clip="${clip}">
      <p class="jp${furigana?' large':''}" lang="ja">${japanese(clip,furigana,true)}</p>
      <p class="wg-en${optional?' wg-extra':''}">${english(clip,context)}</p></div>`
  }
  function panels({extras=samples,showEnglish=true}={}) {
    return `<div class="wg-tools">
      <button type="button" data-wg="follow" aria-pressed="true" title="Highlight the spoken word">Follow audio</button>
      <button type="button" data-wg="english" aria-pressed="false" ${showEnglish?'':'hidden'}>English</button>
      <button type="button" data-wg="options" aria-expanded="false" aria-controls="wg-options">${icon('book')} Word guide ${icon('chev')}</button>
    </div>
    <div id="wg-options" hidden>
      <div class="wg-setting"><strong>Word colours</strong>
        <select id="wg-colours" aria-label="Word colours"><option value="inspect">On hover or tap</option><option value="always">Always</option><option value="off">Off</option></select>
      </div>
      <p>Tap a word or hover over it to see its meaning. Matching colours show how the Japanese translates. Some words have no direct match.</p>
      <div class="wg-key">${Object.entries(roles).map(([id,title]) =>
        `<span data-role="${id}">${title}</span>`).join('')}</div>
      ${!extras.length ? '' : `<details class="wg-samples"><summary>Try more sentences ${icon('chev')}</summary>
        ${extras.map(id => `<div class="wg-sample wg-pair">
          <div class="wg-setting"><strong>${lines.get(id).title}</strong><button type="button" data-sample="${id}">${icon('audio')} Listen</button></div>
          <div class="wg-ja" lang="ja">${japanese(id)}</div><div class="wg-en">${english(id)}</div>
        </div>`).join('')}
      </details>`}
    </div>`
  }
  function transcript(t, clock,turn) {
    function jump(c,i) {
      const label = turn==null ? clock(c.at) : String(turn+1).padStart(2,'0')
      const target = turn==null ? 'data-cue="'+i+'"' : 'data-turn="'+turn+'"'
      return `<button class="wg-jump" type="button" ${target} aria-label="Play ${c.who} · ${label} · ${c.text}">${icon('play')}<time>${label}</time></button>`
    }
    function by(c) { return c.who + (c.take ? ' · ' + dialogueLabels[c.take] : '') }
    return t.cues.map((cue,i) => {
      if (cue.translation) return ''
      const gloss = t.cues[i+1]?.translation ? t.cues[i+1] : null
      const ja = cue.model
      if (!ja && !cue.mentions) {
        return `<button type="button" class="wg-speech" data-cue="${i}"><time>${clock(cue.at)}</time><span><b>${by(cue)}</b>${cue.text}</span></button>`
      }
      return `<div class="wg-transcript wg-pair" data-pair="${turn ?? i}">
        <div class="wg-row">${jump(cue,i)}<div><b>${by(cue)}</b>
          ${ja ? `<div lang="ja" class="wg-ja">${japanese(ja)}</div><small>${cue.reading}</small>` : host(cue)}
        </div></div>
        ${gloss ? `<div class="wg-row">${jump(gloss,i+1)}<div><b>${by(gloss)}</b>
          <div class="wg-en">${english(ja,cue.context)}</div></div></div>` : ja ? `<div class="wg-en wg-extra">${english(ja,cue.context)}</div>` : ''}
      </div>`
    }).join('')
  }

  // Isolate one word from the pronunciation source. Keep the chapter, loop
  // and seek state separate from short dictionary listens.
  function clip(model,slot) {
    const {audio,pronunciations} = lines.get(model)
    if (pronunciations?.[slot]) return pronunciations[slot]
    const [a,b] = slot === -1 ? [0,audio.cuts.at(-1)[1]+140] : audio.cuts[slot]
    return [audio.file,audio.offset+a/1000,audio.offset+b/1000]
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
      const url = Learning.mediaURL(course.root + file)
      function followSample(clock) {
        if (slot !== -1) return
        let previous = -1
        function update() {
          if (seq !== id) return
          const ms = clock()*1000
          const index = lines.get(model).cuts.findIndex(([a,b])=>ms>=a && ms<b)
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


  function mount(root,transport,short=false,angular=false) {
    const prefs = db.wordGuide = {
      colours:['always','off'].includes(db.wordGuide?.colours) ? db.wordGuide.colours : 'inspect',
      follow:db.wordGuide?.follow !== false,
      english:db.wordGuide?.english === true
    }
    const card = $('wg-card')
    let wordCard
    const panel = $('wg-options')
    const sound = pronunciation()
    const highlightClip = typeof studioView !== 'undefined' && studioView?.highlightClip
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
      if (highlightClip) return highlightClip(listening.dataset.sample,slot)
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
      const matches = Array.from(active.closest('.wg-pair').querySelectorAll('.wg-match'),
        el=>el.getBoundingClientRect()).filter(rect=>rect.height)
      let start = Math.min(box.top,...matches.map(rect=>rect.top))
      let end = Math.max(box.bottom,...matches.map(rect=>rect.bottom))
      const top = Math.max(10,(document.querySelector('body > header')?.getBoundingClientRect().bottom || 0)+6)
      // Long, wrapped sentences sometimes leave room for just the selected word.
      const stickyHeight = 180
      if (Math.max(start-top-6,innerHeight-end-16)<stickyHeight) {
        start = box.top
        end = box.bottom
      }
      const above = start - top - 6, below = innerHeight - end - 16
      const up = above >= card.scrollHeight+2 || above >= below
      // On a short landscape screen, scroll the actions with the definition
      // so the card fits beside the selected word without hiding the meaning.
      const space = Math.min(innerHeight-20,up ? above : below)
      card.classList.toggle('wg-compact',space < stickyHeight)
      card.style.maxHeight = Math.max(0,space)+'px'
      const {width,height} = card.getBoundingClientRect()
      const y = up ? start-height-6 : end+6
      card.style.top = Math.max(10,Math.min(Math.max(top,y),innerHeight-height-10))+'px'
      card.style.left = Math.max(10,Math.min(box.left+(box.width-width)/2,innerWidth-width-10))+'px'
    }
    function renderCard(w) {
      if (typeof studioView !== 'undefined' && studioView?.enabled) {
        try {
          wordCard ??= studioView.openWordCard(card,!!transport.practice)
          if (wordCard) {
            wordCard.show(w,roles[w.role])
            // The Angular view is reused, including these transient controls.
            setting('resume').hidden = true
            $('wg-status').textContent = ''
            return
          }
        } catch (error) {
          wordCard?.destroy()
          wordCard = undefined
          console.error(error)
        }
      }
      classicCard(w)
    }
    function show(el,pin = false) {
      clearTimeout(dismissTimer)
      if (pinned && !pin) return
      if (active !== el) {
        clear()
        active = el
        const {model,slot} = el.dataset
        const w = lines.get(model).ja[slot]
        const scope = el.closest('.wg-pair')
        scope.querySelectorAll('[data-slot="'+slot+'"]').forEach(other=>other.classList.add('wg-match'))
        renderCard(w)
        card.hidden = false
        card.scrollTop = 0
        el.setAttribute('aria-describedby','wg-description')
      }
      if (pin) {
        pinned = true
        if (transport.playing) transport.pause()
        setting('resume').hidden = !transport.active
      }
      place()
    }
    function classicCard(w) {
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
          <button type="button" data-wg="resume" hidden>${icon('play')} ${transport.practice?'Resume line':'Resume lesson'}</button>
        </div><span role="status" id="wg-status"></span>`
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
        if (event.detail === 0) {
          const first = card.classList.contains('wg-compact') ? 'close' : 'listen'
          setting(first).focus({preventScroll:true})
        }
        return true
      }
      if (wg === 'close') hideAndReturn()
      else if (wg === 'resume') {
        hideAndReturn()
        transport.resume()
      } else if (wg === 'listen' || sample) {
        if (sample) {clear(); transport.pause()}
        else show(active,true)
        transport.beforeListen?.()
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
      if (card.contains(e.target) || active?.contains(e.target)) return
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
      // The Angular view already bound both highlights to this boundary.
      if (angular) return
      const slot = !cue?.pair || s.word < 0 || s.finished ? null : cue.slots?.[s.word] ?? s.word
      const key = [s.index,s.line,slot].join('/')
      if (key === previous && !changed) return
      previous = key
      root.querySelectorAll('.pod-now .wg-spoken, #pod-lines .wg-spoken').forEach(el=>el.classList.remove('wg-spoken'))
      if (slot === null) return
      const i = short ? s.index : cue.translation ? s.line-1 : s.line
      const sel = '[data-slot="'+slot+'"]'
      root.querySelectorAll('.pod-now '+sel+', [data-pair="'+i+'"] '+sel).forEach(el=>el.classList.add('wg-spoken'))
    }
    function close() {
      clear()
      wordCard?.destroy()
      wordCard = undefined
      sound.close()
      for (const [event,fn] of Object.entries(handlers)) window.removeEventListener?.(event,fn)
    }
    function follow(id) {
      const line = lines.get(id)
      if (!line?.cuts || !root.querySelector('[data-word-clip="'+id+'"]')) return
      clear()
      stopSound()
      let last
      return seconds=>{
        const ms = seconds*1000
        const slot = seconds==null ? -1 : line.cuts.findIndex(([a,b])=>a<=ms && ms<b)
        if (slot === last) return
        last = slot
        if (highlightClip) return highlightClip(id,slot)
        root.querySelectorAll('[data-word-clip="'+id+'"] .wg-token').forEach(el=>{
          el.classList.toggle('wg-spoken',Number(el.dataset.slot)===slot)
        })
      }
    }
    return {click,update,close,follow,stopSound}
  }
  function controls(showEnglish=false) {
    return panels({extras:[],showEnglish})+'<aside id="wg-card" aria-label="Word guide" hidden></aside>'
  }
  function practice(root) {
    root.classList.add('wg-scope')
    const guide = mount(root,{
      practice:true,
      get playing(){return lessonPlayer.playing},
      get active(){return lessonPlayer.active},
      beforeListen(){
        if (recorder?.state==='recording') recorder.stop()
        $('clip')?.querySelector('audio')?.pause()
      },
      pause(){lessonPlayer.pause();setStationNoise(false)},
      resume(){lessonPlayer.resume()}
    })
    root.addEventListener('click',event=>{
      const button = event.target.closest('.wg-token,[data-wg]')
      if (button && !button.disabled) guide.click(button,event)
    })
    return guide
  }
  return {mount, panels, transcript, japanese, english, pair, host, timed, controls, practice, clip, roles, parts}
})()
