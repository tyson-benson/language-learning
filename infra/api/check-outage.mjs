// Run after a bundled build. With a public studio URL, use its actual lesson
// and media first. The offline leg always reads the separate local build.
import assert from 'node:assert/strict'
import {once} from 'node:events'
import {realpath} from 'node:fs/promises'
import {createServer} from 'node:http'
import {chromium} from 'playwright'
import {checkBadgeJourney} from '../../tools/check-badge-journey.mjs'
import {bundledFiles, origin} from '../../tools/serve-bundled.mjs'

const [site,api='https://learner-api.invalid'] = process.argv.slice(2)
if (site) assert.match(site,/^https:\/\/[a-z0-9-]+(?:\.[a-z0-9-]+)?\.azurestaticapps\.net\/?$/,'Expected a Static Web Apps origin')
assert.match(api,/^https:\/\/(?:learner-api\.invalid|learn-stage-[a-z0-9]{13}(?:-[a-z0-9]+)?(?:\.[a-z0-9-]+)?\.azurewebsites\.net)$/,'Expected the staging API origin')
const root = await realpath('dist/site')
const errors = []
const files = bundledFiles(()=>root,errors)

// Exercise actual HTTP delivery on PRs without Azure access. Use the same
// media range handling as the completely offline Playwright route below.
function serve(req,res) {
  const request = {url:()=>new URL(req.url,origin).href,headers:()=>req.headers}
  files.handle({
    request:()=>request,
    abort:()=>res.writeHead(403).end(),
    fulfill({status=200,headers,body,contentType}) {
      res.writeHead(status,{'content-type':contentType ?? 'text/plain','content-length':body?.length ?? 0,...headers}).end(body)
    }
  }).catch(()=>res.destroy())
}

async function verifyGrade(page) {
  // Read only the pass/fail result. Keep the snapshot and guest IDs in the
  // temporary browser context, including when the check fails.
  const ok = await page.evaluate(async()=>{
    const key = 'language-learning.ja-aobane.v1'
    const request = op=>new Promise((resolve,reject)=>{
      op.onsuccess = ()=>resolve(op.result)
      op.onerror = ()=>reject(Error('Could not inspect offline journal'))
    })
    const db = await request(indexedDB.open(key+'.guest'))
    try {
      const tx = db.transaction(['events','outbox','progress'])
      const [events,outbox,raw] = await Promise.all([
        request(tx.objectStore('events').getAll()), request(tx.objectStore('outbox').getAll()),
        request(tx.objectStore('progress').get('current'))
      ])
      const state = JSON.parse(raw)
      const reviews = events.filter(e=>e.type==='review')
      const [grade] = reviews
      const card = Object.keys(state.progressIds.cards).find(slot=>{
        const [session,id] = state.progressIds.cards[slot]
        return session==='B01-E01-S009' && id==='R001'
      })
      return raw===localStorage.getItem(key) && state.history===1 && reviews.length===1 &&
        grade.sessionId==='B01-E01-S009' && grade.cardId==='R001' && grade.grade===2 &&
        state.cards[card]?.at===grade.dueAt && state.cards[card]?.stage===grade.stage &&
        outbox.some(e=>e.eventId===grade.eventId && e.dueAt===grade.dueAt)
    } finally { db.close() }
  })
  assert.ok(ok,'Expected one durable review and its pending sync record')
}

async function rehearse(browser,base,offline) {
  const context = await browser.newContext({offline,serviceWorkers:'block',acceptDownloads:true,reducedMotion:'reduce'})
  const mode = offline ? 'Offline bundle' : site ? 'Azure guest' : 'Loopback HTTP'
  const health = api+'/api/v1/health'
  let probes = 0, unexpected = 0
  context.on('weberror',()=>errors.push('Uncaught browser error'))
  context.setDefaultTimeout(15000)
  try {
    await context.route(files.url,route=>{
      const req = route.request()
      const url = new URL(req.url())
      if (url.origin===api || url.pathname.startsWith('/api/') || url.hostname.endsWith('.azurewebsites.net')) {
        if (req.url()===health && req.method()==='GET') probes++
        else unexpected++
        return route.abort('connectionfailed')
      }
      if (offline) return files.handle(route)
      if (['GET','HEAD'].includes(req.method()) && (url.origin===new URL(base).origin ||
          (site && url.protocol==='https:' && url.hostname.endsWith('.blob.core.windows.net'))))
        return route.continue()
      unexpected++
      return route.abort()
    })

    // Guests have no reason to query a private profile. Prove the simulated
    // outage with an explicit, credential-free health probe on this origin.
    const probe = await context.newPage()
    const start = performance.now()
    await probe.goto(base)
    await probe.locator('studio-learn #session-title').waitFor()
    const homeMs = Math.round(performance.now()-start)
    const unavailable = await probe.evaluate(async url=>{
      try {
        await fetch(url,{credentials:'omit',cache:'no-store',redirect:'error',referrerPolicy:'no-referrer'})
        return false
      } catch { return true }
    },health)
    assert.ok(unavailable && probes===1,'The learner API outage was not exercised')
    await probe.getByRole('button',{name:'Download progress',exact:true}).waitFor()
    await probe.close()

    // Keep the same context across the shared journey and a fresh tab.
    // The journey checks real audio playback, transcript seek, a half-finished
    // exchange, one scheduled review, a portable backup and bookmark resume.
    await checkBadgeJourney(context,'chromium',base)
    const resumed = await context.newPage()
    await resumed.goto(base)
    await resumed.getByText('1 due for review',{exact:true}).waitFor()
    await resumed.getByRole('button',{name:'Download progress',exact:true}).waitFor()
    await verifyGrade(resumed)
    assert.equal(probes,1,'Guest study unexpectedly probed the API')
    assert.equal(unexpected,0,'Guest study made an unexpected request')
    assert.deepEqual(errors,[])
    console.log(mode+' passed during simulated API outage. Home '+homeMs+' ms, one blocked probe, zero guest API requests, one recovered grade.')
  } finally { await context.close() }
}

const browser = await chromium.launch({executablePath:process.env.CHROMIUM_PATH})
const server = site ? undefined : createServer(serve)
try {
  if (server) {
    server.listen(0,'127.0.0.1')
    await once(server,'listening')
  }
  await rehearse(browser,site ? new URL('/',site).href : origin+':'+server.address().port+'/',false)
  await rehearse(browser,origin+'/',true)
} finally {
  server?.close()
  await browser.close()
}
