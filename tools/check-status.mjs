import assert from 'node:assert/strict'
import {mkdir, writeFile} from 'node:fs/promises'
import {difference, settledCapture} from './visual-comparison.mjs'

// A delayed start, view switch or failed feature must never leave two sets
// of header controls or two live regions for the same message.
export async function checkFrame(page, angular) {
  const invalid = await page.evaluate(()=>{
    const selectors = ['header','footer','#brand','#mark','#course-title','#sound','#nav','#course-name',
      '#save','#notice','header [aria-label="Kana charts"]','header [aria-label="Foundations"]']
    return selectors.filter(selector=>document.querySelectorAll(selector).length!==1)
  })
  assert.deepEqual(invalid,[],'Missing or duplicated shared controls')
  for (const selector of ['header[studioHeader]','footer[studioFooter]','#notice[studioNotice]'])
    assert.equal(await page.locator(selector).count(),angular ? 1 : 0,selector+' on '+page.url())
  assert.equal(await page.locator('#nav [data-page]').count(),4)
  assert.equal(await page.locator('#brand').getAttribute('aria-label'),'Aobane · Japanese home')
  assert.equal(await page.locator('#notice').getAttribute('role'),'status')
  if (angular) {
    assert.equal(await page.locator('#notice').getAttribute('aria-atomic'),'true')
    assert.equal(await page.locator('#save').getAttribute('role'),'status')
  }
  assert.equal(await page.locator('#course-name').textContent(),'青羽 · Japanese')
}

// Compare built releases in separate contexts. Older prototype fixtures
// don't provide the same guest-store and notification APIs.
export async function checkStatus(browser, engine, base, serveMedia, classicBase = base) {
  const errors = [], diffs = []
  const pages = await Promise.all(['classic','dashboard'].map(async view=>{
    // Match checkLayout's desktop starting point. Changing the viewport for
    // every capture forces the sticky header to repaint after the fonts load.
    // A cold 390px first paint can retain different rounded-edge pixels.
    const context = await browser.newContext({viewport:{width:1280,height:900},reducedMotion:'reduce'})
    const page = await context.newPage()
    page.setDefaultTimeout(9000)
    page.on('pageerror',error=>errors.push(error.message))
    if (serveMedia) await page.route(serveMedia.url,serveMedia.handle)
    // The longer B01 estimate wraps differently on the curriculum page.
    // Render the same published times before either footer is measured.
    if (view==='classic') await page.route('**/courses/ja/aobane/study-times.js*',
      route=>route.fulfill({path:'web/courses/ja/aobane/study-times.js',contentType:'application/javascript'}))
    await page.clock.install()
    await page.goto((view==='classic'?classicBase:base)+'?view='+view+'#core/beginner')
    await page.locator('.plan-module summary').first().waitFor()
    await checkFrame(page,view==='dashboard')
    await page.addStyleTag({content:'* {animation:none!important;transition:none!important;scroll-behavior:auto!important}'})
    return page
  }))
  const both = action=>Promise.all(pages.map(action))
  let count = 0
  async function compare(selectors) {
    for (const width of [390,1280]) {
      await both(async page=>{
        await page.setViewportSize({width,height:844})
        await page.mouse.move(0,0)
        await page.evaluate(async()=>{
          document.activeElement.blur()
          window.scrollTo({top:0,behavior:'instant'})
          await document.querySelector('#mark').decode()
          // Resolve layout at the new breakpoint before waiting on the fonts it needs.
          document.querySelector('header').getBoundingClientRect()
          await document.fonts.ready
          await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)))
        })
      })
      for (const selector of selectors) {
        const name = 'shared-'+selector.replace('#','')+'-'+width
        const [classic,angular] = await both(async page=>{
          const element = page.locator(selector)
          assert.ok(await element.evaluate(el=>el.scrollWidth<=el.clientWidth+1 && el.getBoundingClientRect().width<=innerWidth),name+' overflow')
          return settledCapture(page,name,()=>element.screenshot({animations:'disabled'}))
        })
        const match = classic.equals(angular)
        if (!match) {
          diffs.push(name)
          console.log(name,JSON.stringify(await difference(pages[0],classic,angular,selector)))
        }
        if (!match || process.env.KEEP_VISUAL) {
          const output = 'dist/visual/'+engine
          await mkdir(output,{recursive:true})
          await writeFile(output+'/'+name+'-classic.png',classic)
          await writeFile(output+'/'+name+'-angular.png',angular)
        }
        count++
      }
    }
  }
  try {
    await compare(['header','footer'])
    await both(async page=>{
      const notice = page.locator('#notice')
      assert.ok(await notice.isHidden())
      await page.locator('.plan-module summary').first().click()
      await page.locator('[data-review-id="ex-B01-0"]').click()
      await notice.filter({hasText:'Added to your review deck.'}).waitFor()
      assert.equal(await page.locator('#nav .badge').innerText(),'1')
      await page.clock.fastForward(3800)
      await page.evaluate(()=>signal('Recording unavailable. Try again or use the transcript.'))
      await notice.filter({hasText:'Recording unavailable.'}).waitFor()
      // The original timeout has expired, but the replacement is still live.
      await page.clock.fastForward(1500)
      assert.ok(await notice.isVisible())
    })
    await compare(['#notice'])
    await both(async page=>{
      await page.clock.fastForward(3600)
      await page.locator('#notice').waitFor({state:'hidden'})
      // A real second tab should update the first tab's footer without a
      // save or reload. A later edit must leave the other tab's data intact.
      await page.evaluate(()=>progressStore.flush())
      const second = await page.context().newPage()
      const key = 'language-learning.ja-aobane.v1'
      try {
        await second.goto(new URL('/?view=classic',page.url()).href)
        await second.locator(page === pages[0] ? '.dashboard-open' : 'studio-learn #session-title').waitFor()
        await second.locator('#sound').click()
        await second.getByLabel('Slow down all examples').check()
        await second.evaluate(()=>progressStore.flush())
        const latest = await second.evaluate(key=>localStorage.getItem(key),key)
        assert.equal(JSON.parse(latest).slow,true)
        await page.locator('#save').filter({hasText:'Conflicting saves · local copies preserved · session only'}).waitFor()
        await page.locator('#sound').press('Enter')
        await page.getByLabel('Slow down all examples').check()
        await page.keyboard.press('Escape')
        await page.locator('#sound:focus').waitFor()
        assert.equal(await page.evaluate(key=>localStorage.getItem(key),key),latest)
      } finally {
        await second.close()
      }
    })
    console.log(engine,count-diffs.length+'/'+count,'identical header, footer and notice captures',JSON.stringify(diffs))
    assert.deepEqual(errors,[])
    assert.deepEqual(diffs,[])
    return count
  } finally {
    await both(page=>page.context().close())
  }
}
