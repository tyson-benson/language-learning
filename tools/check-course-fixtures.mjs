// Feed the independent design reference the same published lesson content.
// Read data from the course, never from the candidate UI. Leave both sets of
// styles and all candidate controls intact, including every added row.
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {runInNewContext} from 'node:vm'
import {readCourse} from './course-reader.cjs'

const root = 'courses/ja/aobane/'
let fixture
function content() {
  if (fixture) return fixture
  const {courseMap,sessions,levels,audioLessons,arrivals} = readCourse('ja-aobane',undefined,{lazy:true})
  const times = runInNewContext(readFileSync('web/'+root+'study-times.js','utf8')+';studyTimes')
  const audio = new Map([...audioLessons.values()].map(a=>[a.practice,a]))
  const rows = Array.from(courseMap.paths[0]).flatMap((band,i)=>band.items.flatMap(item=>
    item.module.episodes.flatMap(episode=>episode.sessions.map(id=>{
      const {key,kind,title} = sessions.get(id)
      const row = {id,key,kind,title,level:levels[i],time:times.sessions[key],episode:episode.id}
      const lesson = audio.get(key)
      if (lesson) {
        const seconds = Math.round((lesson.summary ?? lesson.chapters)
          .reduce((sum,t)=>sum+(t.versions?.guided?.duration ?? t.duration),0))
        row.audio = {slug:lesson.id,title:lesson.title,image:root+lesson.cover,
          duration:Math.floor(seconds/60)+':'+String(seconds%60).padStart(2,'0')}
      }
      return row
    }))))
  const log = arrivals.filter(s=>courseMap.byId.get(s.moduleId).track===0).map(s=>s.id)
  return fixture = {rows,log,times}
}

// Update only the minute estimates before the old renderer builds the screen.
export async function referenceTimes(page) {
  await page.evaluate(times=>Object.assign(studyTimes,times),content().times)
}

export async function referenceLearn(page) {
  const {rows} = content()
  const recordings = rows.filter(row=>row.audio)
  const added = recordings.filter(row=>!['meet-ren','badge-mix-up'].includes(row.audio.slug))
  for (const image of new Set(added.map(row=>row.audio.image))) {
    await page.route('**/'+image,route=>route.fulfill({path:'web/'+image,contentType:'image/webp'}))
  }
  await page.locator('studio-learn').evaluate((host,{rows,recordings})=>{
    const episodes = host.querySelector('.episodes')
    const first = episodes.firstElementChild
    for (const [i,{title,level,audio}] of recordings.entries()) {
      if (['meet-ren','badge-mix-up'].includes(audio.slug)) continue
      const card = first.cloneNode(true)
      card.querySelector('b').textContent=audio.title
      card.querySelector('small').textContent=level
      card.querySelector('.duration').textContent='Play audio · '+audio.duration
      card.querySelector('img').src=audio.image
      card.querySelector('.practise').setAttribute('aria-label','Start practice · '+title)
      episodes.insertBefore(card,episodes.children[i] ?? null)
    }
    for (const [i,button] of host.querySelectorAll('.session').entries()) {
      if (button.querySelector('b').textContent!==rows[i].title) throw Error('Reference practice order changed')
      button.querySelector('small').textContent=rows[i].level+' · '+rows[i].time
    }
    const count = host.querySelector('.summary button b')
    count.textContent=count.textContent.replace(/of \d+ complete/,'of '+rows.length+' complete')
    host.querySelector('.expand').textContent='Show all '+rows.length+' sessions'
  },{rows,recordings})
}

export async function checkRecordingControls(page) {
  const {rows} = content()
  const expected = rows.filter(row=>row.audio).map(({id,title,audio})=>
    [id,audio.title,'Play audio · '+audio.duration,'Start practice · '+title])
  const actual = await page.locator('studio-learn .episodes article').evaluateAll(cards=>cards.map(card=>[
    card.querySelector('.recording').dataset.session,card.querySelector('b').innerText,
    card.querySelector('.duration').innerText,card.querySelector('.practise').getAttribute('aria-label')
  ]))
  assert.deepEqual(actual,expected)
}

// The pinned design predates new speakers. Supply its renderer with the
// current voice register before opening Audio, preserving the source order.
const voices = runInNewContext(readFileSync('web/'+root+'recordings.js','utf8')+';({cast,recordings})')
export const voiceNames = Object.values(voices.cast).map(actor=>actor.name)
export async function referenceVoices(page) {
  await page.evaluate(current=>{
    for (const key of Object.keys(cast)) delete cast[key]
    Object.assign(cast,current.cast)
    Object.assign(recordings,current.recordings)
  },voices)
}

export async function referenceProgress(page) {
  const {rows,log} = content()
  const current = log.map(id=>rows.find(row=>row.key===id))
  await page.locator('.grid + .box').evaluate((box,entries)=>{
    const template = box.children[1] // an untouched station with no attempt
    const original = new Set([...box.children].map(row=>row.querySelector('.label').textContent.split(' · ')[0]))
    for (const [i,{key,title,level}] of entries.entries()) {
      if (original.has(key)) continue
      const row=template.cloneNode(true)
      row.querySelector('.label').textContent=key+' · '+level
      row.querySelector('h3').textContent=title
      box.insertBefore(row,box.children[i] ?? null)
    }
    const count = box.previousElementSibling.querySelector('.metric')
    count.textContent=count.textContent.replace(/\/ \d+$/,'/ '+box.children.length)
  },current)
}

export async function referenceEpisodes(page) {
  const {rows} = content()
  await page.locator('.plan-module').first().evaluate((panel,rows)=>{
    const listen=panel.querySelector('[data-warm-lesson="meet-ren"]')
    const practice=panel.querySelector('[data-episode="B01-E03"] p + button')
    for (const episode of panel.querySelectorAll('[data-episode]')) {
      const id=episode.dataset.episode
      const sessions=rows.filter(row=>row.episode===id)
      const parent=episode.querySelector('strong + div')
      const menu=id==='B01-E01' && sessions.every(row=>row.kind==='arrival')
      if (!menu && sessions.length && !(id==='B01-E03' && sessions.length===1)) {
        for (const button of parent.querySelectorAll('button:not([data-warm-lesson])')) button.remove()
        for (const [i,session] of sessions.entries()) {
          const button=practice.cloneNode(true)
          button.textContent=session.kind==='pilot' && sessions.length===1 ? 'Open voiced pilot' : 'Open '+session.title
          if (i) parent.append(' ')
          parent.append(button)
        }
      }
      let previous=parent.querySelector('button:not([data-warm-lesson]):last-of-type') ?? parent.querySelector('button')
      for (const {audio} of sessions) {
        if (!audio) continue
        const existing=parent.querySelector('[data-warm-lesson="'+audio.slug+'"]')
        if (existing) { previous=existing; continue }
        const button=listen.cloneNode(true)
        button.dataset.warmLesson=audio.slug
        button.removeAttribute('onclick')
        button.lastChild.textContent=' '+audio.title
        previous.after(' ',button)
        previous=button
      }
    }
  },rows)
}

export async function referencePractice(page) {
  const key = await page.locator('.arrival').getAttribute('data-session')
  if (!key || !content().rows.find(row=>row.key===key)?.audio) return
  await page.locator('.arrival').evaluate(host=>{
    if (host.querySelector('.pod-return')) return
    const button = document.createElement('button')
    button.className='link pod-return'
    button.innerHTML=icon('audio')+' Play lesson'
    host.querySelector('h1').after(button)
  })
}
