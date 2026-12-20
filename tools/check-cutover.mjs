import assert from 'node:assert/strict'
import {readFile, realpath} from 'node:fs/promises'
import {extname, resolve, sep} from 'node:path'

const types = {'.html':'text/html; charset=UTF-8','.css':'text/css','.js':'text/javascript',
  '.webp':'image/webp','.svg':'image/svg+xml','.woff':'font/woff','.mp3':'audio/mpeg'}
const origin = 'http://127.0.0.1'
const session = 'B01-E01-S009'
const key = 'language-learning.ja-aobane.v1'
const reviewId = 'ex-B01-0'

// Only the files behind the URL change. Keep both localStorage and IndexedDB
// on one origin throughout, including a tab running code from the first visit.
export async function checkCutover(browser, engine, previousDir, candidateDir) {
  const previous = await realpath(previousDir)
  const candidate = await realpath(candidateDir)
  assert.notEqual(previous,candidate,'Build rollback and candidate in separate directories')
  const html = await Promise.all([previous,candidate].map(root=>readFile(resolve(root,'index.html'),'utf8')))
  for (const entry of html) {
    assert.match(entry,/id="learning-shell"/)
    assert.doesNotMatch(entry,/name="learning-media" content="blob"/,'Use bundled builds for the rehearsal')
  }
  assert.notEqual(html[0],html[1],'Cannot rehearse a release against itself')
  let root = previous
  const context = await browser.newContext({serviceWorkers:'block',reducedMotion:'reduce'})
  const errors = []
  context.on('weberror',error=>errors.push(error.error().message))
  context.setDefaultTimeout(9000)
  try {
    // Fulfil requests with the original bytes, including the ranges requested
    // by the media element. No secrets, real profile or external site is used.
    await context.route(/^https?:\/\//,async route=>{
      const request = route.request()
      const url = new URL(request.url())
      const file = resolve(root,url.pathname==='/' ? 'index.html' : '.'+url.pathname)
      if (url.origin!==origin || !file.startsWith(root+sep)) {
        errors.push('Unexpected request to '+url.origin)
        return route.abort()
      }
      const bytes = await readFile(file).catch(()=>null)
      if (!bytes) return route.fulfill({status:404})
      const contentType = types[extname(file)]
      const range = request.headers().range?.match(/^bytes=(\d+)-(\d*)$/)
      const headers = {'cache-control':'no-store','accept-ranges':'bytes'}
      if (!range) return route.fulfill({headers,contentType,body:bytes})
      const first = Number(range[1])
      const last = Math.min(bytes.length-1,Number(range[2] || bytes.length-1))
      if (first>last) return route.fulfill({status:416})
      headers['content-range'] = 'bytes '+first+'-'+last+'/'+bytes.length
      return route.fulfill({status:206,headers,contentType,body:bytes.subarray(first,last+1)})
    })
    const snapshot = async tab=>{
      const {state,health} = await tab.evaluate(async key=>{
        await progressStore.flush()
        return {health:progressStore.health,state:JSON.parse(localStorage.getItem(key))}
      },key)
      assert.equal(health,'mirrored')
      return state
    }
    const action = (tab,name)=>tab.locator('.badge-desk [data-bd="'+name+'"]').click()
    const turn = (tab,n)=>tab.locator('.badge-desk .lesson > .label').filter({hasText:'Turn '+n+'/2'}).waitFor()
    const navigate = (tab,url)=>tab.goto(origin+'/'+url)
    const old = await context.newPage()
    await navigate(old,'?view=classic#core/beginner')
    await old.locator('.plan-module summary').first().click()
    await old.locator('[data-review-id="'+reviewId+'"]').click()
    assert.deepEqual((await snapshot(old)).cards[reviewId],{stage:0,at:0})

    await navigate(old,'?view=classic&lesson=badge-mix-up')
    const pause = ()=>old.locator('[data-control="toggle"][aria-label="Pause"]').click()
    await old.locator('[data-chapter="1"]').click()
    await pause()
    await old.locator('[data-take="practice"]').click()
    await old.locator('.pod-transcript summary').click()
    await old.locator('#pod-lines [data-cue="2"]').click()
    await old.waitForFunction(()=>Number(document.querySelector('#pod-seek').value)>6.65)
    await pause()
    const position = await old.locator('#pod-seek').inputValue()
    await old.locator('[data-control="practice"]').click()
    for (const [step,answer] of [1,2,0,2,0,1,2].entries()) {
      if (step>=3) await action(old,'text')
      await old.locator('[data-choice="'+answer+'"]').click()
      await action(old,'next')
    }
    await turn(old,1)
    await action(old,'text')
    assert.equal(await old.locator('studio-navigation,studio-badge').count(),0)
    const before = await snapshot(old)
    const bookmark = before.audioLessons['badge-mix-up']
    assert.deepEqual([bookmark.chapterId,bookmark.cueId,bookmark.delivery],['C02','Q003','practice'])
    assert.ok(Math.abs(bookmark.position-Number(position))<.01)
    assert.equal(before.arrivals['B01-09'].attempt.stepId,'A008')
    assert.equal(before.arrivals['B01-09'].attempt.rounds[7].turn,0)

    root = candidate
    const page = await context.newPage()
    await navigate(page,'?lesson=B01-09')
    await page.locator('studio-badge').waitFor()
    await turn(page,1)
    await action(page,'reply')
    await turn(page,2)
    await page.locator('#bd-audio').filter({hasText:'Your turn.'}).waitFor()
    const review = ()=>page.locator('#nav [data-page="review"]').click()
    await review()
    await page.getByRole('button',{name:'Reveal answer'}).click()
    const gradedAt = Date.now()
    await page.clock.setFixedTime(gradedAt)
    await page.getByRole('button',{name:/^Good/}).click()
    await page.locator('studio-review').getByText('All caught up',{exact:true}).waitFor()
    const advanced = await snapshot(page)

    function verify(state) {
      assert.equal(state.guestMirror.id,before.guestMirror.id)
      assert.equal(state.progressIds.audio['badge-mix-up'],session)
      assert.equal(state.progressIds.arrivals['B01-09'],session)
      assert.deepEqual(state.audioLessons['badge-mix-up'],bookmark)
      const {stepId,rounds} = state.arrivals['B01-09'].attempt
      assert.equal(stepId,'A008')
      const current = rounds.find(round=>round?.activityId===stepId)
      assert.equal(current.turn,1)
      assert.ok(current.text && current.second.heard)
      assert.equal(state.history,1)
      assert.deepEqual(state.cards[reviewId],{stage:1,at:gradedAt+86400000})
    }
    verify(advanced)
    await old.bringToFront()
    await old.locator('#save').filter({hasText:'Conflicting saves'}).waitFor()
    await old.locator('#sound').click()
    await old.getByLabel('Slow down all examples').check()
    assert.deepEqual(await snapshot(page),advanced,'A stale tab overwrote the new attempt')
    await old.close()

    // Roll back using a fresh document, then roll forward again. Both views
    // must actually resume the second turn and treat the graded card as future.
    for (const [release,view] of [[previous,'classic'],[candidate,'dashboard']]) {
      root = release
      await navigate(page,'?view='+view+'&lesson=B01-09')
      await turn(page,2)
      assert.equal(await page.locator('studio-badge').count(),root===candidate ? 1 : 0)
      verify(await snapshot(page))
      await review()
      await page.getByText('All caught up',{exact:true}).waitFor()
    }
    await navigate(page,'?view=classic&lesson=meet-ren&reference=desu')
    await page.locator('dialog[open] studio-shelf').getByRole('heading',{name:'Names and です',exact:true}).waitFor()
    await page.keyboard.press('Escape')
    await page.locator('studio-player .pod').waitFor()
    await navigate(page,'#core/advanced')
    await page.locator('studio-curriculum #plan-filter').waitFor()
    assert.equal(await page.locator('.plan-module').count(),40)
    await navigate(page,'?view=classic&course=ja-aobane&lesson='+session+'#core')
    await page.locator('studio-player [data-take="practice"][aria-pressed="true"]').waitFor()
    assert.equal(await page.locator('#pod-seek').inputValue(),position)
    verify(await snapshot(page))
    assert.deepEqual(errors,[])
    console.log(engine,'same-origin Angular cutover, stale tab, classic rollback, forward recovery and old links passed')
  } finally {
    await context.close()
  }
}
