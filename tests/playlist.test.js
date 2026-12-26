const test = require('node:test')
const assert = require('node:assert/strict')
const {readFileSync, readdirSync} = require('node:fs')
const {createHash} = require('node:crypto')
const path = require('node:path')
const {meetRen:tracks,lessonMixes:mixes,audioLessons} = require('./audio-data')
const {playlist} = require('../web/shared/platform')
const dir = path.join(__dirname,'../web/courses/ja/aobane')
const folder = path.join(dir, 'lessons/meet-ren')
const files = readdirSync(folder)
test('eight complete tracks, six Japanese lines, six English glosses and a clean replay', () => {
  assert.equal(tracks.length,8)
  const recordings = Array.from(tracks).flatMap(t => [t, ...Object.values(t.versions || {})])
  assert.deepEqual(recordings.map(t=>t.file).sort(),files.filter(f=>f.endsWith('.mp3')).sort())
  for (const t of recordings) {
    const data = readFileSync(path.join(folder,t.file))
    assert.equal(t.audioRevision, createHash('sha256').update(data).digest('hex').slice(0,12), t.file)
    assert.equal(data.toString('ascii',0,3),'ID3')
    const byteRate = t.file.startsWith('08-replay-') ? 20000 : 12000
    assert.ok(Math.abs(data.length/byteRate - t.duration)<.18, t.file)
  }
  for (const t of tracks) {
    assert.ok(t.cues.length)
    let prev = -1
    for (const cue of t.cues) {
      assert.ok(cue.at > prev && cue.at < t.duration && cue.text && cue.who)
      assert.doesNotMatch(cue.text,/\[.*?\]/, 'Performance directions must stay out of the transcript')
      prev = cue.at
    }
  }
  const lines = tracks[1].cues
  assert.equal(lines.length,6)
  const pairs = tracks[2].cues.slice(1)
  assert.equal(pairs.length,12)
  for(const [n,c] of lines.entries()){
    assert.ok(c.reading)
    assert.equal(pairs[2*n].text,c.text)
    assert.equal(tracks.at(-1).cues[n].text,c.text)
    assert.equal(pairs[2*n+1].reading,undefined)
    assert.ok(tracks.slice(3,-1).some(t=>t.cues.some(cue=>cue.text===c.text)))
  }
  assert.equal(tracks[6].cues.filter(c=>c.who==='Your turn').length,2)
  assert.ok(tracks.every(t=>t.cues.every(c=>!c.text.includes('half speed'))))
})
test('recorded scenes keep the same Japanese lines, speakers and glosses through the clean replay',()=>{
  for (const lesson of audioLessons.values()) {
    if (lesson.short) continue
    const {chapters,replay,id} = lesson
    const line = cue=>[cue.model,cue.who,cue.text]
    const cues = key=>chapters.find(chapter=>chapter.id===key).cues
    const models = key=>Array.from(cues(key).filter(c=>c.model),line)
    const glosses = key=>Array.from(cues(key).filter(c=>c.translation),c=>c.translation)
    const cast = models('C02')
    const clean = Array.from(chapters[replay].cues,line)
    assert.ok(cast.length,id)
    if (id==='different-destination') {
      // The challenge opens on two isolated replies. The clean replay
      // combines both routes and the final check with the second driver.
      const first = models('C03'), second = models('C04').slice(0,2), final = models('C06')
      assert.deepEqual([first.length,second.length,final.length],[3,2,3])
      assert.deepEqual(clean,[...first,...second,...final],id)
      assert.deepEqual(cast,[clean[1],clean[4]],id)
      assert.deepEqual(glosses('C03'),first.map(([model])=>model),id)
      assert.deepEqual(glosses('C04'),second.map(([model])=>model),id)
    } else if (id==='bikes-by-the-lake') {
      // Let the learner handle the switch, the terms and the handoff before Ren.
      const scene=cues('C02'), start=scene.length-clean.length
      assert.deepEqual(clean.map(row=>row[1]),['Nao','Ren','Ren','Nao','Ren','Nao','Nao','Ren','Ren'])
      assert.deepEqual(cast,[clean[0],clean[3],clean[5],clean[6],...clean],id)
      assert.deepEqual(Array.from(scene.slice(0,start),c=>c.who),
        ['Nao','Your turn','Nao','Your turn','Nao','Nao','Your turn','Your turn','Ellie'])
      assert.deepEqual(Array.from(scene.slice(start),line),clean)
      for (const version of [chapters[1], ...Object.values(chapters[1].versions||{})]) {
        const times=version.at??scene.map(c=>c.at)
        for (const [i,seconds] of [[1,16],[3,10],[6,13],[7,12]]) {
          assert.ok(times[i+1]-times[i]>=seconds, id)
        }
      }
      assert.deepEqual(models('C03'),clean,id)
      assert.deepEqual(glosses('C03'),clean.map(([model])=>model),id)
    } else if (id==='an-invitation-in-another-town') {
      // Only the new partner speaks until the learner has made a complete plan.
      const scene=cues('C02'), start=scene.length-clean.length
      assert.deepEqual(clean.map(row=>row[1]),['Aki','Ren','Aki','Aki','Ren','Aki','Ren','Ren'])
      assert.deepEqual(cast,[clean[0],clean[2],clean[3],clean[5],...clean],id)
      assert.deepEqual(Array.from(scene.slice(start),line),clean)
      for (const version of [chapters[1], ...Object.values(chapters[1].versions||{})]) {
        const times=version.at??scene.map(c=>c.at)
        for (const k of [1,4,6]) {
          assert.equal(scene[k].who,'Your turn')
          assert.ok(times[k+1]-times[k]>=(k===6?14:10), id)
        }
      }
      assert.deepEqual(models('C03'),clean,id)
      assert.deepEqual(glosses('C03'),clean.map(([model])=>model),id)
    } else if (id==='a-train-to-the-coast') {
      // The traveller must answer the companion without hearing Haru first.
      const scene=cues('C02'), start=scene.length-clean.length
      assert.equal(clean.length,8)
      assert.deepEqual(clean.map(row=>row[1]),['Station announcer','Station announcer','Emi','Haru','Emi','Haru','Emi','Haru'])
      assert.deepEqual(cast,[clean[0],clean[1],clean[2],clean[4],clean[6],...clean],id)
      assert.deepEqual(Array.from(scene.slice(start),line),clean)
      assert.deepEqual(Array.from(scene.slice(0,start).filter(c=>c.model || c.who==='Your turn'),c=>c.who),
        ['Station announcer','Station announcer','Emi','Your turn','Emi','Your turn','Emi','Your turn'])
      for (const [i,cue] of scene.slice(0,start).entries()) {
        if (cue.who==='Your turn') assert.ok(scene[i+1].at-cue.at>=10)
      }
      assert.deepEqual(models('C03'),clean,id)
      assert.deepEqual(glosses('C03'),clean.map(([model])=>model),id)
    } else if (id==='the-hostel-next-door' || id==='lunch-on-the-platform') {
      // Only the clerk speaks Japanese until all four learner turns have elapsed.
      const [clerk,guest]=id==='the-hostel-next-door' ? ['Ishii','Ren'] : ['Gate attendant','Haru']
      const scene=cues('C02')
      assert.equal(clean.length,8)
      assert.deepEqual(clean.map(row=>row[1]),[clerk,guest,clerk,guest,clerk,guest,clerk,guest])
      assert.deepEqual(cast,[...clean.filter((_,i)=>i%2===0),...clean],id)
      const start=scene.length-clean.length
      assert.deepEqual(Array.from(scene.slice(start),line),clean)
      assert.deepEqual(Array.from(scene.slice(0,start).filter(c=>c.model || c.who==='Your turn'),c=>c.who),
        [clerk,'Your turn',clerk,'Your turn',clerk,'Your turn',clerk,'Your turn'])
      for (const [i,cue] of scene.slice(0,start).entries()) {
        if (cue.who==='Your turn') assert.ok(scene[i+1].at-cue.at>=6)
      }
      assert.deepEqual(models('C03'),clean,id)
      assert.deepEqual(glosses('C03'),clean.map(([model])=>model),id)
    } else {
      assert.deepEqual(clean,cast,id)
      assert.deepEqual(models('C03'),cast,id)
      assert.deepEqual(glosses('C03'),cast.map(([model])=>model),id)
    }
    for (const chapter of chapters) {
      assert.equal(chapter.slides[0].at,0,id)
      for (const shot of chapter.slides) {
        const data = readFileSync(path.join(dir,lesson.path,shot.file))
        assert.equal(data.toString('ascii',8,12),'WEBP',shot.file)
        assert.ok(shot.alt.trim(),shot.file)
      }
      for (const cue of chapter.cues) assert.doesNotMatch(cue.text,/\[.*?\]/,id)
    }
  }
})
// Breakfast captions display the written forms. The beat strip follows speech.
function weatherReading(text) {
  return text.replace(/[、。？！]/g,'').replaceAll('を','お').replaceAll('は','わ')
    .replaceAll('今日','きょう').replaceAll('日曜日','にちようび').replaceAll('青羽','あおばね')
    .replaceAll('雪','ゆき').replaceAll('明日','あした').replaceAll('月曜日','げつようび')
    .replaceAll('海沿い','うみぞい').replaceAll('雨','あめ').replaceAll('田中','たなか')
    .replaceAll('外','そと').replaceAll('今','いま').replaceAll('降','ふ').replaceAll('山','やま')
    .replaceAll('見','み').replaceAll('屋根','やね').replaceAll('次','つぎ').replaceAll('知','し')
    .replaceAll('少','すこ').replaceAll('音','おと').replaceAll('大','おお')
}
function rentalReading(text) {
  return text.replace(/[、。？！…]/g,'').replaceAll('を','お')
    .replace(/(セット|手袋|センチ|サイズ|の|午前中|自転車|赤|今日)は/g,'$1わ')
    .replaceAll('一緒','いっしょ').replaceAll('借','か').replaceAll('付','つ').replaceAll('何','なに')
    .replaceAll('手袋','てぶくろ').replaceAll('別','べつ').replaceAll('二十六','にじゅうろく')
    .replaceAll('二十七','にじゅうなな').replaceAll('願','ねが').replaceAll('試着','しちゃく')
    .replaceAll('着','き').replaceAll('履','は').replaceAll('少','すこ').replaceAll('大','おお')
    .replaceAll('小','ちい').replaceAll('見','み').replaceAll('黒','くろ').replaceAll('午前中','ごぜんちゅう')
    .replaceAll('三千五百','さんぜんごひゃく').replaceAll('五千','ごせん').replaceAll('八百','はっぴゃく')
    .replaceAll('円','えん').replaceAll('十二時','じゅうにじ').replaceAll('午後','ごご').replaceAll('使','つか')
    .replaceAll('一日','いちにち').replaceAll('五時','ごじ').replaceAll('返','かえ').replaceAll('安','やす')
    .replaceAll('青','あお').replaceAll('自転車','じてんしゃ').replaceAll('高','たか').replaceAll('赤','あか')
    .replaceAll('替','か').replaceAll('乗','の').replaceAll('一時間','いちじかん').replaceAll('四時','よじ')
    .replaceAll('今日','きょう').replaceAll('三時半','さんじはん').replace(/[ァ-ヶ]/g,c=>String.fromCharCode(c.charCodeAt(0)-96))
}
function afternoonReading(text) {
  return text.replace(/[、。？！…]/g,'')
    .replace(/(平日|朝|日曜日|土曜日|ライブ|金曜日|前|六時|七時|午後|二時|四時|で)は/g,'$1わ')
    .replaceAll('二十四日','にじゅうよっか').replaceAll('十四日','じゅうよっか').replaceAll('四日','よっか')
    .replaceAll('平日','へいじつ').replaceAll('田中','たなか').replaceAll('朝','あさ')
    .replaceAll('日曜日','にちようび').replaceAll('日曜','にちよう').replaceAll('土曜日','どようび')
    .replaceAll('金曜日','きんようび').replaceAll('午後','ごご').replaceAll('何時','なんじ')
    .replaceAll('五時','ごじ').replaceAll('六時','ろくじ').replaceAll('七時','しちじ')
    .replaceAll('八時','はちじ').replaceAll('二時','にじ').replaceAll('四時','よじ')
    .replaceAll('起き','おき').replaceAll('半','はん').replaceAll('次','つぎ').replaceAll('好','す')
    .replaceAll('一緒','いっしょ').replaceAll('行','い').replaceAll('会','あ').replaceAll('駅','えき')
    .replaceAll('前','まえ').replaceAll('仕事','しごと').replaceAll('大丈夫','だいじょうぶ')
    .replaceAll('博物館','はくぶつかん').replaceAll('空い','あい').replaceAll('入り口','いりぐち')
    .replaceAll('閉','し').replace(/[ァ-ヶ]/g,c=>String.fromCharCode(c.charCodeAt(0)-96))
}
function riverReading(text) {
  return text.replace(/[、。？]/g,'')
    .replaceAll('市場へは','いちばえわ').replace(/(市場|バス停|行き|土曜日|平日|金曜日|から|バス|右)は/g,'$1わ').replaceAll('を','お')
    .replaceAll('湖','みずうみ').replaceAll('地図','ちず').replaceAll('市場','いちば')
    .replaceAll('駅前','えきまえ').replaceAll('駅','えき').replaceAll('右','みぎ').replaceAll('左','ひだり')
    .replaceAll('帰','かえ').replaceAll('停','てい').replaceAll('川','かわ').replaceAll('向','む')
    .replaceAll('橋','はし').replaceAll('近','ちか').replaceAll('行きます','いきます').replaceAll('行く','いく')
    .replaceAll('行き','ゆき').replaceAll('何','なん').replaceAll('金','きん').replaceAll('曜日','ようび')
    .replaceAll('土曜','どよう').replaceAll('土','ど').replaceAll('九時','くじ').replaceAll('半','はん')
    .replaceAll('平日','へいじつ').replaceAll('十五分','じゅうごふん').replaceAll('十分','じゅっぷん')
    .replaceAll('出','で').replaceAll('歩','ある').replaceAll('宿','やど').replaceAll('今日','きょう')
    .replaceAll('前','まえ').replaceAll('通','とお').replaceAll('渡','わた').replaceAll('曲','ま')
    .replaceAll('見','み').replaceAll('着','つ').replaceAll('海岸','かいがん').replaceAll('東口','ひがしぐち')
    .replaceAll('西口','にしぐち').replaceAll('四時','よじ').replaceAll('三','さん').replaceAll('四','よん')
    .replaceAll('時','じ').replaceAll('会','あ').replace(/[ァ-ヶ]/g,c=>String.fromCharCode(c.charCodeAt(0)-96))
}
function breakfastReading(text) {
  return text.replace(/[、。？]/g,'')
    .replaceAll('こちらは','こちらわ').replaceAll('今日は','きょうわ')
    .replace(/(おにぎり|お飲み物|お茶|僕|サイズ|さん|お弁当)は/g,'$1わ').replaceAll('を','お')
    .replaceAll('田中','たなか').replaceAll('何','なに').replaceAll('昼','ひる').replaceAll('今','いま')
    .replaceAll('飲み物','のみもの').replaceAll('茶','ちゃ').replaceAll('僕','ぼく')
    .replaceAll('二杯','にはい').replaceAll('一杯','いっぱい').replaceAll('大','おお')
    .replaceAll('小','ちい').replaceAll('方','ほう').replaceAll('願','ねが')
    .replaceAll('甘','あま').replaceAll('好','す').replaceAll('特','とく').replaceAll('売り切','うりき')
    .replaceAll('入れて','いれて').replaceAll('全部','ぜんぶ').replaceAll('九百','きゅうひゃく')
    .replaceAll('八百','はっぴゃく').replaceAll('五百五十','ごひゃくごじゅう').replaceAll('円','えん')
    .replaceAll('弁当','べんとう').replace(/[ァ-ヶ]/g,c=>String.fromCharCode(c.charCodeAt(0)-96))
}
for (const lesson of audioLessons.values()) if (!lesson.short)
test(lesson.title+' preserves host speech, reply windows and slide cuts on each clock', () => {
  const span = (t,i) => (t.cues[i+1]?.at ?? t.duration) - t.cues[i].at
  for (const mode of ['natural','clear','practice','guided']) {
    const chapters = mixes({scene:mode==='guided'?'natural':mode, examples:mode},lesson)
    for (const [i,t] of chapters.entries()) {
      const base = lesson.chapters[i]
      assert.equal(t.cues.length,base.cues.length)
      if (i===0) assert.equal(t.file,base.file)
      else if (t.mode!=='natural') {
        assert.equal(t.at.length,t.cues.length)
        assert.equal(t.file,base.file.replace('.mp3','-'+t.mode+'.mp3'))
      }
      for (const [j,c] of t.cues.entries()) {
        assert.ok(c.at>=0 && span(t,j)>0 && c.text===base.cues[j].text)
        if (c.reading) {
          assert.ok(c.model && c.take)
          if (t.mode!=='guided') assert.equal(c.take,t.mode)
          if (c.take==='practice') {
            assert.ok(c.marks.every((s,k)=>s>(c.marks[k-1]||0) && s < span(t,j)))
            const spoken = lesson.sessionId?.startsWith('B07-E01-') ? weatherReading(c.text) :
              lesson.sessionId?.startsWith('B06-') ? rentalReading(c.text) :
              lesson.sessionId?.startsWith('B05-') ? afternoonReading(c.text) :
              lesson.sessionId?.startsWith('B04-') ? riverReading(c.text) :
              lesson.sessionId?.startsWith('B03-') ? breakfastReading(c.text) :
              c.text.replace(/[、。？]/g,'').replaceAll('名前','なまえ')
              .replaceAll('一度','いちど').replaceAll('願','ねが')
              .replaceAll('青羽','あおばね').replaceAll('桜台','さくらだい')
              .replaceAll('星川','ほしかわ').replaceAll('行き','ゆき')
              .replaceAll('田中','たなか').replaceAll('田辺','たなべ').replaceAll('様','さま')
              .replaceAll('予約','よやく').replaceAll('申','もう')
              .replaceAll('部屋','へや').replaceAll('私','わたし').replaceAll('鍵','かぎ')
              .replaceAll('山本','やまもと').replaceAll('山','やま')
              .replaceAll('何階','なんがい').replaceAll('二階','にかい').replaceAll('一階','いっかい')
              .replaceAll('何号室','なんごうしつ').replaceAll('号室','ごうしつ')
              .replaceAll('二〇三','にいまるさん').replaceAll('二〇五','にいまるご').replaceAll('三〇一','さんまるいち')
              .replaceAll('階段','かいだん').replaceAll('風呂','ふろ').replaceAll('玄関','げんかん')
              .replaceAll('右','みぎ').replaceAll('左','ひだり').replaceAll('青い','あおい')
              .replaceAll('食堂','しょくどう').replaceAll('失礼','しつれい').replaceAll('上がって','あがって')
            assert.equal(c.beats.map(b=>b[1]).join(''),spoken,t.file+' '+c.text)
          } else assert.ok(!c.marks)
        } else {
          assert.ok(!c.take && !c.marks)
          assert.ok(Math.abs(span(t,j)-span(base,j))<.002, t.file+' '+c.text)
        }
      }
      for (const [s,shot] of t.slides.entries()) {
        const cue = base.cues.findIndex(c=>c.at===base.slides[s].at)
        assert.equal(shot.at,s===0 ? 0 : t.cues[cue].at)
      }
    }
  }
})
test('guided teaching contrasts selected readings independently of the scene', () => {
  const series = mixes({scene:'clear',examples:'guided'})
  const takes = i => Array.from(series[i].cues,c=>c.take).filter(Boolean)
  assert.deepEqual(takes(3),['natural','natural','clear'])
  assert.deepEqual(takes(4),['natural','practice'])
  assert.deepEqual(takes(5),['natural','practice','clear','natural'])
  for (const i of [1,2,6,7]) assert.ok(takes(i).every(t=>t==='clear'))
})
test('every chapter starts with art and cuts use actual dialogue cues and valid images', () => {
  const used = new Set()
  for (const {slides, cues, duration} of tracks) {
    assert.equal(slides[0].at,0)
    for (const [i,shot] of slides.entries()) {
      assert.ok(shot.at < duration && shot.alt.trim())
      if (i) {
        assert.ok(shot.at > slides[i-1].at && cues.some(c => c.at === shot.at))
        assert.notEqual(shot.file,slides[i-1].file)
      }
      if (used.has(shot.file)) continue
      const data = readFileSync(path.join(folder,shot.file))
      assert.equal(data.toString('ascii',8,12),'WEBP')
      used.add(shot.file)
    }
  }
  assert.deepEqual([...used].sort(),files.filter(f=>f.endsWith('.webp')).sort())
  const bilingual = tracks[2]
  for(const shot of bilingual.slides.slice(1)){
    assert.ok(bilingual.cues.find(c=>c.at===shot.at).reading, 'Hold the Japanese shot through its English gloss')
  }
})
function setup(resume) {
  const audio = {
    currentTime:0, paused:true,
    get src(){return this.file},
    set src(path){this.file=path; this.currentTime=0},
    play(){this.paused=false},
    pause(){this.paused=true},
    removeAttribute(){delete this.file},
    load(){}
  }
  const ui = {}
  const deck = playlist(tracks,'lesson/',s=>Object.assign(ui,s),resume,audio)
  return {audio,ui,deck}
}
test('a tap before metadata is ready survives an early time update and a second tap', () => {
  const {audio,ui,deck}=setup()
  let time=0
  audio.readyState=0
  Object.defineProperty(audio,'currentTime',{
    get:()=>time, set:value=>{ if (audio.readyState) time=value }
  })
  try {
    deck.seek(tracks[0].cues[4].at)
    const target=tracks[0].cues[8].at
    deck.seek(target)
    audio.ontimeupdate()
    assert.equal(ui.position,target)
    audio.readyState=1
    audio.onloadedmetadata?.()
    assert.equal(audio.currentTime,target)
    assert.equal(audio.paused,false)
    time+=0.25
    audio.ontimeupdate()
    assert.equal(ui.position,target+0.25)
    assert.equal(ui.line,8)
  } finally { deck.close() }
})

