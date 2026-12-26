const test = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')
const vm = require('node:vm')
const root = path.join(__dirname,'../web')
const read = file => fs.readFileSync(file,'utf8')
const catalog = vm.runInNewContext(read(path.join(root,'catalog.js'))+';catalog')
test('catalogue entries have usable assets and dedicated course directories', () => {
  const ids=new Set()
  for(const c of catalog) {
    assert.match(c.id,/^[a-z0-9-]+$/)
    assert.ok(!ids.has(c.id))
    ids.add(c.id)
    assert.ok(c.root.startsWith('courses/'+c.language+'/'))
    assert.equal(new Intl.Locale(c.locale).language,c.language)
    for(const asset of [...c.scripts,...c.styles,'mark.svg']){
      const file=path.join(root,c.root,asset)
      assert.ok(fs.statSync(file).isFile(),file)
      if(file.endsWith('.js')) new vm.Script(read(file),{filename:file})
      if(file.endsWith('.css')) for(const m of read(file).matchAll(/url\(([^)]+)\)/g)){
        assert.ok(fs.existsSync(path.resolve(path.dirname(file),m[1])),m[1])
      }
    }
  }
})
const course = catalog.find(c=>c.id==='ja-aobane')
const dir=path.join(root,course.root)
const context = vm.createContext({})
for (const file of course.scripts) {
  if (['arrivals.js','app.js','audio.js'].includes(file)) continue
  vm.runInContext(read(path.join(dir,file)),context,{filename:file})
}
require('./load-packages.cjs')(context,course)
const data = vm.runInContext('({cast,recordings,scenes,lessonAudio,chapters,arrivals,curriculum,tracks})',context)
const {cast,recordings,scenes,lessonAudio,chapters,arrivals,curriculum,tracks}=data
test('approved Japanese cast and recorded lines are consistent',()=>{
  assert.equal(Object.keys(cast).length,21)
  assert.equal(cast['rental-owner'].voice_id,'YtLXDp1ffXOa1EhXx19q')
  assert.equal(cast['guesthouse-host'].voice_id,'xE6NbKmUvY3BhBzNAYsV')
  assert.equal(new Set(Object.values(cast).map(x=>x.voice_id)).size,21)
  assert.equal(cast.kato.voice_id,'bEg9geTboP3ghzJ9Rt3L')
  assert.equal(cast.driver.voice_id,'8FuuqoKHuM48hIEwni5e')
  assert.equal(cast.aki.voice_id,'Lc6d6j9AnAejyJIv0caK')
  const files=fs.readdirSync(path.join(dir,'audio'))
  assert.equal(files.length,Object.keys(recordings).length)
  for(const [id,line] of Object.entries(recordings)){
    assert.ok(cast[line.speaker] && line.text,id)
    const buffer=fs.readFileSync(path.join(dir,'audio',id+'.mp3'))
    assert.ok(buffer.length>1000 && (buffer.toString('ascii',0,3)==='ID3'||buffer[0]===255),id)
  }
  assert.equal(new Set(Object.values(recordings).map(x=>x.speaker)).size,21)
})
test('the manifest and player expose the same sessions and retain every public key',()=>{
  const {sessions,courseMap}=vm.runInContext('CourseReader',context)
  assert.deepEqual([...sessions.keys()].sort(),[...courseMap.sessions.keys()].sort())
  assert.equal(sessions.size,arrivals.length+scenes.length)
  for(const [id,[key]] of Object.entries(require('./public-sessions.cjs'))) {
    assert.equal(sessions.get(id)?.key,key,id)
  }
  for (const {id,key,episodeId,kind,index} of sessions.values()) {
    const row=kind==='arrival'?arrivals[index]:scenes[index]
    assert.equal(row.sessionId,id)
    assert.equal(row.id ?? row.ref,key)
    assert.equal(courseMap.sessions.get(id),episodeId)
  }
})
test('each practice prompt and alternate has a matching recording',()=>{
  const normalize=s=>s.normalize('NFKC').replaceAll('青羽','あおばね').replace(/[、。！？!?…「」\s]/g,'')
  for(const s of scenes){
    const slots=lessonAudio[s.ref]
    const phrases={phrase:s.phrase,listen:s.listen.jp,answer:s.answer,reply:s.reply,last:s.last}
    s.cards.forEach((c,i)=>phrases['card'+i]=c[1])
    if(s.alt) Object.assign(phrases,{'alt.reply':s.alt.reply,'alt.last':s.alt.last})
    for(const [slot,str] of Object.entries(phrases)){
      assert.ok(slots[slot],s.ref+':'+slot)
      assert.equal(normalize(recordings[slots[slot]].text),normalize(str),s.ref+':'+slot)
    }
    for(const quiz of [s.read,s.listen]) assert.ok(quiz.opts[quiz.correct] && quiz.explain)
    assert.ok(curriculum.find(m=>m.id===s.moduleId).episodes[s.ep-1])
  }
})
test('arrival checks, models, cards and actor bindings are valid',()=>{
  for(const s of arrivals){
    for(const l of s.lines){
      assert.equal(recordings[l.clip].text,l.ja)
      assert.equal(recordings[l.clip].speaker,l.speaker)
    }
    if (s.kind==='sequence') {
      const steps = vm.runInContext('CourseReader.sequence',context)(s).steps
      if (s.id==='B01-09') assert.equal(steps.length,15)
      for (const q of steps) {
        if (q.options) assert.ok(q.options[q.answer] && q.feedback)
        for (const clip of [...q.clips||[],...q.models||[]]) assert.ok(recordings[clip],clip)
      }
    } else {
      for(const q of [s.listen,s.read]) assert.ok(q.options[q.answer] && q.why)
      assert.ok(s.lines[s.listen.line] && s.lines[s.speak.model])
    }
    for(const card of s.cards) assert.ok(s.lines[card.line])
  }
})
test('curriculum plans and the recorded café scenes are intact',()=>{
  assert.equal(curriculum.length,212)
  assert.equal(curriculum.reduce((n,m)=>n+m.episodes.length,0),1060)
  assert.equal(tracks.flatMap(t=>t.hours).reduce((n,h)=>n+h),3900)
  assert.equal(chapters.length,50)
  for(const ref of ['LB01','LB04','LI05','LA07']){
    const scene=chapters.find(c=>c.id===ref)
    for(const [who,text] of scene.lines)
      assert.ok(Object.values(recordings).some(r=>cast[r.speaker].name===who && r.text===text),ref+' '+text)
  }
})

