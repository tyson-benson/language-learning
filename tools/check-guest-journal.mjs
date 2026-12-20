// Rehearse migration, activity capture and a lesson rename on a private origin.
// The entire site is supplied from disk, including when Chromium is offline.
// This checks offline progress with the course files already available.
import assert from 'node:assert/strict'
import {readFile, realpath} from 'node:fs/promises'
import {join} from 'node:path'
import {chromium} from 'playwright'
import {bundledFiles, origin} from './serve-bundled.mjs'

const root = await realpath('dist/site')
const key = 'language-learning.ja-aobane.v1'
const legacyKey = 'aobane.story.v1'
const sessionId = 'B01-E01-S009'
const original = 'badge-mix-up'
const renamed = 'badge-desk-rehearsal'
const due = 'intro-8-0'
const old = {
  current:0, tracks:[0,3,6,9], sessions:Array.from({length:15},()=>({})),
  arrivals:{'B01-09':{step:7,inProgress:true,read:'First try',listen:'Transcript used',attempt:{
    rounds:Array.from({length:8},(_,i)=>({misses:[],turn:0,correct:i<7,text:i>=3 && i<7}))
  }}},
  audioLessons:{[original]:{index:1,position:6.749,scene:'practice',examples:'guided',
    chapterId:'C02',cueId:'Q003',cueOffset:.25,delivery:'practice',finished:false}},
  cards:{[due]:{stage:0,at:0},'0-0':{stage:3,at:4102444800000}},history:11
}
old.sessions[0] = {done:true,visits:2,step:0,read:'First try',listen:'Transcript used',spoke:'supported'}
const legacy = JSON.stringify(old)

async function readJournal(page) {
  const {local,source,current,baseline,events,outbox,health} = await page.evaluate(async ([key,legacyKey])=>{
    await progressStore.flush()
    const result = op=>new Promise((resolve,reject)=>{
      op.onsuccess = ()=>resolve(op.result)
      op.onerror = ()=>reject(op.error)
    })
    const db = await result(indexedDB.open(key+'.guest'))
    try {
      const tx = db.transaction(['progress','events','outbox'])
      const progress = tx.objectStore('progress')
      const [current,baseline,events,outbox] = await Promise.all([
        result(progress.get('current')),result(progress.get('baseline')),
        result(tx.objectStore('events').getAll()),result(tx.objectStore('outbox').getAll())
      ])
      return {current,baseline,events,outbox,health:progressStore.health,
        local:localStorage.getItem(key),source:localStorage.getItem(legacyKey)}
    } finally { db.close() }
  },[key,legacyKey])
  assert.equal(health,'mirrored')
  assert.equal(source,legacy,'The original migration source changed')
  assert.equal(current,local,'The rollback copy differs from IndexedDB')
  assert.equal(baseline.reviewCount,old.history)
  assert.ok(baseline.completed.includes('B01-E03-S001'))
  assert.ok(baseline.cards.some(c=>c.sessionId===sessionId && c.cardId==='R001' && c.stage===0 && c.dueAt===0))
  const state = JSON.parse(current)
  assert.deepEqual(state.cards['0-0'],old.cards['0-0'])
  assert.equal(state.progressIds.arrivals['B01-09'],sessionId)
  const actions = rows=>rows.filter(e=>e.type!=='checkpoint').sort((a,b)=>a.sequence-b.sequence)
  assert.deepEqual(actions(outbox),actions(events),'A journal action is missing from the sync queue')
  const reviews = events.filter(e=>e.type==='review')
  assert.equal(state.history,old.history+reviews.length)
  return {state,reviews,events}
}

