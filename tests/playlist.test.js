const test = require('node:test')
const assert = require('node:assert/strict')
const {readFileSync, readdirSync} = require('node:fs')
const {createHash} = require('node:crypto')
const path = require('node:path')
const vm = require('node:vm')
const {playlist} = require('../web/shared/platform')
const dir = path.join(__dirname,'../web/courses/ja/aobane')
const tracks = vm.runInNewContext(readFileSync(path.join(dir, 'meet-ren.js'),'utf8')+';meetRen')
const folder = path.join(dir, 'lessons/meet-ren')
const files = readdirSync(folder)
test('eight complete tracks, six Japanese lines, six English glosses and a clean replay', () => {
  assert.equal(tracks.length,8)
  assert.deepEqual(Array.from(tracks,t=>t.file).sort(),files.filter(f=>f.endsWith('.mp3')).sort())
  for (const t of tracks) {
    const data = readFileSync(path.join(folder,t.file))
    assert.equal(t.audioRevision, createHash('sha256').update(data).digest('hex').slice(0,12), t.file)
    assert.equal(data.toString('ascii',0,3),'ID3')
    assert.ok(Math.abs(data.length/12000 - t.duration)<.18, t.file)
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
    deck.speed(.5)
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
    assert.equal(audio.playbackRate,.5)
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
test('speed preserves pitch, chapter repeats and line loops stay within the chosen cue', () => {
  const {audio,ui,deck}=setup({index:2,position:5})
  try {
    assert.equal(audio.currentTime,5)
    deck.speed(.5)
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
    deck.load(7)
    assert.equal(ui.repeat,'off')
    assert.equal(audio.playbackRate,.5)
    assert.ok(audio.preservesPitch)
    deck.speed(1)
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