test('a rejected jump uses a seekable local copy and resumes at the latest line', async t => {
  const {audio,ui,deck}=setup()
  const remote=audio.file
  let finish, requested=[]
  t.mock.method(globalThis,'fetch',async url=>{
    requested.push(url)
    return {ok:true,blob:()=>new Promise(resolve=>{finish=()=>resolve(new Blob(['mp3']))})}
  })
  const revoke=t.mock.method(URL,'revokeObjectURL')
  // Some hosts return the full MP3 for every range request, so a native
  // seek appears to work initially but the clock snaps back to zero.
  try {
    audio.readyState=4
    deck.seek(tracks[0].cues[4].at)
    audio.currentTime=0
    audio.onseeked?.()
    audio.ontimeupdate()
    assert.equal(ui.line,4)
    await Promise.resolve()
    assert.deepEqual(requested,[remote])
    const target=tracks[0].cues[7].at
    deck.seek(target)
    audio.readyState=0
    finish()
    await new Promise(resolve=>setImmediate(resolve))
    const local=audio.file
    assert.match(local,/^blob:/)
    audio.readyState=1
    audio.onloadedmetadata?.()
    assert.equal(audio.currentTime,target)
    assert.equal(ui.line,7)
    assert.equal(audio.playbackRate,1)
    assert.equal(audio.paused,false)
    deck.load(1)
    assert.equal(revoke.mock.calls[0].arguments[0],local)
    assert.equal(requested.length,1)
  } finally { deck.close() }
})
test('a paused jump on a host without byte ranges stays paused and still seeks', async t => {
  const {audio,ui,deck}=setup()
  const fetchChapter=t.mock.method(globalThis,'fetch',async ()=>new Response('mp3'))
  audio.readyState=4
  audio.seekable={length:0}
  try {
    deck.seek(tracks[0].cues[6].at)
    deck.pause()
    deck.seek(tracks[0].cues[3].at,false)
    await new Promise(resolve=>setImmediate(resolve))
    assert.match(audio.file,/^blob:/)
    audio.onloadedmetadata()
    assert.equal(audio.currentTime,tracks[0].cues[3].at)
    assert.ok(audio.paused && !ui.playing)
    deck.play()
    deck.seek(tracks[0].cues[1].at)
    assert.equal(audio.currentTime,tracks[0].cues[1].at)
    assert.equal(fetchChapter.mock.callCount(),1)
  } finally { deck.close() }
})

