// Run after a bundled journal build. The release directory is read-only.
// Chromium restarts with a throwaway profile. Only MSAL and the API are simulated.
import assert from 'node:assert/strict'
import {execFileSync} from 'node:child_process'
import {createHash,X509Certificate} from 'node:crypto'
import {once} from 'node:events'
import {cp,mkdtemp,readFile,rm,writeFile} from 'node:fs/promises'
import {createServer} from 'node:https'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {chromium} from 'playwright'
import {journalFixture} from './check-account-study.mjs'
import {checkAppShell, checkInstallPrompt, practiseAndReview} from './check-travel.mjs'
import {fixtureIdentity} from './fixture-identity.mjs'
import {bundledFiles,origin} from './serve-bundled.mjs'
import {writeTravelManifest} from './travel-manifest.mjs'

const root = await mkdtemp(join(tmpdir(),'aobane-travel-'))
const site = join(root,'site')
const apiOrigin = 'https://api.example.test'
const errors = []
let offline = false
let server
try {
  // Bind to loopback and trust only this run's temporary test certificate.
  // The actual account page requires HTTPS, including in the downloaded shell.
  execFileSync('openssl',['req','-newkey','rsa:2048','-x509','-nodes','-days','1',
    '-subj','/CN=127.0.0.1','-addext','subjectAltName=IP:127.0.0.1','-keyout','key.pem','-out','cert.pem'],
    {cwd:root,stdio:'ignore'})
  const cert = await readFile(join(root,'cert.pem'))
  const pin = createHash('sha256').update(new X509Certificate(cert).publicKey.export({type:'spki',format:'der'})).digest('base64')
  const files = bundledFiles(()=>site,errors)
  server = createServer({key:await readFile(join(root,'key.pem')),cert},(req,res)=>{
    if (offline) return res.destroy() // Also block fetches from a restarted service worker.
    if (req.method!=='GET' || req.headers.authorization) return res.writeHead(403).end()
    void files.handle({
      request:()=>({url:()=>origin+req.url,headers:()=>req.headers}),
      abort:()=>res.destroy(),
      fulfill:({status=200,contentType,headers,body})=>{
        res.writeHead(status,{'content-type':contentType || 'application/octet-stream',...headers})
        res.end(body)
      }
    }).catch(error=>{ errors.push(error.message); res.destroy() })
  })
  server.listen(0,'127.0.0.1')
  await once(server,'listening')
  const webOrigin = 'https://127.0.0.1:'+server.address().port
  await cp('dist/site',site,{recursive:true})
  const index = join(site,'index.html')
  const html = await readFile(index,'utf8')
  const old = html.match(/data-identity="(identity-[0-9a-f]{16}\.js)"/)?.[1]
  assert.ok(old && html.includes('data-account-page='),'Requires the journal build')
  const bundle = await fixtureIdentity(webOrigin,apiOrigin)
  const name = 'identity-'+createHash('sha256').update(bundle).digest('hex').slice(0,16)+'.js'
  await rm(join(site,old))
  await writeFile(join(site,name),bundle)
  await writeFile(index,html.replaceAll(old,name))
  const manifest = await writeTravelManifest(site,{journal:true})
  for (const file of ['account-study.html',name]) assert.ok(manifest.assets.some(asset=>asset.path===file))
  assert.ok(!manifest.assets.some(asset=>/profile-redirect|^api\//.test(asset.path)))

  const {connect,exchange,sync,notebooks} = journalFixture(webOrigin,apiOrigin)
  const observer = connect('observer')
  const events = async()=> (await observer.pull({
    version:1,language:'ja',courseId:'ja-aobane',generation:1,after:0,limit:64
  })).events
  const profile = {version:1,displayName:'River',timeZone:'Asia/Tokyo',dailyMinutes:23,
    languages:[{language:'ja',level:'beginner',dailyMinutes:31,readingAid:'kana',speechSpeed:'natural'}],
    enrolments:[{language:'ja',course:'ja-aobane',resume:null}]}
  let reads = 0
  const uploads = []
  async function api(route,learnerId) {
    if (offline) return route.abort('internetdisconnected')
    const request = route.request()
    if (request.url().startsWith(sync)) {
      if (request.url()===sync+'push' && request.method()==='POST')
        uploads.push(...request.postDataJSON().events.map(event=>event.eventId))
      return exchange(route)
    }
    assert.equal(request.url(),apiOrigin+'/api/v1/profile')
    const headers = {'access-control-allow-origin':webOrigin,'access-control-expose-headers':'ETag',
      'access-control-allow-methods':'GET','access-control-allow-headers':'authorization, content-type'}
    if (request.method()==='OPTIONS') return route.fulfill({status:204,headers})
    assert.equal(request.method(),'GET')
    assert.equal(await request.headerValue('authorization'),'Bearer '+learnerId)
    ++reads
    return route.fulfill({headers:{...headers,etag:'"'+learnerId+'-1"'},json:{learnerId,profile}})
  }

  const button = (host,name)=>host.getByRole('button',{name,exact:true})
  async function visit(device,disconnected,exercise,learnerId='first') {
    offline = disconnected
    const mobile = device==='personal'
    const context = await chromium.launchPersistentContext(join(root,device),{
      executablePath:process.env.CHROMIUM_PATH,args:['--ignore-certificate-errors-spki-list='+pin],
      serviceWorkers:'allow',offline,reducedMotion:'reduce',isMobile:mobile,hasTouch:mobile,
      viewport:mobile?{width:390,height:844}:{width:1280,height:900}
    })
    context.setDefaultTimeout(15000)
    context.on('weberror',e=>errors.push(e.error().message))
    const page = context.pages()[0] ?? await context.newPage()
    const failed = new Set()
    page.on('requestfailed',r=>failed.add(new URL(r.url()).pathname))
    page.on('response',r=>{ if (!r.ok()) failed.add(new URL(r.url()).pathname+' '+r.status()) })
    try {
      await context.route(apiOrigin+'/**',route=>api(route,learnerId))
      // A browser can report online with no internet route. Block the
      // provider too, even if navigator.onLine stays true after a restart.
      await context.addInitScript(({blocked,second})=>{
        window.studyFixture = true
        window.simulateSSO = true
        window.providerOffline = blocked
        if (second) sessionStorage.setItem('fixtureLogins','1')
      },{blocked:offline,second:learnerId==='second'})
      if (offline) await context.setOffline(true)
      const response = await page.goto(webOrigin+'/')
      if (offline) assert.ok(response.fromServiceWorker() && response.ok(),'Offline launch must use the downloaded release')
      const dashboard = page.getByRole('dialog',{name:'Account study',exact:true})
      const status = dashboard.getByRole('status')
      const lesson = page.frameLocator('iframe[title="Account lesson"]')
      const recording = lesson.locator('button.recording[data-session="B01-E01-S001"]')
      const resume = recording.filter({hasText:'Resume audio'})
      await exercise({page,context,lesson,dashboard,status,recording,resume})
    } catch (error) {
      // Only synthetic accounts and public lesson paths are in this test.
      console.error('Account travel',device,{offline,reads,uploads:uploads.length,errors,failed:[...failed].slice(-6)})
      for (const frame of page.frames()) console.error(await frame.evaluate(()=>({
        online:navigator.onLine,worker:navigator.serviceWorker?.controller?.state,
        dialogs:[...document.querySelectorAll('dialog[open]')].map(n=>n.getAttribute('aria-label')),
        messages:[...document.querySelectorAll('[role=alert],[role=status],[data-history-state]')].map(n=>n.textContent.slice(0,140))
      })).catch(()=>({detached:true})))
      throw error
    } finally { await context.close() }
  }
  async function signIn(page,remember) {
    await button(page,'Learner profile').click()
    const choice = page.getByRole('checkbox',{name:/Remember me on this device/i})
    assert.equal(await choice.isChecked(),false)
    if (remember) await choice.check()
    await button(page,'Sign in').click()
    await button(page,'Account dashboard').click()
  }
  async function signedOut({page,dashboard}) {
    const before = reads
    await button(page,'Learner profile').click()
    await button(page,'Sign in').waitFor()
    assert.equal(await dashboard.count(),0)
    assert.equal(await page.locator('[data-account-verified]').count(),0)
    assert.equal(reads,before)
  }

  const note = 'Say this in the afternoon'
  async function notebook(lesson,edit=false) {
    await button(lesson.locator('studio-learn'),'My words').click()
    const dialog = lesson.getByRole('dialog',{name:'My words',exact:true})
    const book = dialog.locator('studio-dictionary')
    const row = book.locator('details')
    await row.locator('summary').filter({hasText:'こんにちは'}).click()
    assert.equal(await row.count(),1)
    assert.equal(await row.locator('.example').count(),1)
    assert.match(await row.locator('.example').innerText(),/Meet Ren/)
    await button(row,'Hear word').waitFor()
    await button(row,'Open lesson').waitFor()
    if (edit) {
      await row.locator('textarea').fill(note)
      await row.getByLabel(/Tags/).fill('travel, station')
      await button(row,'Save changes').click()
      await book.getByRole('status').filter({hasText:/updated/}).waitFor()
    } else {
      assert.equal(await row.locator('textarea').inputValue(),note)
      assert.equal(await row.getByLabel(/Tags/).inputValue(),'travel, station')
      await row.locator('textarea').fill('Unsaved note')
      await book.getByRole('searchbox').fill('no such entry')
      await row.waitFor({state:'detached'})
      await book.getByRole('searchbox').fill('station afternoon')
      await row.locator('summary').click()
      assert.equal(await row.locator('textarea').inputValue(),'Unsaved note')
      await row.locator('summary').waitFor()
    }
    assert.ok(await book.evaluate(el=>el.scrollWidth<=el.clientWidth+1),'Narrow notebook overflow')
    await button(dialog,'Close').click()
  }

  async function tools(lesson) {
    const learn = lesson.locator('studio-learn')
    await button(learn,'Today’s plan').click()
    const plan = lesson.getByRole('dialog',{name:'Today’s plan'})
    // The daily cap, language allocation and zone come from the account.
    await plan.getByText(/23 min goal/).waitFor()
    await button(plan,'5 min').click()
    await plan.getByRole('status').filter({hasText:/About [1-5] min/}).waitFor()
    const first = await plan.locator('li h3').first().innerText()
    await button(plan,'Close').click()
    await button(learn,'Study insights').click()
    const report = lesson.getByRole('dialog',{name:'Study insights'})
    await report.getByText(/Days use Asia\/Tokyo/).waitFor()
    await report.locator('.listening .pace').filter({hasText:/Natural [1-9]/}).waitFor()
    await button(report,'Close').click()
    return first
  }

  async function checkCompleted(lesson) {
    const summary = lesson.locator('studio-learn .summary')
    await summary.getByText(/^1 of [0-9]+ complete$/).waitFor()
    await summary.getByText('1 saved across all tracks',{exact:true}).waitFor()
    await summary.getByText('0 due for review',{exact:true}).waitFor()
  }

  const episode = manifest.lessons.filter(row=>row.groups[0].startsWith('B01-E01 · '))
  assert.ok(episode.length>1 && episode.some(row=>row.id==='meet-ren'))
  await visit('personal',false,async ({page,lesson,status})=>{
    await signIn(page,true)
    await status.filter({hasText:'Account study · Synced'}).waitFor()
    await checkAppShell(page,'account')
    await button(lesson.locator('studio-learn'),'Downloads').click()
    const packs = lesson.getByRole('dialog',{name:'Downloads',exact:true})
    await checkInstallPrompt(page,packs)
    await packs.getByRole('combobox',{name:'Download selection'}).selectOption({label:'Episode · '+episode[0].groups[0]})
    await packs.getByText(episode.length+' lessons to add',{exact:true}).waitFor()
    await button(packs,'Download set').click()
    const failure = packs.getByRole('alert')
    await packs.locator('.ready,[role=alert]').first().waitFor({timeout:120_000})
    assert.deepEqual(await failure.allTextContents(),[])
    assert.equal(await packs.getByText('Ready offline',{exact:true}).count(),episode.length)
    for (const row of episode) await button(packs,'Open '+row.title).waitFor()
    await button(packs,'Verify downloads').click()
    await packs.getByText('Downloads verified.',{exact:true}).waitFor({timeout:120_000})
    await page.waitForFunction(()=>navigator.serviceWorker.controller?.state==='activated')
  })

  const initial = reads
  await visit('personal',false,async ({page,status,recording})=>{
    await status.filter({hasText:'Account study · Synced'}).waitFor()
    await recording.waitFor()
    assert.ok(reads>initial,'A browser restart must revalidate the remembered account')
    assert.deepEqual(await page.evaluate(()=>window.testPrompts),[])
    // Emulate the provider's encrypted cache ending with the browser.
    // No cached provider account will be available until silent SSO.
    await page.evaluate(()=>localStorage.removeItem('fixtureAccount'))
  })

  // No remote response is available to the next two browser processes
  // until reconnect. The account journal has no activity yet.
  assert.deepEqual(await events(),[])
  const before = reads
  await visit('personal',true,async ({page,lesson,status,resume})=>{
    await status.filter({hasText:'Account study · Offline'}).waitFor()
    assert.deepEqual(await page.evaluate(()=>window.testPrompts),[])
    // A missing recording must not fall through into guest study or emit a
    // checkpoint. Use the saved lesson offered within the account instead.
    await lesson.locator('button.recording[data-session="B01-E02-S001"]').click()
    const packs = lesson.getByRole('dialog',{name:'Downloads',exact:true})
    await packs.getByRole('alert').filter({hasText:/Offline.*reconnect/i}).waitFor()
    assert.equal(await packs.getByRole('link',{name:'Open Meet Ren'}).count(),0)
    await button(packs,'Open Meet Ren').click()
    const player = lesson.locator('studio-player .pod')
    await player.locator('[data-chapter="1"]').click()
    const slider = player.locator('#pod-seek')
    await player.locator('#pod-lines [data-cue][aria-current="true"]:not([data-cue="0"])').waitFor({state:'attached'})
    await player.locator('[data-control="toggle"][aria-label="Pause"]').click()
    assert.ok(await player.locator('#pod-error').isHidden())
    await player.locator('.pod-transcript summary').click()
    const word = player.locator('#pod-lines .wg-ja [data-model="emiHello"]').first()
    await word.evaluate(el=>el.scrollIntoView({block:'center',behavior:'instant'}))
    await word.press('Enter')
    const guide = player.locator('#wg-card')
    await guide.locator('[data-wg="save"]').press('Enter')
    await guide.locator('[data-wg="save"][aria-disabled="true"]').waitFor()
    await guide.locator('[data-wg="close"]').press('Enter')
    await slider.fill('7.25')
    await lesson.locator('[data-control="back"]').click()
    await resume.waitFor()
    await notebook(lesson,true)
    // Complete the downloaded practice and grade its card before a cold
    // restart. The second offline process must recover both from the outbox.
    await lesson.locator('studio-learn button.session[data-session="B01-E01-S001"]').tap()
    await practiseAndReview(lesson)
    await status.filter({hasText:/Offline · [1-9]\d* queued/}).waitFor()
    assert.ok(!await page.evaluate(()=>Object.keys(localStorage).some(k=>k.startsWith('learning.guest.words.'))))
  })

  let firstStep
  await visit('personal',true,async ({page,context,dashboard,status,resume,lesson})=>{
    await resume.waitFor()
    await status.filter({hasText:/Offline · [1-9]\d* queued/}).waitFor()
    await checkCompleted(lesson)
    await notebook(lesson)
    firstStep = await tools(lesson)
    assert.equal(reads,before)
    assert.equal(notebooks.get('first:ja')?.size ?? 0,0)
    assert.deepEqual(await events(),[])
    offline = false
    await page.evaluate(()=>{ window.providerOffline = false })
    await context.setOffline(false)
    await status.filter({hasText:'Account study · Synced'}).waitFor()
    assert.ok(reads>before,'Reconnect must revalidate the learner')
    assert.equal(await page.evaluate(()=>window.silentRenewed),true)
    assert.deepEqual(await page.evaluate(()=>window.testPrompts),[])
    const saved = await events()
    assert.ok(saved.some(e=>e.type==='checkpoint' && e.sessionId==='B01-E01-S001' && e.offsetMs>0))
    assert.ok(saved.some(e=>e.type==='listen' && e.sessionId==='B01-E01-S001' && e.cueId==='Q001'))
    assert.ok(!JSON.stringify(saved).includes(note),'Private notes must not enter the activity journal')
    assert.equal(notebooks.get('first:ja')?.size,2,'One saved encounter and one annotation')
    assert.ok(!saved.some(e=>e.sessionId==='B01-E02-S001'))
    assert.deepEqual(saved.filter(e=>e.type==='complete').map(e=>e.sessionId),['B01-E01-S001'])
    assert.deepEqual(saved.filter(e=>e.type==='review').map(e=>[e.sessionId,e.cardId,e.grade,e.stage]),
      [['B01-E01-S001','R001',2,1]])
    assert.deepEqual(uploads,saved.map(e=>e.eventId),'Each queued event must be sent once')
    assert.equal(new Set(uploads).size,uploads.length,'A reconnect replayed an event')
    await button(dashboard,'Learner profile').click()
    await button(page,'Sign out').click()
    await button(page,'Sign in').waitFor()
  })

  await visit('personal',true,signedOut)
  await visit('personal',false,async state=>{
    await signedOut(state)
    const {page,lesson,status} = state
    await button(page.getByRole('dialog',{name:'Learner profile'}),'Close').click()
    async function emptyNotebook(host) {
      await button(host.locator('studio-learn'),'My words').click()
      const book = host.getByRole('dialog',{name:'My words'})
      await book.getByText('Save a word in context',{exact:true}).waitFor()
      assert.equal(await book.locator('details').count(),0)
      await button(book,'Close').click()
    }
    // The old private journal is still on this device, but neither the guest
    // nor a different enrolled learner may see its words or listening history.
    await emptyNotebook(page)
    await signIn(page,false)
    await status.filter({hasText:'Account study · Synced'}).waitFor()
    await emptyNotebook(lesson)
    await button(lesson.locator('studio-learn'),'Study insights').click()
    await lesson.locator('studio-insights .listening').filter({hasText:/Play a Japanese line/}).waitFor()
  },'second')
  await visit('replacement',false,async ({page,context,resume,lesson,status})=>{
    await signIn(page,false)
    await resume.waitFor()
    await status.filter({hasText:'Account study · Synced'}).waitFor()
    await checkCompleted(lesson)
    await notebook(lesson)
    assert.equal(await tools(lesson),firstStep,'Both browsers should recommend the same first step')
    const received = await events()
    offline = true
    await context.setOffline(true)
    await status.filter({hasText:'Account study · Offline'}).waitFor()
    offline = false
    await context.setOffline(false)
    await status.filter({hasText:'Account study · Synced'}).waitFor()
    assert.deepEqual(await events(),received,'Desktop reconnect must not replay restored activity')
  })
  await visit('replacement',false,signedOut)
  // Reconstruct the saved checkpoint from public session definitions, even
  // on a fresh device which has never downloaded any recordings.
  await visit('shell-only',false,async ({page,status,resume})=>{
    await signIn(page,true)
    await resume.waitFor()
    await status.filter({hasText:'Account study · Synced'}).waitFor()
    await checkAppShell(page,'account')
  })
  await visit('shell-only',true,async ({page,status,resume,lesson})=>{
    await status.filter({hasText:'Account study · Offline'}).waitFor()
    await resume.waitFor()
    await checkCompleted(lesson)
    assert.equal(await page.evaluate(()=>caches.has('aobane-travel-v1')),false)
  })
  assert.deepEqual(uploads,(await events()).map(e=>e.eventId))
  assert.deepEqual(errors,[])
  console.log('A complete episode survived two offline Chromium restarts. A fresh desktop restored the audio position, completion, review schedule, My words, daily plan and listening insights. Queued progress synced once. Sign-out and shared-device isolation passed.')
} finally {
  server?.close()
  server?.closeAllConnections()
  await rm(root,{recursive:true,force:true})
}
