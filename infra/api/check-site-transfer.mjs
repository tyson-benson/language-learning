import assert from 'node:assert/strict'
import {readFile,realpath} from 'node:fs/promises'
import {join} from 'node:path'
import {chromium,webkit} from 'playwright'
import {bundledFiles,origin} from '../../tools/serve-bundled.mjs'

// Two unrelated guest browsers. Only the two files from the download buttons
// travel between them. All requests stay inside the bundled course.
const root = await realpath('dist/site')
assert.ok(!(await readFile(join(root,'index.html'),'utf8')).includes('data-identity='),'Use a guest build')
const session = 'B01-E01-S009'
const legacy = {
  current:0,sessions:[{done:true}],history:11,
  cards:{'intro-8-0':{stage:0,at:0},'0-0':{stage:3,at:4102444800000}},
  audioLessons:{'badge-mix-up':{index:1,position:6.749,scene:'practice',examples:'guided',
    chapterId:'C02',cueId:'Q003',cueOffset:.25,delivery:'practice',finished:false}}
}

async function visit(engine,options,action) {
  const browser = await engine.launch({executablePath:process.env[engine.name().toUpperCase()+'_PATH']})
  const errors = []
  try {
    const context = await browser.newContext({serviceWorkers:'block',acceptDownloads:true,reducedMotion:'reduce',...options})
    context.setDefaultTimeout(15000)
    context.on('weberror',e=>errors.push(e.error().message))
    const files = bundledFiles(()=>root,errors)
    await context.route(files.url,route=>{
      const request = route.request()
      if (request.method()==='GET' && !new URL(request.url()).pathname.startsWith('/api/')) return files.handle(route)
      errors.push('Unexpected API request or write')
      return route.abort()
    })
    await context.routeWebSocket('**/*',socket=>{errors.push('Unexpected WebSocket');return socket.close()})
    const page = await context.newPage()
    await page.goto(origin+'/')
    await page.locator('studio-learn #session-title').waitFor()
    const result = await action(page)
    await context.close()
    assert.deepEqual(errors,[])
    return result
  } finally { await browser.close() }
}

async function snapshot(page) {
  return page.evaluate(async ()=>{
    await progressStore.flush()
    if (progressStore.health!=='mirrored') throw Error('Progress not mirrored in IndexedDB')
    const profile = JSON.parse(localStorage.getItem('language-learning.guest.profile.v1'))
    const state = JSON.parse(localStorage.getItem('language-learning.ja-aobane.v1'))
    return {
      profile,history:state.history,bookmark:state.audioLessons?.['badge-mix-up'],
      completed:state.sessions.flatMap((row,i)=>row.done ? [state.progressIds.scenes[i]] : []),
      cards:state.cards,cardIds:state.progressIds.cards
    }
  })
}

const transfer = await visit(webkit,{
  viewport:{width:390,height:844},isMobile:true,hasTouch:true,deviceScaleFactor:3,
  storageState:{cookies:[],origins:[{origin,localStorage:[{name:'aobane.story.v1',value:JSON.stringify(legacy)}]}]}
},async page=>{
  const tap = name=>page.getByRole('button',{name,exact:true}).tap()
  async function download(name) {
    const [file] = await Promise.all([page.waitForEvent('download'),tap(name)])
    return {name:file.suggestedFilename(),mimeType:'application/json',buffer:await readFile(await file.path())}
  }
  await page.locator('#nav [data-page="review"]').tap()
  await tap('Reveal answer')
  assert.equal(await page.locator('#review-answer').innerText(),'こんにちは。はるです。')
  const gradedAt = Date.now()
  await page.clock.setFixedTime(gradedAt)
  await page.getByRole('button',{name:/^Good/}).tap()
  await page.getByText('All caught up',{exact:true}).waitFor()
  await page.locator('#nav [data-page="learn"]').tap()
  await tap('Learner profile')
  const editor = page.locator('learner-profile')
  await editor.getByLabel('Display name').fill('River')
  await editor.getByLabel('Speech speed').selectOption('slow')
  await tap('Enrol')
  await editor.getByLabel('Saved lesson for Aobane').selectOption(session)
  await tap('Save profile')
  await editor.getByText('Profile saved in this browser.').waitFor()
  await editor.locator('summary').tap()
  const profile = await download('Download profile')
  await tap('Close')
  const progress = await download('Download progress')
  const expected = await snapshot(page)
  assert.deepEqual(expected.completed,['B01-E03-S001'])
  assert.equal(expected.history,12)
  assert.deepEqual(expected.cards,{'0-0':legacy.cards['0-0'],'intro-8-0':{stage:1,at:gradedAt+86400000}})
  assert.deepEqual(expected.cardIds['intro-8-0'],[session,'R001'])
  assert.deepEqual(expected.bookmark,legacy.audioLessons['badge-mix-up'])
  assert.equal(expected.profile.enrolments[0].resume,session)
  return {profile,progress,expected}
})

await visit(chromium,{viewport:{width:1280,height:900}},async page=>{
  const click = name=>page.getByRole('button',{name,exact:true}).click()
  const dialog = page.locator('.learner-dialog')
  const before = await snapshot(page)
  assert.equal(before.profile,null)
  assert.equal(before.history,0)
  await click('Learner profile')
  await dialog.locator('summary').click()
  await dialog.locator('input[type=file]').setInputFiles(transfer.profile)
  await dialog.getByText(/River · 15 min\/day/).waitFor()
  assert.deepEqual(await snapshot(page),before)
  await click('Replace profile')
  await dialog.getByText('Profile imported.').waitFor()
  await click('Close')
  await click('Restore progress')
  await dialog.locator('input[type=file]').setInputFiles(transfer.progress)
  await dialog.getByRole('cell',{name:'12',exact:true}).waitFor()
  assert.deepEqual(await snapshot(page),{...before,profile:transfer.expected.profile})
  await Promise.all([page.waitForEvent('domcontentloaded'),click('Replace progress')])
  await page.locator('studio-learn #session-title').waitFor()
  await page.reload()
  await page.locator('studio-learn #session-title').waitFor()
  assert.deepEqual(await snapshot(page),transfer.expected)
  await click('Learner profile')
  assert.equal(await dialog.getByLabel('Saved lesson for Aobane').inputValue(),session)
  assert.equal(await dialog.getByLabel('Speech speed').inputValue(),'slow')
  await dialog.getByRole('link',{name:'Resume lesson',exact:true}).click()
  const player = page.locator('studio-player')
  assert.equal(await player.locator('h1').innerText(),'The badge mix-up')
  await player.locator('[data-chapter="1"][aria-current="step"]').waitFor()
  await player.locator('[data-take="practice"][aria-pressed="true"]').waitFor()
})
console.log('Guest transfer passed. Mobile WebKit to fresh Chromium, one completion, 12 reviews, two due dates and a practice bookmark.')