test('a late response cannot replace a different chapter or restart a closed player', async t => {
  const {audio,ui,deck}=setup()
  const requests=[]
  t.mock.method(globalThis,'fetch',(_url,{signal})=>new Promise(resolve=>{
    requests.push({signal,finish:()=>resolve(new Response('mp3'))})
  }))
  audio.readyState=4
  audio.seekable={length:0}
  deck.seek(17)
  deck.load(2)
  assert.ok(requests[0].signal.aborted)
  requests[0].finish()
  await new Promise(resolve=>setImmediate(resolve))
  assert.match(audio.file,/03-meaning\.mp3/)
  assert.equal(ui.index,2)
  deck.seek(12)
  deck.close()
  assert.ok(requests[1].signal.aborted)
  requests[1].finish()
  await new Promise(resolve=>setImmediate(resolve))
  assert.ok(!audio.file && audio.paused)
})

test('a missed backward jump can retry after a network error without losing the cue', async t => {
  const {audio,ui,deck}=setup()
  const download=t.mock.method(globalThis,'fetch',async ()=>new Response('',{status:503}))
  const target=tracks[0].cues[2].at
  audio.readyState=4
  Object.defineProperty(audio,'currentTime',{get:()=>29,set(){},configurable:true})
  try {
    deck.seek(target)
    await new Promise(resolve=>setImmediate(resolve))
    assert.ok(ui.error && !ui.playing)
    audio.ontimeupdate()
    assert.equal(download.mock.callCount(),1)
    assert.equal(ui.position,target)
    Object.defineProperty(audio,'currentTime',{value:0,writable:true})
    deck.play()
    assert.equal(audio.currentTime,target)
    assert.ok(ui.playing && !ui.error)
  } finally { deck.close() }
})

