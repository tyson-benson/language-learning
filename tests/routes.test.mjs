import assert from 'node:assert/strict'
import test from 'node:test'
import {resolveCourseLink, resolveTrack} from '../platform/aobane/routes.ts'
import {readCourse} from '../tools/course-reader.cjs'

const content = readCourse('ja-aobane')
const route = search => resolveCourseLink(search, content)
const link = lesson => route('?lesson=' + encodeURIComponent(lesson))

test('track hashes distinguish a course track from a curriculum level', () => {
  assert.deepEqual(resolveTrack('#core/advanced',content), {track:0,level:2})
  assert.deepEqual(resolveTrack('#love/intermediate',content), {track:3,level:1})
  assert.deepEqual(resolveTrack('#snow',content), {track:2,level:-1})
  assert.deepEqual(resolveTrack('#fandom/unknown',content), {track:1,level:-1})
  assert.deepEqual(resolveTrack('#missing/beginner',content), {track:-1,level:-1})
})

test('every recording slug and its permanent ID select the same player before practice', () => {
  for (const audio of content.audioLessons.values()) {
    const session = content.courseMap.aliases['lesson:' + audio.id]
    assert.ok(session)
    const expected = {kind:'audio',id:audio.id,packageId:audio.sessionId,reference:undefined}
    assert.deepEqual(link(audio.id),expected)
    assert.deepEqual(link(session),expected)
  }
  assert.equal(link('B01-E01-S009').packageId,'B01-E01-S009')
  assert.equal(link('club-chat').packageId,undefined)
})

test('activity aliases keep the learner in practice, including the original bus scene', () => {
  const players = new Set(Array.from(content.audioLessons.values(),a=>a.practice))
  for (const [index,arrival] of content.arrivals.entries()) {
    if (arrival.id === arrival.sessionId && players.has(arrival.id)) continue
    const result = link(arrival.id)
    assert.equal(result.kind,'arrival')
    assert.equal(result.index,index)
    assert.equal(result.packageId,arrival.kind === 'sequence' ? arrival.sessionId : undefined)
    if (!players.has(arrival.id)) assert.deepEqual(link(arrival.sessionId),result)
  }
  for (const [index,scene] of content.scenes.entries()) {
    if (scene.ref === scene.sessionId && players.has(scene.ref)) continue
    assert.deepEqual(link(scene.ref),{kind:'pilot',index,reference:undefined})
    if (!players.has(scene.ref)) assert.deepEqual(link(scene.sessionId),link(scene.ref))
  }
  assert.equal(link('B01-01').packageId,undefined)
  assert.equal(link('B01-09').packageId,'B01-E01-S009')
  assert.equal(link('B01').kind,'pilot')
  assert.deepEqual(link('B01-E01-S002'),link('five-vowels'))
  assert.equal(link('five-vowels').packageId,'B01-E01-S002')
  assert.equal(link('B01-02').packageId,undefined)
  assert.equal(link('B01-03').kind,'arrival')
  assert.deepEqual(link('FB02-E02-S001'),link('FB02'))
})

test('only authored references and lesson packages can be requested', () => {
  assert.equal(route('?view=classic&lesson=meet-ren&reference=desu').reference,'desu')
  assert.equal(route('?lesson=FB02&reference=ways%3AFB02-2').reference,'ways:FB02-2')
  assert.equal(route('?reference=topics').reference,'topics')
  assert.equal(route('?reference=ways:missing').reference,undefined)
  assert.equal(route('?reference=unknown').reference,undefined)
  for (const id of ['', 'constructor', '../B01-E01-S009', 'B01-E01-S099']) {
    const result = link(id)
    assert.equal(result.kind,'home')
    assert.equal(result.packageId,undefined)
  }
})

test('canonical IDs without compatibility keys open sibling activities and the right audio package', () => {
  const sessions = new Map()
  const aliases = {}
  const audioLessons = new Map()
  const arrivals = []
  const open = id => resolveCourseLink('?lesson='+id,{...content,courseMap:{aliases},sessions,audioLessons,arrivals})
  for (const [index,id] of ['B01-E02-S002','B01-E02-S001'].entries()) {
    sessions.set(id,{id,key:id,index,kind:'pilot'})
    assert.deepEqual(open(id),{kind:'pilot',index,reference:undefined})
  }
  const station = 'B01-E02-S003'
  arrivals.push({kind:'station'})
  sessions.set(station,{id:station,key:station,index:0,kind:'arrival'})
  assert.deepEqual(open(station),{kind:'arrival',index:0,packageId:undefined,reference:undefined})
  for (const [slug,id] of [['first','B01-E02-S004'],['second','B01-E02-S005']]) {
    const index = arrivals.push({kind:'sequence'}) - 1
    sessions.set(id,{id,key:id,index,kind:'arrival',packageId:id})
    aliases['lesson:'+slug]=id
    audioLessons.set(slug,{id:slug,practice:id})
    const expected = {kind:'audio',id:slug,packageId:id,reference:undefined}
    assert.deepEqual(open(id),expected)
    assert.deepEqual(open(slug),expected)
  }
})
