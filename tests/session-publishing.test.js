const test = require('node:test')
const assert = require('node:assert/strict')
const vm = require('node:vm')
const {buildFixture,extras,sessions:{second,scene,club}} = require('./session-fixture.cjs')
const released = require('./public-sessions.cjs')
const studioHarness = require('./studio-harness.cjs')
const ProgressIds = require('../web/shared/progress-ids.js')

test('publishing from JSON extends the playable course without changing existing links',async t=>{
  const {reader,plan,read} = buildFixture(t,{extraBus:true})
  const course = file=>read('courses/ja/aobane/'+file)
  const times = vm.runInNewContext(course('study-times.js')+';studyTimes.sessions')
  const {ui,LearningShell} = studioHarness()
  const actions = []
  LearningShell.connect({
    course:{id:'ja-aobane',root:'courses/ja/aobane/'}, catalog:[], content:reader, times,
    progress:()=>({arrivals:{},sessions:[]}), bookmark:()=>{}, duration:()=>'', mediaURL:path=>path,
    openArrival:i=>actions.push(reader.arrivals[i].id), start:i=>actions.push(reader.scenes[i].ref),
    openLesson:(_,slug)=>actions.push(slug)
  })
  const link = key=>LearningShell.resolveCourseLink('?lesson='+key,reader)
  const {sessions,courseMap,GuideData} = reader
  const original = 'B01-E03-S001', sibling = extras.bus.id

  await t.test('all tracks expose manifest order, legacy aliases and generated study times',()=>{
    const listed = new Set()
    for (const track of ui.studio.reader.tracks) {
      const rows = ui.studio.reader.sessions(track.id)
      for (const row of rows) {
        assert.ok(!listed.has(row.id),row.id)
        listed.add(row.id)
        assert.equal(row.time,plan.sessionsById.get(row.id).display,row.id)
      }
      const ids = Array.from(rows,row=>row.id)
      if (track.id==='core') {
        const group = [second.id,scene.id,original,sibling]
        assert.deepEqual(ids.filter(id=>group.includes(id)),group)
      }
      if (track.id==='fandom') {
        const group = ['FB01-E01-S001',club.id]
        assert.deepEqual(ids.filter(id=>group.includes(id)),group)
      }
    }
    assert.deepEqual(listed,new Set(courseMap.sessions.keys()))
    for (const [id,[key]] of Object.entries(released)) {
      const item = sessions.get(id)
      assert.equal(item.key,key)
      const lesson = [...reader.audioLessons.values()].find(a=>a.practice===key)
      if (key===id && lesson) assert.deepEqual(link(key),link(lesson.id))
      else {
        assert.equal(link(key).kind,item.kind)
        assert.equal(link(key).index,item.index)
      }
    }
    assert.equal(link('club-chat').id,'club-chat')
    assert.equal(link('badge-mix-up').id,'badge-mix-up')
  })

  await t.test('each sequence has its own package, linked words, audio route and practice',()=>{
    for (const [{id,title,slug},track] of [[second,'core'],[club,'fandom']]) {
      const item = sessions.get(id)
      assert.equal(item.key,id)
      assert.equal(item.title,title)
      const arrival = reader.arrivals[item.index]
      assert.equal(reader.sequence(arrival).steps[0].id,'A001')
      assert.equal(arrival.cards[0].id,'R001')
      const lesson = reader.audioLessons.get(slug)
      assert.equal(lesson.track,track)
      assert.equal(lesson.practice,id)
      assert.deepEqual(link(slug),link(id))
      assert.equal(link(id).packageId,id)
      assert.equal(link(id).id,slug)
      const cue = lesson.chapters[1].cues[0]
      const line = GuideData.lines.get(cue.model)
      assert.equal(cue.text,'こんにちは。はるです。')
      assert.equal(cue.timings.practice.length,line.ja.length)
      const [,slot] = line.en.find(word=>word[0]==='Haru')
      assert.equal(line.ja[slot].text,'はる')
      ui.studio.media.play(id)
      ui.studio.practice(id)
    }
    assert.deepEqual(actions,[second.slug,second.id,club.slug,club.id])
  })

  await t.test('scenes sharing a recording retain independent routes, cards and progress',()=>{
    const legacySlots = vm.runInNewContext(course('legacy-slots.js')+';legacySlots')
    const ids = ProgressIds.create({...reader,aliases:courseMap.aliases,legacySlots})
    const db = ids.restore({current:0,tracks:[0],sessions:[{done:true}],arrivals:{},
      cards:{'0-0':{stage:4},'intro-8-0':{stage:3}},audioLessons:{'badge-mix-up':{index:1}}})
    assert.equal(db.current,sessions.get(original).index)
    for (const id of [scene.id,sibling]) {
      const {index} = sessions.get(id)
      assert.equal(link(id).kind,'pilot')
      assert.equal(link(id).index,index)
      const row = reader.scenes[index]
      assert.equal(row.ref,id)
      assert.equal(reader.pilotKey(row),'bus')
      assert.ok(row.topics.every(topic=>reader.sheets.has(topic)))
      const line = GuideData.lines.get(reader.lessonAudio[id].phrase)
      assert.equal(line.text,row.phrase)
      assert.equal(line.cuts.length,line.ja.length)
      assert.equal(db.sessions[index].done,undefined)
      db.sessions[index].step=2
      db.cards[index+'-0']={stage:1}
    }
    for (const {id,slug} of [second,club]) {
      db.cards['intro-'+sessions.get(id).index+'-0']={stage:2}
      db.audioLessons[slug]={index:2}
    }
    const loaded = ids.restore(JSON.parse(JSON.stringify(ids.snapshot(db))))
    assert.ok(ids.canSave(loaded))
    assert.deepEqual(loaded.cards,db.cards)
    assert.deepEqual(loaded.sessions,db.sessions)
    const owners = [original,scene.id,sibling,'B01-E01-S009',second.id,club.id]
    assert.deepEqual(new Set(Object.values(loaded.progressIds.cards).map(([id])=>id)),new Set(owners))
    assert.deepEqual(loaded.progressIds.audio,{
      'badge-mix-up':'B01-E01-S009',[second.slug]:second.id,[club.slug]:club.id
    })
  })
})