test('each chapter advances once and reaching the end stops before practice', () => {
  const {audio,ui,deck}=setup()
  assert.equal(audio.paused,true)
  deck.play()
  for(const [n,t] of tracks.entries()){
    assert.equal(ui.index,n)
    assert.equal(audio.file,'lesson/'+t.file+'?v='+t.audioRevision)
    assert.equal(audio.paused,false)
    const stale=audio.onended
    audio.onended()
    stale()
  }
  assert.ok(ui.finished && audio.paused)
  deck.play()
  assert.equal(ui.index,7)
  assert.equal(audio.currentTime,0)
  assert.ok(ui.playing)
  deck.close()
})
test('switching recordings retains chapter and line loops, without stretching speech', () => {
  const {audio,ui,deck}=setup({index:2,position:5})
  try {
    assert.equal(audio.currentTime,5)
    deck.play()
    deck.changeRepeat('chapter')
    audio.onended()
    assert.equal(ui.index,2)
    assert.equal(audio.currentTime,0)
    const line=tracks[2].cues[3]
    deck.seek(line.at)
    deck.changeRepeat('line')
    audio.currentTime=tracks[2].cues[4].at
    audio.ontimeupdate()
    assert.equal(ui.line,3)
    assert.equal(audio.currentTime,line.at)
    const practice = mixes({scene:'practice', examples:'guided'})
    deck.replaceTracks(practice)
    assert.equal(ui.line,3)
    assert.equal(ui.repeat,'line')
    assert.equal(audio.currentTime,practice[2].cues[3].at)
    assert.ok(ui.playing && !audio.paused)
    assert.match(audio.file,/03-meaning-practice.mp3/)
    deck.load(7)
    assert.equal(ui.repeat,'off')
    assert.match(audio.file,/08-replay-practice.mp3/)
    assert.equal(audio.playbackRate,1)
    deck.pause()
    deck.seek(2,false)
    assert.equal(audio.currentTime,2)
    assert.equal(audio.paused,true)
  } finally { deck.close() }
})
test('errors can be retried and leaving the lesson cancels late media events', async () => {
  const {audio,ui,deck}=setup({index:400,position:-9})
  assert.equal(ui.index,0)
  assert.equal(ui.position,0)
  audio.play=()=>Promise.reject(new Error('offline'))
  deck.play()
  await Promise.resolve()
  assert.ok(ui.error && !ui.playing)
  audio.play=()=>{audio.paused=false}
  deck.play()
  assert.ok(!ui.error && ui.playing)
  const done=audio.onended, fail=audio.onerror
  deck.load(4)
  done();fail()
  assert.equal(ui.index,4)
  assert.ok(!ui.error)
  const old=audio.onended
  deck.close()
  old()
  assert.equal(ui.index,4)
  assert.ok(!audio.file && audio.paused)
})