const browser = await chromium.launch({executablePath:process.env.CHROMIUM_PATH})
try {
  const context = await browser.newContext({
    reducedMotion:'reduce',serviceWorkers:'block',
    storageState:{cookies:[],origins:[{origin,localStorage:[{name:legacyKey,value:legacy}]}]}
  })
  const errors = []
  context.on('weberror',error=>errors.push(error.error().message))
  context.setDefaultTimeout(9000)
  const files = bundledFiles(()=>root,errors)
  await context.route(files.url,files.handle)
  const page = await context.newPage()
  await page.goto(origin+'/')
  await page.locator('studio-learn #session-title').waitFor()
  const migrated = await readJournal(page)
  assert.deepEqual(migrated.events,[],'Migration invented learning activity')
  assert.deepEqual(migrated.state.cards,old.cards)
  assert.equal(migrated.state.progressIds.audio[original],sessionId)

  await page.goto(origin+'/?lesson=B01-09')
  const badge = page.locator('studio-badge')
  const action = name=>badge.locator('[data-bd="'+name+'"]').click()
  const label = badge.locator('.lesson > .label')
  await label.filter({hasText:'Turn 1/2'}).waitFor()
  await action('text')
  await action('reply')
  await label.filter({hasText:'Turn 2/2'}).waitFor()
  await badge.locator('#bd-audio').filter({hasText:'Your turn.'}).waitFor()
  await action('check')
  await action('supported')
  await label.filter({hasText:'9 of 15'}).waitFor()
  await page.locator('#nav [data-page="review"]').click()
  const review = page.locator('studio-review')
  await review.getByRole('button',{name:'Reveal answer'}).click()
  assert.equal(await review.locator('#review-answer').innerText(),'こんにちは。はるです。')
  const gradedAt = Date.now()
  await page.clock.setFixedTime(gradedAt)
  await review.getByRole('button',{name:/^Good/}).click()
  await review.getByText('All caught up',{exact:true}).waitFor()
  const graded = await readJournal(page)
  const activity = graded.events.filter(e=>e.sessionId===sessionId && e.activityId==='A008')
  assert.ok(activity.some(e=>e.type==='help' && e.source==='transcript' && e.turnId==='T001'))
  assert.ok(activity.some(e=>e.type==='attempt' && e.outcome==='supported' && e.turnId==='T002'))
  assert.equal(graded.reviews.length,1)
  const [grade] = graded.reviews
  assert.deepEqual([grade.sessionId,grade.cardId,grade.grade,grade.stage,grade.dueAt],
    [sessionId,'R001',2,1,gradedAt+86400000])
  assert.deepEqual(graded.state.cards[due],{stage:grade.stage,at:grade.dueAt})
  await page.close()

  // Change the active slug but keep the old link. Put the original alias
  // last so only the playlist can identify the current bookmark key.
  // Intercept just these two files and leave the release unmodified.
  const folder = '/courses/ja/aobane/'
  async function substitute(file,from,to) {
    const script = await readFile(join(root,folder,file),'utf8')
    assert.ok(script.includes(from))
    const body = script.replace(from,to)
    await context.route(origin+folder+file+'*',route=>route.fulfill({contentType:'text/javascript',body}))
  }
  const alias = '"lesson:'+original+'":"'+sessionId+'"'
  await substitute('course-map.js',alias,alias.replace(original,renamed)+','+alias)
  await substitute('session-index.js','"id":"'+original+'"','"id":"'+renamed+'"')
  const offline = await context.newPage()
  // Emulate both the network outage and the connection state observed by
  // navigator.onLine on this target, including after a document reload.
  await context.setOffline(true)
  const cdp = await context.newCDPSession(offline)
  await cdp.send('Network.overrideNetworkState',{
    offline:true, latency:0, downloadThroughput:-1, uploadThroughput:-1
  })
  const checkOffline = async () => {
    await offline.locator('studio-learn #session-title').waitFor()
    assert.equal(await offline.evaluate(()=>navigator.onLine),false)
    const journal = await readJournal(offline)
    assert.equal(journal.state.progressIds.audio[renamed],sessionId)
    const status = offline.locator('studio-learn .preferences [role="status"]').first()
    assert.match(await status.innerText(),/Offline/)
    return journal
  }
  await offline.goto(origin+'/')
  await checkOffline()
  await offline.reload()
  const reopened = await checkOffline()
  assert.deepEqual(reopened.events,graded.events,'Reloading or renaming invented an activity')
  assert.deepEqual(reopened.state.cards,graded.state.cards)
  assert.equal(reopened.state.progressIds.audio[renamed],sessionId)
  assert.deepEqual(reopened.state.audioLessons[renamed],old.audioLessons[original])
  assert.equal(reopened.state.audioLessons[original],undefined)
  assert.equal(reopened.state.arrivals['B01-09'].attempt.stepId,'A009')
  await offline.goto(origin+'/?lesson='+original)
  const player = offline.locator('studio-player')
  await player.locator('[data-chapter="1"][aria-current="step"]').waitFor()
  await player.locator('[data-take="practice"][aria-pressed="true"]').waitFor()
  assert.equal(new URL(offline.url()).searchParams.get('lesson'),renamed)
  assert.ok(Math.abs(Number(await player.locator('#pod-seek').inputValue())-old.audioLessons[original].position)<.01)
  await player.locator('[data-control="practice"]').click()
  await offline.locator('studio-badge .lesson > .label').filter({hasText:'9 of 15'}).waitFor()
  assert.deepEqual((await readJournal(offline)).reviews,graded.reviews)
  await context.close()
  assert.deepEqual(errors,[])
  console.log('Guest journal migration, prompt evidence, graded review, offline reload and renamed lesson passed')
} finally { await browser.close() }
