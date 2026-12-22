import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readCourse} from '../tools/course-reader.cjs'
import {curriculum, filterArcs, moduleDetails} from '../platform/curriculum/model.ts'

const content = readCourse('ja-aobane')
const api = {
  ...content, track: content.tracks[0], level: 0, trackTime: '1,700 planned hours',
  paths: content.courseMap.paths[0], times: {levels:{}, modules:{}, episodes:{}},
  arrivalEpisode: 'B01-E01', audio: [...content.audioLessons.values()],
  topics: content.foundationTopics, ways: content.entries, labels: {p:'Everyday polite'}
}

test('Curriculum distinguishes measured time from plans and keeps arc numbers after filtering', () => {
  const plan = curriculum({...api, times:{...api.times, levels:{'core-Beginner':{time:'55 min', complete:false}}}})
  assert.equal(plan.overview, '1,700 planned hours · 70 modules · 350 episodes')
  assert.equal(plan.duration,'200 hours · 10 modules · 50 episodes planned')
  assert.match(plan.available, /55 min/)
  assert.equal(filterArcs(plan, 'arc-1').arcs[0].number, 2)
  const measured = curriculum({...api, times:{...api.times, levels:{'core-Beginner':{time:'201 h', complete:true}}}})
  assert.equal(measured.duration, 'About 201 h · 10 modules · 50 episodes')
  assert.equal(measured.available,'')
})

test('Every story arc, theme, topic, register and episode can be found in the reader', () => {
  const ids = new Set()
  for (const [index, track] of content.tracks.entries()) {
    const paths = content.courseMap.paths[index]
    for (const [level, path] of paths.entries()) {
      const plan = curriculum({...api, track, paths, level})
      assert.equal(filterArcs(plan, '').count, path.items.length)
      assert.equal(plan.themes.reduce((n, theme) => n + filterArcs(plan, theme).count, 0), path.items.length)
      for (const arc of plan.arcs) {
        assert.equal(filterArcs(plan, arc.key).count, arc.entries.length)
        for (const item of arc.entries) {
          const {topics, episodes} = moduleDetails(api, item.module)
          assert.ok(topics.length > 0 && topics.every(topic => topic.title))
          for (const e of episodes) {
            assert.ok(e.style)
            ids.add(e.id)
          }
        }
      }
    }
  }
  assert.equal(ids.size, 1060)
})

test('Episode order never determines card, performance, pilot, or comparison identity', () => {
  const module = api.paths[0].items[0].module
  const reordered = {...module, episodes:[...module.episodes].reverse()}
  const result = moduleDetails(api, reordered)
  const first = result.episodes[0], last = result.episodes.at(-1)
  assert.match(first.heading,/^Independent task/)
  assert.match(last.heading,/^Episode 5/)
  assert.equal(last.card,'ex-B01-0')
  assert.equal(last.ways,'ways:B01-1')
  assert.equal(last.label,'Everyday polite')
  const arrivals = content.arrivals.filter(item=>item.episodeId===last.id)
  assert.equal(last.stationCount,arrivals.length===last.sessions.length ? arrivals.length : 0)
  const recordings = [...last.sessions].flatMap(id=>api.audio.filter(a=>a.practice===api.sessions.get(id).key))
  assert.deepEqual(last.audio.map(a=>a.id),recordings.map(a=>a.id))
  const bus = result.episodes.find(e=>e.id==='B01-E03')
  assert.ok(bus.activities.some(a=>a.id==='B01-E03-S001' && a.key==='B01'))
})

test('Sibling practices and recordings follow the manifest independently of slot and catalogue order', () => {
  const module = api.paths[0].items[0].module
  const episode = module.episodes.find(e=>e.id==='B01-E03')
  const bus = api.sessions.get('B01-E03-S001')
  const pilot = {...bus, id:'B01-E03-S004', key:'B01-E03-S004', title:'Another scene', index:7}
  const station = {...bus, id:'B01-E03-S002', key:'B01-E03-S002', title:'Station', kind:'arrival', index:12}
  const sequence = {...station, id:'B01-E03-S003', key:'B01-E03-S003', title:'Sequence', index:11}
  const sessions = new Map([bus,station,sequence,pilot].map(item=>[item.id,item]))
  const audio = [station,sequence].map(item=>({id:item.title,practice:item.key,title:item.title}))
  const ids = [pilot.id,sequence.id,bus.id,station.id]
  const source = {...module, episodes:[{...episode,sessions:ids}]}
  const [result] = moduleDetails({...api,sessions,audio},source).episodes
  assert.deepEqual(result.activities.map(item=>item.id),ids)
  assert.deepEqual(result.audio.map(a=>a.practice),[sequence.key,station.key])
  assert.equal(result.stationCount,0)
  const [mixed] = moduleDetails({...api,sessions,audio,arrivalEpisode:episode.id},source).episodes
  assert.equal(mixed.stationCount,0)
  assert.deepEqual(mixed.activities.map(item=>item.id),ids)
  sessions.set(pilot.id,{...pilot,episodeId:'B01-E02'})
  assert.throws(()=>moduleDetails({...api,sessions,audio},source),/Invalid session B01-E03-S004/)
})
