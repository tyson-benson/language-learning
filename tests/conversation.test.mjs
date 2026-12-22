import assert from 'node:assert/strict'
import test from 'node:test'
import {readFileSync} from 'node:fs'
import vm from 'node:vm'
import course from './audio-data.js'
import {answer, coach, help, key, match, resume, serialize, start} from '../platform/conversation/model.ts'
import {bus, lodge} from '../platform/conversation/scenes.ts'

test('all conversation routes have bounded endings and replay the original cast in their own words', () => {
  for (const scene of [bus, lodge]) {
    const seen = new Set()
    function visit(run) {
      assert.ok(run.history.length <= 6)
      assert.deepEqual(resume(scene, serialize(run)), run)
      seen.add(run.turn)
      const {partner, replies} = run.turn
      if (partner) {
        const rec = course.recordings[partner.clip]
        assert.equal(course.cast[rec.speaker].name, partner.name)
        assert.equal(rec.text, partner.ja)
      }
      if (!replies) {
        assert.ok(coach(run).length > 20)
        return
      }
      assert.ok(run.turn.hint)
      assert.ok(replies.length >= 2)
      for (const option of replies) {
        for (const text of [option.ja, option.reading, ...option.alternatives ?? []])
          assert.equal(match(run.turn, text), option)
        visit(answer(run, option.id, 'choose'))
      }
    }
    visit(start(scene))
    assert.equal(seen.size, Object.keys(scene.turns).length)
  }
})

test('wrong bus destination, polite clarification, second driver and deliberate self-assessment survive a restart', () => {
  let run = answer(start(bus), 'kanazawa', 'choose')
  assert.match(run.last.repair, /ticket/)
  run = answer(help(run, 'hint'), 'aobane', 'type')
  run = answer(help(help(run, 'meaning'), 'meaning'), 'repeat', 'type')
  assert.equal(run.turn.partner.clip, 'B01-card1')
  run = answer(help(run, 'compare'), 'understood', 'speak')
  run = resume(bus, serialize(run))
  assert.deepEqual(run.history.at(-1), {reply:'understood', mode:'speak', aids:['compare']})
  assert.deepEqual(run.history[2].aids, ['meaning'])
  run = answer(answer(run, 'until', 'choose'), 'thanks', 'choose')
  assert.match(run.turn.prompt, /on the bus/)
  assert.match(coach(run), /あおばね/)
  assert.throws(() => answer(run, 'board', 'type'))
})

test('unknown wording is left for comparison, typed readings and common punctuation are accepted', () => {
  const run = start(bus)
  assert.equal(match(run.turn, 'すみません、 アオバネユキ ですか？').id, 'aobane')
  assert.equal(match(run.turn, '青羽行きではありません。'), undefined)
  assert.equal(match(run.turn, '??'), undefined)
  const offered = answer(start(lodge), 'time', 'speak')
  assert.equal(match(offered.turn, '明日の午前１０時ごろですね!').id, 'check')
  assert.equal(answer(answer(offered, 'check', 'type'), 'visit', 'choose').turn, lodge.turns.booked)
  assert.equal(answer(offered, 'confirm', 'type').turn, lodge.turns.booked)
  assert.equal(answer(answer(start(lodge), 'push', 'choose'), 'later', 'choose').turn, lodge.turns.later)
})

test('storage is scene and course specific, only validated reply IDs, mode and aids survive', () => {
  const run = answer(help(start(lodge), 'hint'), 'push', 'speak')
  const raw = serialize(run)
  assert.deepEqual(JSON.parse(raw), {history:[{reply:'push',mode:'speak',aids:['hint']}],aids:[]})
  assert.notEqual(key('ja-aobane', bus), key('ja-aobane', lodge))
  assert.notEqual(key('ja-aobane', bus), key('other', bus))
  assert.deepEqual(resume(bus, raw), start(bus))
  for (const bad of ['null','{',raw.replace('push','constructor'),raw.replace('speak','raw input'),raw.replace('hint','unknown')])
    assert.deepEqual(resume(lodge, bad), start(lodge))
})

test('closing a scene discards late microphone requests and revokes only its own completed takes', async () => {
  const tracks = []
  let grant, received, revoked, starts = 0
  const context = {
    setTimeout, clearTimeout, Blob, lessonGuide:null, stopLines(){}, setStationNoise(){},
    Learning:{player:() => ({stop(){}})}, document:{getElementById:() => null},
    URL:{createObjectURL:() => 'blob:private', revokeObjectURL:url => revoked = url},
    navigator:{mediaDevices:{getUserMedia:() => new Promise(resolve => {
      grant = () => {
        const track = {stop(){ this.stopped = true }}
        tracks.push(track)
        resolve({getTracks:() => [track]})
      }
    })}},
    MediaRecorder:class {
      start() { starts++; this.state = 'recording' }
      stop() {
        this.state = 'inactive'
        queueMicrotask(() => {
          this.ondataavailable({data:new Blob(['sample'])})
          this.onstop()
        })
      }
    }
  }
  context.window = context
  const source = readFileSync(new URL('../web/courses/ja/aobane/audio.js', import.meta.url), 'utf8')
  const createMicrophone = vm.runInNewContext(source + '\ncreateMicrophone', context)
  const microphone = createMicrophone(state => received = state)
  const pending = microphone.toggle()
  microphone.clear()
  grant()
  await pending
  assert.equal(starts, 0)
  assert.ok(tracks[0].stopped)
  const next = microphone.toggle()
  grant()
  await next
  assert.equal(starts, 1)
  await microphone.toggle()
  assert.ok(tracks[1].stopped)
  assert.equal(received.url, 'blob:private')
  assert.equal(revoked, undefined)
  microphone.clear()
  assert.equal(revoked, 'blob:private')
})
