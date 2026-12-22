// Exercise temporary course JSON through the release build, never in the site
// for deployment. All requests stay on a fresh, intercepted browser origin.
import assert from 'node:assert/strict'
import {mkdtemp, rm} from 'node:fs/promises'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {chromium} from 'playwright'
import fixture from '../tests/session-fixture.cjs'
import {checkBadgeJourney} from './check-badge-journey.mjs'
import {bundledFiles, origin} from './serve-bundled.mjs'

const {second,scene,club} = fixture.sessions
const base = origin+'/'

async function checkWord(page,word) {
  await page.mouse.move(0,0)
  await word.evaluate(el=>el.scrollIntoView({block:'center',behavior:'instant'}))
  await word.press('Enter')
  await page.locator('#wg-card studio-word-card .wg-head').waitFor()
  assert.equal(await word.getAttribute('aria-describedby'),'wg-description')
  await page.keyboard.press('Escape')
  await page.locator('#wg-card').waitFor({state:'hidden'})
}

async function checkScene(page) {
  const pilot = page.locator('studio-pilot')
  assert.equal(await pilot.locator('.lessonbar h2').innerText(),scene.title)
  assert.equal(await pilot.locator('.lessonbar .label').textContent(),'Beginner · B01 / 2')
}

async function checkClubReturn(page) {
  await page.locator('studio-learn .recording[data-session="'+club.id+'"]').waitFor()
  assert.equal(new URL(page.url()).hash,'#fandom')
}

async function discover(browser,files,track,{id,title,slug}) {
  const page = await browser.newPage({serviceWorkers:'block',reducedMotion:'reduce'})
  const packages = [], errors = []
  page.on('pageerror',error=>errors.push(error.message))
  page.on('request',request=>{
    const match = new URL(request.url()).pathname.match(/\/packages\/([^/]+)\.js$/)
    if (match) packages.push(match[1])
  })
  page.setDefaultTimeout(9000)
  try {
    await page.route(files.url,files.handle)
    // Disable speculative media hints so catalogue requests are measurable.
    await page.addInitScript(()=>Object.defineProperty(navigator,'connection',{value:{saveData:true}}))
    await page.goto(base+'#'+track)
    const learn = page.locator('studio-learn')
    await learn.locator('#session-title').waitFor()
    const showAll = async ()=>{
      const expand = learn.locator('button.expand[aria-expanded="false"]')
      if (await expand.count()) await expand.press('Enter')
    }
    await showAll()
    const practice = id=>learn.locator('.session[data-session="'+id+'"] b')
    assert.equal(await practice(id).innerText(),title)
    if (track==='core') assert.equal(await practice(scene.id).innerText(),scene.title)
    const recording = learn.locator('.recording[data-session="'+id+'"]')
    assert.equal(await recording.locator('b').innerText(),title)
    assert.deepEqual(packages,[])
    await recording.press('Enter')
    const player = page.locator('studio-player')
    assert.equal(await player.locator('h1').innerText(),title)
    assert.deepEqual(packages,[id])
    await player.locator('[data-chapter="1"]').click()
    await player.locator('[data-control="toggle"][aria-label="Pause"]').click()
    await player.locator('.pod-transcript summary').click()
    await checkWord(page,player.locator('#pod-lines .wg-ja .wg-token').first())

    await page.goto(base+'?course=ja-aobane#'+track+'/beginner')
    await page.locator('studio-curriculum .plan-module summary').first().click()
    const episode = page.locator('.ep[data-episode="'+id.split('-S')[0]+'"]')
    const open = id=>episode.locator('button[data-session="'+id+'"]')
    assert.equal((await episode.locator('[data-warm-lesson="'+slug+'"]').innerText()).trim(),title)
    assert.equal(await open(id).innerText(),'Open '+title)
    if (track==='core') assert.equal(await open(scene.id).innerText(),'Open '+scene.title)
    const buttons = await episode.locator('button[data-session]').allTextContents()
    const titles = buttons.map(text=>text.replace(/^Open /,''))
    assert.deepEqual(packages,[id])
    await open(id).press('Enter')
    assert.equal(await page.locator('studio-badge h1').innerText(),title)
    assert.equal(new URL(page.url()).hash,'#'+track)
    await page.locator('studio-badge').getByRole('button',{name:'All sessions'}).click()
    const menu = page.locator('studio-arrival .ar-route')
    await menu.waitFor()
    assert.deepEqual(await menu.locator('.ar-stopname strong').allTextContents(),titles)
    await page.locator('studio-arrival').getByRole('button',{name:'All lessons'}).click()
    await learn.locator('#session-title').waitFor()
    assert.equal(new URL(page.url()).hash,'#'+track)
    await recording.waitFor()
    assert.deepEqual(packages,[id,id])

    if (track==='core') {
      // Keep one practice-only control even after every station has audio.
      await showAll()
      const {unvoiced} = fixture.extras
      const busAudio = await learn.locator('.recording[data-session="B01-E03-S001"]').count()
      assert.equal(await learn.locator('.recording[data-session="B01-E01-S002"] b').innerText(),'Five vowels')
      assert.equal(await learn.locator('.recording[data-session="'+unvoiced.id+'"]').count(),0)
      await learn.locator('.session[data-session="'+unvoiced.id+'"]').click()
      const station = page.locator('studio-arrival [data-session="'+unvoiced.id+'"]')
      assert.equal(await station.locator('h1').innerText(),unvoiced.title)
      assert.equal(await station.locator('.pod-return').count(),0)
      assert.deepEqual(packages,[id,id])

      const pilot = page.locator('studio-pilot')
      const heading = pilot.locator('.lessonbar h2')
      await page.goto(base+'?lesson='+scene.id)
      await checkScene(page)
      await checkWord(page,pilot.locator('.sample .wg-token[lang="ja"]').first())
      await pilot.getByRole('button',{name:'Try reading'}).click()
      await pilot.locator('#answers').waitFor()
      for (const bus of ['B01','B01-E03-S001']) {
        await page.goto(base+'?lesson='+bus)
        if (busAudio && bus==='B01-E03-S001') await player.locator('[data-control="practice"]').click()
        assert.equal(await heading.innerText(),'The bus to Aobane')
        await pilot.getByRole('button',{name:'Try reading'}).waitFor()
      }
      await page.goto(base+'?lesson='+scene.id)
      await pilot.locator('#answers').waitFor()
      assert.equal(await heading.innerText(),scene.title)
      assert.deepEqual(packages,busAudio ? [id,id,'B01-E03-S001'] : [id,id])
    }
    assert.deepEqual(errors,[])
  } finally {
    await page.close()
  }
}

const dir = await mkdtemp(join(tmpdir(),'session-publishing-'))
let browser
try {
  const site = fixture.buildSiteFixture(dir)
  const errors = []
  const files = bundledFiles(()=>site,errors)
  browser = await chromium.launch({executablePath:process.env.CHROMIUM_PATH})
  for (const [track,lesson] of [['core',second],['fandom',club]]) {
    await discover(browser,files,track,lesson)
    const checkNext = async page=>{
      const name = track==='core' ? 'Next session' : 'All lessons'
      await page.locator('studio-badge').getByRole('button',{name,exact:true}).click()
      if (track==='core') await checkScene(page)
      else await checkClubReturn(page)
    }
    await checkBadgeJourney(browser,'chromium',base,files,{...lesson,track,checkNext})
  }
  assert.deepEqual(errors,[])
  console.log('Session publishing passed for both tracks and the original bus')
} finally {
  await browser?.close()
  await rm(dir,{recursive:true,force:true})
}