test('the web directory contains playable assets instead of Git LFS pointers', () => {
  function check(folder) {
    for (const entry of fs.readdirSync(folder, {withFileTypes:true})) {
      const file = path.join(folder, entry.name)
      if (entry.isDirectory()) check(file)
      else if (entry.isFile() && fs.statSync(file).size <= 1024) {
        assert.doesNotMatch(read(file), /^version https:\/\/git-lfs\.github\.com\/spec\/v1\r?\n/,
          'Run git lfs pull before serving ' + path.relative(root, file))
      }
    }
  }
  check(root)
})

test('each plan has one place in the course and a complete five-episode sequence', () => {
  const {courseMap, modulePace} = vm.runInContext('({courseMap,modulePace})',context)
  const seen = new Set()
  const learningHours = [[200,500,1000],[100,200,300],[200,300,500],[100,200,300]]
  assert.equal(modulePace.reduce((n, [,hours])=>n+hours, 0), 25)
  for (const [track,paths] of courseMap.paths.entries()) {
    for (const [band,path] of paths.entries()) {
      const size = [[10,20,40],[10,16,24],[10,12,20],[10,16,24]][track][band]
      const arcCount = [[2,4,8],[2,4,6],[2,3,4],[2,4,6]][track][band]
      assert.equal(path.items.length, size)
      assert.equal(path.episodes, size * 5)
      assert.equal(path.hours, learningHours[track][band])
      assert.equal(path.moduleHours * size, path.hours)
      assert.equal(path.arcs.length,arcCount)
      assert.ok(path.arcs.every(arc=>arc.title && arc.focus && arc.entries.length===size/arcCount))
      assert.equal(path.items.at(-1).module.id,['','F','S','L'][track]+['B10','I10','A10'][band])
      assert.equal(path.moduleHours,paths[0].moduleHours * (band===0 ? 1 : 1.25))
      assert.equal(path.pace.reduce((n,[,hours])=>n+hours*60,0),path.moduleHours*60)
      assert.ok(path.items.every(m=>m.theme.trim()))
      if (track===0) assert.equal(new Set(path.items.map(m=>m.theme)).size,[10,10,13][band])
      for (const [i,item] of path.items.entries()) {
        const m=item.module
        assert.ok(!seen.has(m.id),m.id)
        seen.add(m.id)
        assert.equal(courseMap.byId.get(m.id),item)
        assert.equal(item.number,i+1)
        assert.equal(item.track,track)
        assert.equal(item.band,band)
        assert.equal(m.id.slice(0,-2),['','F','S','L'][track]+'BIA'[band])
        assert.equal(m.episodes.length,5,m.id)
        for(const key of ['title','story','reading','listening','speaking','language','script','checkpoint'])
          assert.ok(m[key]?.trim(),m.id+' '+key)
        for(const e of m.episodes) {
          assert.ok(e.title.trim() && e.task.trim() && e.gloss.trim(), m.id)
          assert.match(e.example,/[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}]/u, m.id)
        }
      }
    }
  }
  assert.deepEqual([...seen].sort(), Array.from(curriculum,m=>m.id).sort())
})


test('the love story follows its curriculum while keeping the original 30 chapter slots',()=>{
  const {readingOrder, paths}=vm.runInContext('courseMap',context)
  const story=paths[tracks.findIndex(t=>t.id==='love')].flatMap(p=>p.items)
  assert.equal(story.length, chapters.length)
  assert.equal(new Set(readingOrder).size, chapters.length)
  assert.deepEqual(Array.from(readingOrder,n=>chapters[n].id),Array.from(story,m=>m.module.id))
  assert.equal(readingOrder.at(-1),29)
  for(const [n,c] of chapters.entries()) {
    if(n<30) assert.equal(c.id, 'L'+'BIA'[Math.floor(n/10)]+String(1+n%10).padStart(2,'0'))
    assert.ok(c.setting.trim() && c.note.trim(),c.id)
    assert.equal(c.lines.length,4)
    assert.deepEqual([...new Set(c.lines.map(l=>l[0]))].sort(),['Aki','Ren'])
    for(const [,japanese,english] of c.lines){
      assert.match(japanese,/[\p{Script=Hiragana}\p{Script=Katakana}\p{Script=Han}]/u,c.id)
      assert.ok(english.trim(),c.id)
    }
  }
})
