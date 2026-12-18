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
const data = vm.runInContext('({cast,recordings,scenes,lessonAudio,chapters,arrivals,curriculum,tracks})',context)
const {cast,recordings,scenes,lessonAudio,chapters,arrivals,curriculum,tracks}=data
test('approved Japanese cast and recorded lines are consistent',()=>{
  assert.equal(Object.keys(cast).length,19)
  assert.equal(new Set(Object.values(cast).map(x=>x.voice_id)).size,19)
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
  assert.equal(new Set(Object.values(recordings).map(x=>x.speaker)).size,19)
})
test('each practice prompt and alternate has a matching recording',()=>{
  const normalize=s=>s.normalize('NFKC').replaceAll('青羽','あおばね').replace(/[、。！？!?…「」\s]/g,'')
  assert.equal(scenes.length,15)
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
    assert.ok(curriculum.find(m=>m.id===s.ref).episodes[s.ep-1])
  }
})
test('arrival checks, models, cards and actor bindings are valid',()=>{
  assert.equal(arrivals.length,8)
  for(const s of arrivals){
    for(const l of s.lines){
      assert.equal(recordings[l.clip].text,l.ja)
      assert.equal(recordings[l.clip].speaker,l.speaker)
    }
    for(const q of [s.listen,s.read]) assert.ok(q.options[q.answer] && q.why)
    assert.ok(s.lines[s.listen.line] && s.lines[s.speak.model])
    for(const card of s.cards) assert.ok(s.lines[card.line])
  }
})
test('curriculum plans and the recorded café scenes are intact',()=>{
  assert.equal(curriculum.length,160)
  assert.equal(curriculum.reduce((n,m)=>n+m.episodes.length,0),800)
  assert.equal(tracks.flatMap(t=>t.hours).reduce((n,h)=>n+h),3900)
  assert.equal(chapters.length,30)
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
      const size = track === 0 ? [10,20,40][band] : 10
      assert.equal(path.items.length, size)
      assert.equal(path.episodes, size * 5)
      assert.equal(path.hours, learningHours[track][band])
      assert.equal(path.moduleHours * size, path.hours)
      if (track===0) {
        assert.equal(path.arcs.length, [2,4,8][band])
        assert.ok(path.arcs.every(arc=>arc.title && arc.focus && arc.entries.length===5))
        assert.equal(path.items.at(-1).module.id, ['B10','I10','A10'][band])
        assert.equal(new Set(path.items.map(m=>m.theme)).size,[10,10,13][band])
      }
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
