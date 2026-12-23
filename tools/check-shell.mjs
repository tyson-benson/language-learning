// End-to-end checks use only the assembled files. Intercept split Blob URLs
// from the staged release so PRs never need Azure credentials or live media.
import {checkStudyTools} from './check-study-tools.mjs'
import {checkCutover} from './check-cutover.mjs'
import {checkInteractions} from './check-interactions.mjs'
import {checkLearn} from './check-learn.mjs'
import {checkBadgeJourney} from './check-badge-journey.mjs'
import {checkTravel} from './check-travel.mjs'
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
const types = {'.html':'text/html; charset=UTF-8','.json':'application/json','.woff2':'font/woff2','.css':'text/css','.js':'text/javascript',
  '.webmanifest':'application/manifest+json','.png':'image/png','.webp':'image/webp','.svg':'image/svg+xml','.woff':'font/woff','.mp3':'audio/mpeg'}
let waitForShell, delayedBundle, travelTest = false, disconnected = false
function serve(root) {
  return createServer(async(req,res)=>{
    // Cut off service worker requests too, independent of browser emulation.
    if (disconnected === true) return req.socket.destroy()
    // A pause must win even on a fast loopback connection. The installer aborts
    // in-flight requests, so the server never needs to finish this response.
    if (disconnected === 'pause' && req.url.endsWith('.mp3')) {
      res.setTimeout(15000, () => req.socket.destroy())
      return
    }
    if (travelTest) res.setHeader('Cache-Control','no-store')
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
async function verifiedBuild(flag,dir) {
  const revision = process.argv[process.argv.indexOf(flag)+1]
  assert.match(revision ?? '',/^[a-f0-9]{40}$/,'Specify the pinned reference commit')
  assert.ok(!process.env.PROTOTYPE_ORIGIN,'Historical mode cannot verify a release')
  const cwd = resolve('dist',dir)
  const git = (...args)=>execFileSync('git',args,{cwd,encoding:'utf8'}).trim()
  assert.equal(await realpath(git('rev-parse','--show-toplevel')),await realpath(cwd))
  assert.equal(git('rev-parse','HEAD'),revision,'Unexpected release revision')
  git('diff','--exit-code','HEAD','--','platform','web','infra','tools')
  const root = await realpath(resolve(cwd,'dist/site'))
  assert.notEqual(root,await realpath(site),'The reference must be built separately')
  assert.ok(existsSync(resolve(root,'index.html')),'Build the reference checkout first')
  console.log('Verified independent',dir,'build',revision)
  return root
}
async function startReference() {
  referenceServer = serve(await verifiedBuild('--reference','reference'))
  return await listen(referenceServer)+'/'
}
const instance = await browserType.launch({
  executablePath:process.env[engine.toUpperCase()+'_PATH'],
  // Repaint full tiles for the pinned comparison. The two mobile dialogs
  // have different scroll extents below the visible form. Reusing partial
  // tiles can leave different edge pixels on the same rounded control.
  args:engine === 'chromium' && process.argv.includes('--reference') ? ['--disable-partial-raster'] : []
})
const errors = []
const key = 'language-learning.ja-aobane.v1'
async function run() {
  const origin = await listen(server)
  const base = origin+'/'
  const pinned = process.argv.includes('--reference')
  const bundledOnly = process.argv.includes('--bundled-only')
  const mobileOnly = process.argv.includes('--mobile-only')
  const cutover = process.argv.includes('--cutover')
  assert.ok([pinned,bundledOnly,mobileOnly,cutover].filter(Boolean).length<=1,'Choose one browser suite')
  // The split-media and fault-injection suites rely on Playwright routing,
  // which a controlling worker bypasses. Travel tests use a real server.
  const browser = bundledOnly ? instance : {
    newPage: options => instance.newPage({...options,serviceWorkers:'block'}),
    newContext: options => instance.newContext({...options,serviceWorkers:'block'})
  }
  if (cutover) {
    assert.ok(!release,'Use the bundled build for rollback')
    return checkCutover(browser,engine,await verifiedBuild('--cutover','rollback'),site)
  }
  if (bundledOnly) assert.ok(!release,'Build the bundled site for --bundled-only')
  if (!release && !mobileOnly) await checkBundled(browser,engine,base,site)
  if (bundledOnly) {
    travelTest = true
    const disconnect = offline => { disconnected = offline }
    await checkTravel(webkit,'webkit',base,disconnect,true)
    if (engine === 'chromium') {
      await checkTravel(browser,engine,base,disconnect)
      await checkTravel(browser,engine,base,disconnect,true)
    }
    return
  }
  const classicBase = pinned ? await startReference() : process.env.PROTOTYPE_ORIGIN
  if (classicBase) {
    assert.ok(['localhost','127.0.0.1'].includes(new URL(classicBase).hostname),'Use an independent local reference')
    assert.notEqual(new URL(classicBase).origin,origin,'The candidate cannot be its own reference')
  }
  async function serveMedia(route) {
    const request=route.request()
    const file=media.get(request.url())
    assert.ok(file,request.url())
    const result=response(await readFile(resolve('dist/media',file.blob)),request.headers().range,file.type)
    result.headers['Access-Control-Allow-Origin']=origin
    await route.fulfill(result)
  }
  const staged = release && {url:release.base+'/**',handle:serveMedia}
  await checkStudyTools(browser,engine,base,staged)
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
  let bundles=0, guides=0, recordings=0, practice=0, study=0, references=0
  page.on('request', req=>{
    if (/\/dashboard-[\da-f]+\.js$/.test(req.url())) bundles++
    if (/\/guide-[\da-f]+\.js$/.test(req.url())) guides++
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
  await visible('studio-learn #session-title')
  const menu = page.locator('#nav studio-navigation')
  const currentPage = () => page.locator('#nav [aria-current="page"]').getAttribute('data-page')
  assert.equal(await menu.count(),1)
  assert.equal(bundles,1,'The old classic link boots one Angular application')
  assert.equal(await health(),'mirrored')
  assert.equal(await page.locator('#classic-frame, .dashboard-open').count(),0)
  assert.equal(await page.getByRole('button',{name:'Use classic view'}).count(),0)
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
  assert.equal(bundles,1)
  assert.equal(guides,1,'Player and practice reuse the same word guide bundle')
  assert.ok(recordings>0)
  await page.goto(base+'?view=classic&lesson=B01-E01-S009')
  await visible('studio-player .pod')
  assert.equal(bundles,2,'Old audio links open the Angular player')
  await page.goto(base+'?lesson=B01-E01-S009')
  await visible('studio-player .pod')
  assert.equal(bundles,3,'Ordinary audio links load the dashboard once')
  // Teardown on pagehide must save the bookmark and reconnect the same
  // lesson paused when the browser restores the back/forward cache.
  const position=await page.locator('#pod-seek').inputValue()
  const restorePage = ()=>page.evaluate(()=>{
    window.dispatchEvent(new PageTransitionEvent('pagehide',{persisted:true}))
    window.dispatchEvent(new PageTransitionEvent('pageshow',{persisted:true}))
  })
  await restorePage()
  await visible('studio-player [data-control="toggle"][aria-label="Play"]')
  assert.equal(await page.locator('#pod-seek').inputValue(),position)
  await learn()
  await visible('#session-title')
  assert.match(await page.locator('.feature').innerText(),/Resume practice/)
  assert.equal(await health(),'mirrored')
  // Hold just one script, leaving navigation and overlays usable.
  async function delayBundle(lesson,whileLoading,bundle='player') {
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
    await checkFrame(page,true)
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
  })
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
  const raw = tab=>tab.evaluate(key=>localStorage.getItem(key),key)
  async function closeReference() {
    const sheet = page.locator('dialog.fd-shelf[open] studio-shelf')
    await sheet.getByRole('heading',{name:'Names and です',exact:true}).waitFor()
    await page.keyboard.press('Escape')
    await page.locator('dialog.fd-shelf[open]').waitFor({state:'detached'})
  }
  await page.goto(topic)
  await closeReference()
  await visible('studio-player .pod')
  await learn()
  await visible('#session-title')
  assert.equal(await health(),'mirrored')

  // A failed root has no course controls or writer. The original URL and
  // guest snapshot must survive until the learner explicitly reloads.
  async function rootFailure(tab,url,previous) {
    await tab.locator('#app [role=alert]').filter({hasText:'A course file could not load'}).waitFor()
    await tab.locator('#reload-course').waitFor()
    assert.equal(tab.url(),url)
    assert.equal(await tab.locator('studio-navigation,studio-learn,.dashboard-open,.pod,.plan-module').count(),0)
    assert.equal(await raw(tab),previous)
  }
  const previous=await raw(page)
  await page.route('**/dashboard-*.js',route=>route.abort())
  for (const url of [base,base+'?view=dashboard#core/advanced',topic]) {
    await page.goto(url)
    await rootFailure(page,url,previous)
  }
  await page.unroute('**/dashboard-*.js')
  await click('#reload-course')
  await closeReference()
  await visible('studio-player .pod')
  await checkFrame(page,true)

  // Hold the actual response until the deadline. Once the request expires,
  // a late script must neither take over the page nor begin playback.
  const stalled = await browser.newPage()
  stalled.setDefaultTimeout(9000)
  stalled.on('pageerror',err=>errors.push(err.message))
  if (release) await stalled.route(release.base+'/**',serveMedia)
  async function expire(bundle,url,loading,afterTimeout) {
    const gate = Promise.withResolvers()
    delayedBundle = bundle
    waitForShell = gate.promise
    let request
    try {
      [request] = await Promise.all([
        stalled.waitForRequest('**/'+bundle+'-*.js'),
        stalled.goto(url,{waitUntil:'domcontentloaded'})
      ])
      await stalled.locator(loading).waitFor()
      await stalled.clock.fastForward(16000)
      await afterTimeout()
    } finally {
      waitForShell = undefined
      gate.resolve()
    }
    // Lazy features can arrive after the document's load event.
    const response = await request.response()
    if (response) await response.finished()
    await stalled.waitForLoadState('load')
  }
  try {
    await stalled.clock.install()
    await expire('dashboard',base,'#app[aria-busy=true]',()=>rootFailure(stalled,base,null))
    await rootFailure(stalled,base,null)
    await stalled.locator('#reload-course').click()
    await stalled.locator('studio-learn #session-title').waitFor()

    await expire('player',topic,'studio-player [role=status]',async()=>{
      await stalled.locator('#retry-feature').waitFor()
      await checkFrame(stalled,true)
      await stalled.getByRole('button',{name:'All lessons',exact:true}).click()
      await stalled.locator('studio-learn #session-title').waitFor()
    })
    assert.equal(await stalled.locator('studio-player,dialog[open],#retry-feature').count(),0)
    assert.equal(await stalled.evaluate(()=>lessonDeck===null),true)
    await checkFrame(stalled,true)
  } finally {
    await stalled.close()
  }

  async function failedFeature() {
    await visible('#app [role=alert]')
    await visible('#retry-feature')
    assert.equal(await page.locator('dialog[open],.dashboard-open,.pod,.badge-desk,.plan-module').count(),0)
    assert.notEqual(new URL(page.url()).searchParams.get('view'),'classic')
    await checkFrame(page,true)
  }
  await page.route('**/player-*.js',route=>route.abort())
  await page.goto(topic)
  await failedFeature()
  assert.equal(await page.evaluate(()=>lessonDeck===null),true)
  await page.unroute('**/player-*.js')
  await click('#retry-feature')
  await closeReference()
  await visible('studio-player .pod')
  assert.equal(await page.locator('.pod').count(),1)
  await click('.pod-transcript summary')
  await visible('#pod-lines [data-cue]')

  // HTTP 200 with an empty script must release the request for a real retry.
  await page.route('**/study-*.js',route=>route.fulfill({contentType:'text/javascript',body:''}))
  await page.goto(base+'?view=dashboard#core/advanced')
  await failedFeature()
  await restorePage()
  await failedFeature()
  assert.equal(await currentPage(),'curriculum')
  await page.unroute('**/study-*.js')
  await click('#retry-feature')
  await visible('studio-curriculum #plan-filter')
  assert.equal(await page.locator('.plan-module').count(),40)
  assert.equal(new URL(page.url()).hash,'#core/advanced')

  // Both the player and practice need a guide. Its own failed request can
  // be retried without double-mounting a player or losing the reference.
  await page.route('**/guide-*.js',route=>route.abort())
  await page.goto(topic)
  await failedFeature()
  await page.unroute('**/guide-*.js')
  await click('#retry-feature')
  await closeReference()
  assert.equal(await page.locator('studio-player .pod').count(),1)
  const lessonFile='**/packages/B01-E01-S009.js*'
  await page.route(lessonFile,route=>route.abort())
  await page.goto(base+'?lesson=B01-E01-S009')
  await visible('studio-message #retry-session')
  await page.unroute(lessonFile)
  await restorePage()
  await visible('studio-player [data-control="toggle"][aria-label="Play"]')
  assert.equal(await page.evaluate(()=>lessonDeck.playing),false)

  await page.route('**/practice-*.js',route=>route.abort())
  await page.goto(base+'?view=dashboard&lesson=B01-09&reference=desu')
  await failedFeature()
  const attempt = JSON.parse(await raw(page)).arrivals['B01-09']
  await page.unroute('**/practice-*.js')
  await click('#retry-feature')
  await closeReference()
  await visible('studio-badge .badge-desk')
  assert.deepEqual(JSON.parse(await raw(page)).arrivals['B01-09'],attempt)

  // Neither a missing bridge nor an incompatible one can open a legacy writer.
  const beforeBridgeFailure=await raw(page)
  const bridge=/\/studio-[a-f0-9]+\.js$/
  await page.route(bridge,route=>route.abort())
  await page.goto(base)
  await rootFailure(page,base,beforeBridgeFailure)
  await page.unroute(bridge)
  await page.route(bridge,route=>route.fulfill({
    contentType:'text/javascript',body:'globalThis.LearningShell = {revision:"old"}'
  }))
  await page.goto(base)
  await rootFailure(page,base,beforeBridgeFailure)
  await page.unroute(bridge)
  const entry = '**/aobane/app.js*'
  await page.route(entry,route=>route.fulfill({contentType:'text/javascript',body:''}))
  await page.goto(base)
  await rootFailure(page,base,beforeBridgeFailure)
  await page.unroute(entry)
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
  console.log(engine,release?'split':'bundled + file','dashboard, playback, review, guest backup and Angular recovery passed')
  await checkBadgeJourney(browser,engine,base,staged)
  await checkInteractions(browser,engine,base,staged)
  await checkRecovery(browser,base,staged)
  await checkRecording(browser,engine,base,staged)
  if (!classicBase) {
    console.log('Functional checks only. Supply --reference and its pinned commit for visual comparisons.')
    return
  }
  if (pinned) await checkLearn(browser,engine,base,classicBase,staged)
  const compare = check=>check(browser,engine,base,staged,classicBase)
  let pairs = pinned ? await compare(checkStatus) : 0
  // Collect both views' regression results, even when the first comparison fails.
  const failures = []
  for (const check of [checkPlayer, checkPractice]) {
    try { pairs += await compare(check) }
    catch (error) { console.error(error); failures.push(error) }
  }
  if (failures.length) throw new AggregateError(failures,'Player or practice regression')
  pairs += await compare(checkLayout)
  pairs += await compare(checkDialogs)
  pairs += await compare(checkShelf)
  pairs += await compare(checkReader)
  if (pinned) assert.equal(pairs,130,'Incomplete visual baseline')
}

try {
  await run()
} finally {
  await instance.close()
  referenceServer?.closeAllConnections()
  referenceServer?.close()
  server.closeAllConnections()
  server.close()
}