function stationMixes(id,cast,byteRate) {
  const lesson = audioLessons.get(id)
  const folder = path.join(dir,lesson.path)
  const series = mixes({scene:'natural',examples:'guided'},lesson)
  const order = t=>Array.from(t.cues.filter(c=>c.model),c=>c.model)
  assert.equal(series.length,8)
  assert.deepEqual(Array.from(series[1].cues,c=>c.who),cast)
  assert.deepEqual(Array.from(series[lesson.replay].cues,c=>c.who),cast)
  assert.deepEqual(order(series[1]),order(series[lesson.replay]))
  assert.deepEqual(order(series[1]),order(series[2]))
  assert.deepEqual(Array.from(series[2].cues.filter(c=>c.translation),c=>c.translation),order(series[1]))
  assert.equal(series.flatMap(t=>t.cues).filter(c=>c.who==='Your turn').length,8)
  const files = new Set()
  for (const t of lesson.chapters) {
    for (const {file,duration,audioRevision} of [t,...Object.values(t.versions||{})]) {
      files.add(file)
      const data = readFileSync(path.join(folder,file))
      assert.equal(data.toString('ascii',0,3),'ID3')
      assert.equal(audioRevision,createHash('sha256').update(data).digest('hex').slice(0,12),file)
      assert.ok(Math.abs(data.length/byteRate-duration)<.18,file)
    }
    for (const shot of t.slides) {
      if (!shot.file.startsWith('../')) files.add(shot.file)
      assert.ok(shot.alt)
      assert.equal(readFileSync(path.join(folder,shot.file)).toString('ascii',8,12),'WEBP')
    }
    for (const cue of t.cues) assert.doesNotMatch(cue.text,/\[.*?\]/)
  }
  assert.equal([...files].filter(file=>file.endsWith('.mp3')).length,25)
  assert.deepEqual([...files].sort(),readdirSync(folder).sort())
  return series
}

