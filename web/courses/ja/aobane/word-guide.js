// Short, context-specific entries. Translation links use the Japanese role,
// even when English changes word order or uses a different part of speech.
const WordGuide = (() => {
  const roles = {
    noun:'Noun', name:'Proper noun', pronoun:'Pronoun', verb:'Verb', adverb:'Adverb',
    adjective:'Adjective', particle:'Particle', grammar:'Grammar', phrase:'Expression', sound:'Sound'
  }
  const {lines} = GuideData
  function timed(cue, model, take) {
    const line = lines.get(model)
    const intervals = cue.timings?.[take] ?? line?.takes?.[take]
    if (!intervals) throw Error('Missing word timings for '+model+' ('+take+')')
    const wordTimes = intervals.map(([a,b])=>[a/1000,b/1000])
    const slots = take === 'english' ? line.en.filter(Array.isArray).map(part=>part[1]) : null
    const ticks = [...new Set([...(cue.marks || []), ...wordTimes.flat()])].sort((a,b) => a-b)
    return {...cue, pair:model, wordTimes, slots, boundaries:ticks}
  }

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
      const {text:word,kana} = lines.get(id).ja[0]
      const at = text.indexOf(word,pos)
      if (at<0) throw Error('Missing Japanese term '+id+' in '+text)
      if (at > pos) parts.push(text.slice(pos,at))
      // Keep a printed reading in the same tap target as its dictionary entry.
      const annotated = word+'（'+kana+'）'
      const surface = text.startsWith(annotated,at) ? annotated : word
      parts.push({...token(id,0),text:surface})
      pos = at + surface.length
    }
    if (pos < text.length) parts.push(text.slice(pos))
    return parts
  }
  const parts = {japanese:japaneseParts, english:englishParts, host:hostParts}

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
    async function play(model,slot,done,highlight,rate=1) {
      stop()
      const id = seq
      const [file,start,end] = clip(model,slot)
      const url = Learning.mediaURL(course.root + file)
      function followSample(clock) {
        if (slot !== -1 || !highlight) return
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
        // The native player keeps the speaker’s pitch at reduced speed.
        if (rate===1 && AudioContext && !url.startsWith('file:') && !(location.protocol === 'file:' && course.root)) {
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
        audio.playbackRate = rate
        audio.onloadedmetadata = () => { if (seq === id) audio.currentTime = start }
        audio.onplaying = () => {
          if (seq !== id) return
          clearTimeout(timer)
          if (frame) cancelAnimationFrame(frame)
          followSample(()=>audio.currentTime-start)
          timer = setTimeout(()=>finish(),Math.max(0,end-audio.currentTime)*1000/rate)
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

  function wordAudio() {
    const sound = pronunciation()
    return {
      play(model,slot,done,slow=false,expected) {
        const line = lines.get(model)
        if (!line?.audio || (slot!==-1 && !line.ja[slot])) return done(true)
        // A saved model can outlive a recording or a change in token order.
        // Do not play a replacement line or another word under the old label.
        if (expected) {
          const {source,word} = expected
          const token = line.ja[source.slot]
          if (source.model!==model || (slot!==-1 && source.slot!==slot) || line.text!==source.example ||
            token?.text!==word.text || token.kana!==word.kana) return done(true)
        }
        sound.play(model,slot,done,null,slow ? .75 : 1)
      },
      close:sound.close
    }
  }

  function dictionary(transport) {
    if (!db.lastSession || (progressStore.study && !progressStore.words)) return
    const track = tracks[selected]
    const session = CourseReader.sessions.get(db.lastSession?.[track.id])
    if (!session) return
    return {
      language:course.language, account:!!progressStore.study, save:studioView.saveWord,
      source(model,slot) {
        const line = lines.get(model)
        return {
          course:course.id, track:track.title, title:session.title, session:session.id,
          lesson:transport.practice ? session.key : session.id,
          kind:transport.practice ? 'practice' : 'transcript',
          model, slot, example:line.text,
          translation:line.en.map(item=>typeof item==='string' ? item : item[0]).join('')
        }
      }
    }
  }

  function mount(root,transport) {
    const prefs = db.wordGuide = {
      colours:['always','off'].includes(db.wordGuide?.colours) ? db.wordGuide.colours : 'inspect',
      follow:db.wordGuide?.follow !== false,
      english:db.wordGuide?.english === true
    }
    return studioView.openWordGuide(root,{
      preferences:prefs, transport, sound:pronunciation(), dictionary:dictionary(transport),
      save(value) { db.wordGuide = value; save() },
      entry(model,slot) {
        const word = lines.get(model).ja[slot]
        return {...word,label:roles[word.role]}
      },
      cuts:id=>lines.get(id)?.cuts,
      unavailable:()=>signal('Recording unavailable. Try again.')
    })
  }

  function practice(root) {
    return mount(root,{
      practice:true,
      get playing(){return lessonPlayer.playing},
      get active(){return lessonPlayer.active},
      beforeListen:interruptRecording,
      pause(){lessonPlayer.pause();setStationNoise(false)},
      resume(){lessonPlayer.resume()}
    })
  }
  return {mount, timed, practice, clip, roles, parts, wordAudio}
})()
