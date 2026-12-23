import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {readCourse} from '../tools/course-reader.cjs'
import {cards,castIndex} from '../platform/cast/model.ts'
import {aobane} from '../platform/aobane/adapter.ts'

const data = file => JSON.parse(readFileSync('courses/ja/aobane/shared/cast-'+file+'.json','utf8'))
const sheets = data('profiles'), credits = data('appearances')
const content = readCourse('ja-aobane',undefined,{lazy:true})
const {reader} = aobane({
  content,course:{root:'classes/'},times:{},mediaURL:url=>url,
  progress:()=>({sessions:[],arrivals:{}}),duration:()=>'',bookmark:()=>undefined
})
const sessions = new Map(reader.tracks.flatMap(t=>reader.sessions(t.id)).map(s=>[s.id,s]))
const {people} = castIndex(sheets,credits,content,sessions)
const find = (query='',track='',available=false) => cards(people,track,query,available)

test('the cast maps every released session and links only to real, distinct story destinations',()=>{
  assert.equal(new Set(sheets.map(s=>s.sheet)).size,sheets.length)
  assert.equal(people.length,52)
  assert.deepEqual(people.map(p=>p.id).sort(),Object.keys(credits).sort())
  const linked = new Set()
  for (const person of people) {
    const {id,stories} = person
    assert.ok(stories.length,id)
    for (const [kind,keys] of Object.entries(credits[id])) {
      assert.equal(keys.length,new Set(keys).size,id)
      for (const key of keys) {
        if (kind==='sessions') {
          assert.ok(sessions.has(key),id+' '+key)
          linked.add(key)
        } else if (kind==='episodes') {
          assert.equal(content.courseMap.episodes.get(key)?.sessions.length,0,id+' '+key)
        } else {
          assert.equal(kind,'modules')
          assert.ok(content.courseMap.byId.has(key),id+' '+key)
        }
      }
    }
  }
  assert.deepEqual(linked,new Set(content.sessions.keys()))
})

test('on and off duty Ren share one profile in story order while the apprentice remains distinct',()=>{
  const ren = people.find(p=>p.id==='ren')
  assert.equal(ren.looks.length,2)
  assert.equal(find('レン','love')[0].look.sheet,'love')
  assert.equal(find('れん','core')[0].look.sheet,'station')
  assert.notEqual(ren,people.find(p=>p.id==='apprentice-ren'))
  assert.ok(find('sota').some(c=>c.person.id==='sota'))
  assert.equal(find('Aki')[0].person.id,'aki')
  assert.ok(!find('Two beats','love').some(c=>c.person.id==='ren'))
  assert.ok(find('two beats').some(c=>c.person.id==='ellie'))
  const b01 = find('Ellie')[0].person.stories[0].sessions
  assert.equal(b01[2].title,'Two beats')
  assert.ok(b01.every(s=>s.audio))
  assert.deepEqual([...new Set(b01.map(s=>s.id.slice(4,7)))],['E01','E02','E03','E04','E05'])
  assert.ok(find('','fandom',true).every(c=>c.lessons>0))
  assert.ok(!find('','fandom',true).some(c=>c.person.id==='apprentice-ren'))
})

test('each reader chapter opens by its original slot and only for its participants',()=>{
  for (const person of people) {
    const slots = person.stories.flatMap(s=>s.chapter===undefined ? [] : [s.chapter])
    assert.deepEqual(slots,['aki','ren'].includes(person.id) ? Array.from(content.courseMap.readingOrder) : [])
  }
})
