// End-to-end checks use only the assembled files. Intercept split Blob URLs
// from the staged release so PRs never need Azure credentials or live media.
import {checkLearn} from './check-learn.mjs'
import {checkBadgeJourney} from './check-badge-journey.mjs'
import {checkBundled} from './check-bundled.mjs'
import {execFileSync} from 'node:child_process'
import {checkMobile,checkNativeRecording} from './check-mobile.mjs'
import {checkDialogs} from './check-dialogs.mjs'
import {checkLayout} from './check-layout.mjs'
import {checkRecovery} from './check-recovery.mjs'
import {checkShelf} from './check-shelf.mjs'
import {checkFrame,checkStatus} from './check-status.mjs'
import {checkReader} from './check-reader.mjs'
import {checkPractice} from './check-practice.mjs'
import {checkRecording} from './check-recording.mjs'
import {checkPlayer} from './check-player.mjs'
import {checkScreens} from './check-screens.mjs'
import {chromium, webkit} from 'playwright'
import {readFile, realpath} from 'node:fs/promises'
import {existsSync} from 'node:fs'
import {createServer} from 'node:http'
import {extname, resolve, sep} from 'node:path'
import {once} from 'node:events'
import assert from 'node:assert/strict'

const engine = process.argv[2] ?? 'chromium'
const browserType = {chromium, webkit}[engine]
if (!browserType) throw Error('Use chromium or webkit')
const site = resolve('dist/site')
const release = existsSync('dist/media-manifest.json')
  ? JSON.parse(await readFile('dist/media-manifest.json','utf8')) : undefined
const media = new Map(release?.files.map(file=>[release.base + '/' + file.blob, file]))
const types = {'.html':'text/html; charset=UTF-8','.css':'text/css','.js':'text/javascript',
  '.webp':'image/webp','.svg':'image/svg+xml','.woff':'font/woff','.mp3':'audio/mpeg'}
let waitForShell, delayedBundle
function serve(root) {
  return createServer(async(req,res)=>{
    const path = new URL(req.url,'http://localhost').pathname
    if (root===site && waitForShell && path.startsWith('/'+delayedBundle+'-')) await waitForShell
    const file = resolve(root,path==='/'?'index.html':'.'+path)
    if (!file.startsWith(root+sep)) return res.writeHead(403).end()
    const bytes = await readFile(file).catch(()=>null)
    if (!bytes) return res.writeHead(404).end()
    const {status,headers,body} = response(bytes,req.headers.range,types[extname(file)])
    res.writeHead(status,headers).end(body)
  })
}
function response(bytes,range,type) {
  const parts = range?.match(/^bytes=(\d+)-(\d*)$/)
  const start = Number(parts?.[1] || 0)
  const end = Math.min(Number(parts?.[2] || bytes.length-1),bytes.length-1)
  const headers = {'Content-Type':type,'Accept-Ranges':'bytes','Content-Length':String(end-start+1)}
  if (parts) headers['Content-Range']='bytes '+start+'-'+end+'/'+bytes.length
  return {status:parts?206:200,headers,body:bytes.subarray(start,end+1)}
}
const server = serve(site)
let referenceServer
async function listen(server) {
  server.listen(0,'127.0.0.1')
  await once(server,'listening')
  return 'http://127.0.0.1:'+server.address().port
}

