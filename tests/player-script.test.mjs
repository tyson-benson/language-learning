import assert from 'node:assert/strict'
import test from 'node:test'
import {script} from '../platform/player/script.ts'
import data from './audio-data.js'

const {WordGuide, audioLessons, lessonMixes} = data
const project = lesson => script({
  parts:WordGuide.parts, labels:{natural:'Natural',clear:'Clear',practice:'Practice'},
  clock:t=>String(t), finish:lesson.finish, leadIn:lesson.leadIn
})
const plain = parts => parts.map(p=>typeof p==='string' ? p : p.text).join('')

test('the Angular transcript has a single ordered jump per spoken cue across every lesson and take',()=>{
  for (const lesson of audioLessons.values()) for (const scene of ['natural','clear','practice']) {
    const tracks = lessonMixes({scene,examples:'guided'},lesson)
    const render = project(lesson)
    let previous
    for (const [index,track] of tracks.entries()) {
      for (const [line,cue] of track.cues.entries()) {
        const state = {track,index,line,word:-1,mark:-1,finished:false,dialogue:lesson.short ? tracks : undefined}
        const frame = render(state)
        if (previous && (lesson.short || line>0)) assert.equal(frame.transcript,previous)
        previous = frame.transcript
        const jumps = frame.transcript.flatMap(row => row.translation ? [row.index,row.translation.index] : [row.index])
        assert.deepEqual(Array.from(jumps),Array.from({length:lesson.short ? tracks.length : track.cues.length},(_,i)=>i))
        const row = frame.transcript.find(r=>r.index===frame.pair)
        assert.ok(row)
        assert.equal(frame.active,lesson.short ? index : line)
        assert.equal(frame.slot,null)
        if (cue.translation) {
          assert.equal(row.translation.index,line)
          assert.equal(plain(row.gloss),cue.text)
          assert.equal(plain(frame.caption.gloss),cue.text)
          assert.equal(frame.caption.reading,track.cues[line-1].reading)
        } else {
          assert.equal(plain(frame.caption.words),cue.text)
          assert.equal(row.words ? plain(row.words) : row.text,cue.text)
        }
        if (cue.pair) assert.equal(plain(row.gloss),plain(frame.caption.gloss))
      }
    }
  }
})

test('English word order, unlinked context, pauses and the final line retain the right highlights',()=>{
  const lesson = audioLessons.get('meet-ren')
  const tracks = lessonMixes({scene:'practice',examples:'guided'},lesson)
  const render = project(lesson)
  const state = {index:2,track:tracks[2],line:6,word:0,mark:-1,finished:false}
  const first = render(state)
  assert.equal(first.pair,5)
  assert.equal(first.slot,1)
  const next = render({...state,word:1})
  assert.equal(next.slot,0)
  assert.equal(next.caption,first.caption)
  assert.equal(next.transcript,first.transcript)
  assert.equal(render({...state,word:-1}).slot,null)
  const line = tracks[2].cues.findIndex(c=>c.translation && c.slots.includes(-2))
  assert.ok(line>=0)
  assert.equal(render({...state,line,word:1}).slot,-2)
  const end = render({...state,finished:true})
  assert.equal(end.active,null)
  assert.equal(end.slot,null)
  assert.equal(plain(end.caption.words),lesson.finish)
  assert.equal(end.caption.gloss.length,0)
})

test('a delivery change rebuilds times and beats without carrying over the previous highlight',()=>{
  const lesson = audioLessons.get('meet-ren')
  const render = project(lesson)
  const frame = scene=>render({index:1,track:lessonMixes({scene,examples:'guided'},lesson)[1],
    line:2,word:-1,mark:-1,finished:false})
  const slow = frame('practice')
  const normal = frame('natural')
  assert.ok(slow.caption.beats.length)
  assert.equal(normal.caption.beats.length,0)
  assert.notEqual(normal.transcript,slow.transcript)
  assert.notEqual(normal.transcript[2].label,slow.transcript[2].label)
  assert.equal(normal.slot,null)
})
