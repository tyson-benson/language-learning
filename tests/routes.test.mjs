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
  for (const [index,arrival] of content.arrivals.entries()) {
    const result = link(arrival.id)
    assert.equal(result.kind,'arrival')
    assert.equal(result.index,index)
    assert.equal(result.packageId,arrival.id === 'B01-09' ? 'B01-E01-S009' : undefined)
  }
  for (const [index,scene] of content.scenes.entries()) {
    assert.deepEqual(link(scene.ref),{kind:'pilot',index,reference:undefined})
  }
  assert.deepEqual(link('B01-E03-S001'),link('B01'))
  assert.deepEqual(link('B01-E01-S002'),link('B01-02'))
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