// Use a separate, immutable checkout. Historical prototype mode intentionally
// allows differences, so never combine it with a required release comparison.
async function startReference() {
  const revision = process.argv[process.argv.indexOf('--reference')+1]
  assert.match(revision ?? '',/^[a-f0-9]{40}$/,'Specify the pinned reference commit')
  assert.ok(!process.env.PROTOTYPE_ORIGIN,'Historical mode cannot verify a release')
  const cwd = resolve('dist/reference')
  const git = (...args)=>execFileSync('git',args,{cwd,encoding:'utf8'}).trim()
  assert.equal(await realpath(git('rev-parse','--show-toplevel')),await realpath(cwd))
  assert.equal(git('rev-parse','HEAD'),revision,'Unexpected visual reference')
  git('diff','--exit-code','HEAD','--','platform','web','infra','tools')
  const root = await realpath(resolve(cwd,'dist/site'))
  assert.notEqual(root,await realpath(site),'The reference must be built separately')
  assert.ok(existsSync(resolve(root,'index.html')),'Build the reference checkout first')
  referenceServer = serve(root)
  console.log('Comparing against approved release',revision)
  return await listen(referenceServer)+'/'
}
const browser = await browserType.launch({executablePath:process.env[engine.toUpperCase()+'_PATH']})
const errors = []
const key = 'language-learning.ja-aobane.v1'
async function run() {
  const origin = await listen(server)
  const base = origin+'/'
  const pinned = process.argv.includes('--reference')
  const bundledOnly = process.argv.includes('--bundled-only')
  const mobileOnly = process.argv.includes('--mobile-only')
  assert.ok([pinned,bundledOnly,mobileOnly].filter(Boolean).length<=1,'Choose one browser suite')
  if (bundledOnly) assert.ok(!release,'Build the bundled site for --bundled-only')
  if (!release && !mobileOnly) await checkBundled(browser,engine,base,site)
  if (bundledOnly) return
  const classicBase = pinned ? await startReference() : base
  async function serveMedia(route) {
    const request=route.request()
    const file=media.get(request.url())
    assert.ok(file,request.url())
    const result=response(await readFile(resolve('dist/media',file.blob)),request.headers().range,file.type)
    result.headers['Access-Control-Allow-Origin']=origin
    await route.fulfill(result)
  }
  const staged = release && {url:release.base+'/**',handle:serveMedia}
  await checkMobile(browser,engine,base,staged)
  await checkNativeRecording(browser,engine,base,staged)
  if (mobileOnly) {
    await checkRecording(browser,engine,base,staged)
    return
  }

  const viewport=engine==='webkit'?{width:390,height:844}:{width:1220,height:900}
  const page=await browser.newPage({viewport,hasTouch:engine==='webkit',acceptDownloads:true})
  page.on('pageerror',err=>{ errors.push(err.message); console.error(err) })
  page.setDefaultTimeout(9000)
  let bundles=0, recordings=0, practice=0, study=0, references=0
  page.on('request', req=>{
    if (/\/dashboard-[\da-f]+\.js$/.test(req.url())) bundles++
    if (/\/practice-[\da-f]+\.js$/.test(req.url())) practice++
    if (/\/study-[\da-f]+\.js$/.test(req.url())) study++
    if (/\/(?:shelf|reader)-[\da-f]+\.js$/.test(req.url())) references++
    if (req.url().includes('.mp3')) recordings++
  })
  if (release) await page.route(release.base+'/**',serveMedia)
  const click=selector=>page.locator(selector).first().click()
  const visible=selector=>page.locator(selector).first().waitFor({state:'visible'})
  const learn=()=>click('[data-page="learn"]')
  const title=()=>page.locator('#session-title').innerText()
  const health=()=>page.evaluate(async()=>{await progressStore.flush();return progressStore.health})
  await page.addInitScript(()=>{
    if (location.protocol==='http:' && !localStorage.getItem('language-learning.ja-aobane.v1'))
      localStorage.setItem('aobane.story.v1',JSON.stringify({
        current:0,sessions:[{}],history:7,cards:{'0-0':{stage:1,at:1000}},
        audioLessons:{'badge-mix-up':{index:1,position:4}}
      }))
  })

  await page.goto(base+'?view=classic')
  await visible('.dashboard-open')
  const menu = page.locator('#nav studio-navigation')
  const currentPage = () => page.locator('#nav [aria-current="page"]').getAttribute('data-page')
  assert.equal(await menu.count(),0)
  await checkFrame(page,false)
  assert.equal(bundles,0,'classic load must not download Angular')
  assert.equal(await health(),'mirrored')
  await click('.dashboard-open')
  await visible('#session-title')
  assert.equal(await title(),'The badge mix-up')
  await checkFrame(page,true)
  assert.equal(await page.locator('#save').innerText(),'Progress saved on this device')
  assert.equal(await currentPage(),'learn')
  assert.equal(await menu.locator('.badge').innerText(),'1')
  assert.match(await page.locator('.summary').innerText(),/1 due for review/)
  for (const width of [320,390,768,1220,viewport.width]) {
    await page.setViewportSize({width,height:844})
    assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'overflow at '+width)
  }
  assert.equal(practice+study+references,0,'Learn should not load feature bundles')
  await click('.summary button:nth-child(2)')
  await page.getByRole('button',{name:'Reveal answer'}).click()
  assert.equal(await currentPage(),'review')
  await click('.rating button:last-child')
  assert.equal(await menu.locator('.badge').count(),0)
  await page.locator('#brand').press('Enter')
  await visible('#session-title')
  await page.getByText('0 due for review',{exact:true}).waitFor()
  await click('.tracks button:nth-child(3)')
  await page.getByText('The first hello',{exact:true}).first().waitFor()
  assert.match(page.url(),/#snow$/)
  await click('.tracks button:nth-child(1)')
  await page.locator('#session-title').filter({hasText:'The badge mix-up'}).waitFor()
  await page.locator('.feature .primary').focus()
  await page.keyboard.press('Enter')
  await visible('studio-player .pod')
  await page.waitForFunction(()=>Number(document.getElementById('pod-seek').value)>4.1)
  await click('[data-control="toggle"]')
  assert.match(page.url(),/lesson=badge-mix-up/)
  await click('[data-control="back"]')
  await visible('#session-title')
  assert.equal(await title(),'The badge mix-up')
  assert.equal(study,1)
  assert.equal(practice,0,'Review and audio should not load practice')
  await click('.feature .secondary')
  await visible('studio-badge .badge-desk')
  assert.equal(practice,1)
  await learn()
  await visible('#session-title')
  await page.locator('.feature .primary').filter({hasText:'Resume practice'}).waitFor()
  await click('[aria-label="Kana charts"]')
  await visible('dialog[open]')
  await page.keyboard.press('Escape')
  assert.equal(await health(),'mirrored')
  const saved=await page.evaluate(key=>JSON.parse(localStorage.getItem(key)),key)
  assert.equal(saved.history,8)
  assert.equal(saved.arrivals['B01-09'].inProgress,true)
  assert.equal(saved.lastSession.core,'B01-E01-S009')
  assert.equal(saved.audioLessons['badge-mix-up'].index,1)
  const download=page.waitForEvent('download')
  await page.getByRole('button',{name:'Download progress'}).click()
  const backup=JSON.parse(await readFile(await (await download).path(),'utf8'))
  assert.equal(backup.state.history,8)
  assert.equal(backup.state.guestMirror,undefined)
  await page.getByRole('button',{name:'Use classic view'}).click()
  await visible('.dashboard-open')
  assert.equal(new URL(page.url()).searchParams.get('view'),'classic')
  assert.equal(await menu.count(),0)
  await checkFrame(page,false)
  assert.equal(await currentPage(),'learn')
  assert.equal(bundles,1)
  assert.ok(recordings>0)
  await page.goto(base+'?view=classic&lesson=B01-E01-S009')
  await visible('.pod')
  assert.equal(bundles,1,'classic audio links must not download Angular')
  await page.goto(base+'?lesson=B01-E01-S009')
  await visible('studio-player .pod')
  assert.equal(bundles,2,'ordinary audio links load the dashboard once')
  // Teardown on pagehide must save the bookmark and reconnect the same
  // lesson paused when the browser restores the back/forward cache.
  const position=await page.locator('#pod-seek').inputValue()
  await page.evaluate(()=>{
    window.dispatchEvent(new PageTransitionEvent('pagehide',{persisted:true}))
    window.dispatchEvent(new PageTransitionEvent('pageshow',{persisted:true}))
  })
  await visible('studio-player [data-control="toggle"][aria-label="Play"]')
  assert.equal(await page.locator('#pod-seek').inputValue(),position)
  await learn()
  await visible('#session-title')
  assert.match(await page.locator('.feature').innerText(),/Resume practice/)
  assert.equal(await health(),'mirrored')
  // Hold just one script, leaving navigation and overlays usable.
  async function delayBundle(lesson,whileLoading,bundle='dashboard') {
    delayedBundle = bundle
    const gate = Promise.withResolvers()
    waitForShell = gate.promise
    try {
      await page.goto(base+'?view=dashboard&lesson='+lesson,{waitUntil:'domcontentloaded'})
      await whileLoading()
    } finally {
      waitForShell = undefined
      gate.resolve()
    }
  }
  const loading=()=>page.locator('studio-player').filter({hasText:'Loading'}).waitFor()
  await delayBundle('club-chat',async()=>{
    await loading()
    await checkFrame(page,false)
    await page.evaluate(()=>signal('Pending lesson notice'))
    await click('[data-page="curriculum"]')
  })
  await visible('studio-curriculum')
  await checkFrame(page,true)
  await page.locator('#notice').filter({hasText:'Pending lesson notice'}).waitFor()
  assert.equal(await menu.count(),1)
  assert.equal(await currentPage(),'curriculum')
  assert.equal(await page.evaluate(()=>lessonDeck === null),true)
  await delayBundle('club-chat',async()=>{
    await loading()
    await click('[data-page="learn"]')
  },'player')
  await visible('#session-title')
  assert.equal(await page.locator('studio-player').count(),0)
  assert.equal(await page.evaluate(()=>lessonDeck === null),true)
  await delayBundle('B01-09',async()=>{
    await page.locator('studio-practice').filter({hasText:'Loading'}).waitFor()
    await click('[data-page="progress"]')
  },'practice')
  await visible('studio-progress .metric')
  assert.equal(await page.locator('studio-practice').count(),0)
  await delayBundle('badge-mix-up',async()=>{
    await loading()
    await click('[aria-label="Kana charts"]')
  })
  await visible('studio-player .pod')
  await visible('dialog.fd-shelf[open]')
  await visible('studio-shelf .fd-kana')
  assert.match(await page.locator('#fd-return').innerText(),/The badge mix-up/)
  assert.equal(await page.evaluate(()=>lessonDeck.playing),false)
  await page.keyboard.press('Escape')
  await visible('studio-player [data-control="toggle"][aria-label="Play"]')
  await visible('header[studioHeader] [aria-label="Kana charts"]:focus')
  await checkFrame(page,true)
  await click('[data-control="practice"]')
  await visible('studio-badge .badge-desk')
  assert.equal(await page.evaluate(()=>lessonDeck === null),true)
  await click('[data-bd="audio"]')
  await visible('studio-player .pod')
  await click('[data-control="practice"]')
  await visible('studio-badge .badge-desk')
  const topic = base+'?lesson=meet-ren&reference=desu'
  await page.goto(topic)
  await visible('dialog.fd-shelf[open]')
  await page.keyboard.press('Escape')
  await visible('studio-player .pod')
  await page.route('**/dashboard-*.js',route=>route.abort())
  await page.goto(topic)
  await visible('dialog.fd-shelf[open]')
  await page.keyboard.press('Escape')
  await visible('.pod')
  assert.equal(await page.locator('studio-player').count(),0)
  assert.match(await page.locator('#notice').innerText(),/classic view/)
  await page.goto(base)
  await visible('.dashboard-open')
  assert.equal(new URL(page.url()).searchParams.get('view'),'classic')
  await checkFrame(page,false)
  assert.match(await page.locator('#notice').innerText(),/classic view/)
  await page.goto(base+'?view=dashboard#core/advanced')
  await visible('#plan-filter')
  assert.match(await page.locator('#notice').innerText(),/classic view/)
  assert.equal(await page.locator('.plan-module').count(),40)
  await page.unroute('**/dashboard-*.js')
  // Simulate a connection that stalls without failing. The original page
  // must remain usable when the late script eventually arrives.
  const stalled = await browser.newPage()
  const gate = Promise.withResolvers()
  try {
    await stalled.clock.install()
    await stalled.route('**/dashboard-*.js',async route=>{
      await gate.promise
      await route.continue()
    })
    await stalled.goto(base,{waitUntil:'domcontentloaded'})
    await stalled.locator('learning-dashboard').filter({hasText:'Loading'}).waitFor()
    await stalled.clock.fastForward(16000)
    await stalled.locator('.dashboard-open').waitFor()
    assert.equal(new URL(stalled.url()).searchParams.get('view'),'classic')
    gate.resolve()
    await stalled.waitForLoadState('load')
    await stalled.waitForFunction(()=>typeof LearningDashboard !== 'undefined')
    assert.equal(await stalled.locator('studio-navigation,studio-learn').count(),0)
    await stalled.locator('.dashboard-open').click()
    await stalled.locator('studio-learn #session-title').waitFor()
  } finally {
    gate.resolve()
    await stalled.close()
  }
  await page.route('**/player-*.js',route=>route.abort())
  await page.goto(base+'?view=dashboard&lesson=meet-ren')
  await visible('.pod')
  assert.equal(await page.locator('studio-player').count(),0)
  assert.match(await page.locator('#notice').innerText(),/classic view/)
  await click('.pod-transcript summary')
  await visible('#pod-lines [data-cue]')
  await page.unroute('**/player-*.js')
  await page.route('**/study-*.js',route=>route.abort())
  await page.goto(base+'?view=dashboard#core/advanced')
  await visible('#plan-filter')
  assert.match(await page.locator('#notice').innerText(),/classic view/)
  assert.equal(await page.locator('studio-study').count(),0)
  await checkFrame(page,false)
  assert.equal(await menu.count(),0)
  assert.equal(await currentPage(),'curriculum')
  await page.unroute('**/study-*.js')
  await page.route('**/practice-*.js',route=>route.abort())
  await page.goto(base+'?view=dashboard&lesson=B01-09&reference=desu')
  await visible('dialog.fd-shelf[open]')
  await page.keyboard.press('Escape')
  await visible('.badge-desk')
  assert.equal(await page.locator('studio-practice').count(),0)
  assert.match(await page.locator('#notice').innerText(),/classic view/)
  await page.unroute('**/practice-*.js')
  const previous=await page.evaluate(key=>localStorage.getItem(key),key)
  await page.route('**/studio-*.js',route=>route.abort())
  await page.goto(base)
  await page.getByText(/A course file could not load/).waitFor()
  assert.equal(await page.evaluate(key=>localStorage.getItem(key),key),previous)
  await page.unroute('**/studio-*.js')
  await page.addInitScript(()=>{
    if(location.search.includes('noMirror')) Object.defineProperty(window,'indexedDB',{value:undefined})
  })
  await page.goto(base+'?view=dashboard&noMirror')
  await visible('#session-title')
  assert.equal(await health(),'local-only')
  await page.locator('.feature .primary').filter({hasText:'Resume practice'}).waitFor()
  assert.equal(await page.evaluate(key=>JSON.parse(localStorage.getItem(key)).history,key),8)
  await page.evaluate(key=>localStorage.setItem(key,'{broken'),key)
  await page.goto(base+'?view=dashboard')
  await visible('#session-title')
  assert.equal(await health(),'invalid')
  assert.match(await page.locator('#save').innerText(),/^Session only/)
  assert.equal(await page.evaluate(key=>localStorage.getItem(key),key),'{broken')
  assert.equal(await page.getByRole('button',{name:'Download progress'}).count(),0)
  const learner=await browser.newPage({viewport,hasTouch:engine==='webkit'})
  learner.setDefaultTimeout(9000)
  learner.on('pageerror',err=>{errors.push(err.message);console.error(err)})
  if (release) await learner.route(release.base+'/**',serveMedia)
  await checkScreens(learner,base)
  await learner.close()
  await page.close()
  assert.deepEqual(errors,[])
  console.log(engine,release?'split':'bundled + file','dashboard, playback, review, guest backup and fallback passed')
  await checkBadgeJourney(browser,engine,base,staged)
  if (pinned) await checkLearn(browser,engine,base,classicBase,staged)
  const compare = check=>check(browser,engine,base,staged,classicBase)
  let pairs = await compare(checkStatus)
  await checkRecovery(browser,base,staged)
  // Collect both views' regression results, even when the first comparison fails.
  const failures = []
  for (const check of [checkPlayer, checkPractice]) {
    try { pairs += await compare(check) }
    catch (error) { console.error(error); failures.push(error) }
  }
  if (failures.length) throw new AggregateError(failures,'Player or practice regression')
  pairs += await compare(checkLayout)
  pairs += await compare(checkDialogs)
  await checkRecording(browser,engine,base,staged)
  pairs += await compare(checkShelf)
  pairs += await compare(checkReader)
  if (pinned) assert.equal(pairs,130,'Incomplete visual baseline')
}

try {
  await run()
} finally {
  await browser.close()
  referenceServer?.closeAllConnections()
  referenceServer?.close()
  server.closeAllConnections()
  server.close()
}