test('Five vowels pairs the opening sounds with the ticket, a bilingual scene and a clean replay',()=>{
  const series = stationMixes('five-vowels',['Ren','Emi'],12000)
  assert.equal(series[0].slides[0].file,'ticket.webp')
  assert.deepEqual(Array.from(series[1].cues,c=>c.model),['question','emiName'])
  const row = series[3].cues.filter(c=>c.model).slice(0,5)
  assert.deepEqual(Array.from(row,c=>c.text),['あ','い','う','え','お'])
  assert.ok(row.every(c=>c.take==='clear'))
  const soundItOut = mixes({scene:'practice',examples:'practice'},audioLessons.get('five-vowels'))
  const practiceRow = soundItOut[3].cues.filter(c=>c.model).slice(0,5)
  assert.deepEqual(Array.from(practiceRow,c=>c.text),['あ','い','う','え','お'])
  assert.ok(practiceRow.every(c=>c.take==='practice'))
  assert.ok(series[3].cues.some(c=>c.text==='お' && c.take==='practice'))
  assert.ok(series[4].cues.some(c=>c.text==='え' && c.take==='practice'))
})

test('the station interview has matching cast, bilingual replay, media and guided examples',()=>{
  const series = stationMixes('badge-mix-up',['Haru','Haru','Emi','Ren'],10000)
  const takes = i=>Array.from(series[i].cues,c=>c.take).filter(Boolean)
  assert.deepEqual(takes(3),['clear','natural','clear'])
  assert.deepEqual(takes(4),['practice','natural','natural'])
  assert.deepEqual(takes(5),['practice','clear','clear','natural'])
})
