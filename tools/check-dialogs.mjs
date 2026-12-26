import {referenceProgress, referenceVoices, voiceNames} from './check-course-fixtures.mjs'
import assert from 'node:assert/strict'
import {mkdir, writeFile} from 'node:fs/promises'

// Both pages use disposable browser contexts. Keep the same practice log
// behind each native dialog so the translucent backdrops also match.
export async function checkDialogs(browser, engine, base, serveMedia, classicBase = base) {
  const reference = process.env.PROTOTYPE_ORIGIN
  if (reference && !['127.0.0.1','localhost'].includes(new URL(reference).hostname))
    throw Error('Serve the prototype on loopback')
  const output = 'dist/visual/'+engine
  const errors = [], diffs = []
  const pages = await Promise.all(['classic','dashboard'].map(async view=>{
    const page = await browser.newPage({viewport:{width:1280,height:844},reducedMotion:'reduce'})
    page.setDefaultTimeout(9000)
    page.on('pageerror',error=>errors.push(error.message))
    if (serveMedia) await page.route(serveMedia.url,serveMedia.handle)
    await page.addInitScript(()=>{
      if (!localStorage.getItem('language-learning.ja-aobane.v1'))
        localStorage.setItem('aobane.story.v1',JSON.stringify({
          current:0, sessions:[{}], history:7, cards:{'0-0':{stage:1,at:1000}},
          arrivals:{'B01-01':{done:true}}
        }))
    })
    return {page,view}
  }))
  const both = fn=>Promise.all(pages.map(({page,view})=>fn(page,view)))
  const updated = view=>!reference || view==='dashboard'
  const dialog = page=>page.locator('#modal[open]')
  const button = (page,name)=>dialog(page).getByRole('button',{name,exact:true})
  const speed = page=>dialog(page).getByLabel('Slow down all examples')
  const saved = page=>page.evaluate(async()=>{
    await progressStore.flush?.()
    return JSON.parse(localStorage.getItem('language-learning.ja-aobane.v1'))
  })
  async function progress(page,view) {
    await page.locator(view==='classic'?'.hero':'#session-title').waitFor()
    await page.addStyleTag({content:'* {animation:none!important;transition:none!important;scroll-behavior:auto!important}'})
    await page.locator('[data-page="progress"]').click()
    await page.locator(view==='classic'?'.metric':'studio-progress .metric').first().waitFor()
    if (!reference && view==='classic') {
      await referenceProgress(page)
      await referenceVoices(page)
    }
  }
  async function sample(page,name,id) {
    const [response] = await Promise.all([
      page.waitForResponse(r=>r.url().includes('/audio/'+id+'.') && r.url().endsWith('.mp3')),
      button(page,name).click()
    ])
    assert.ok(response.ok(),name+' sample failed to load')
  }
  let count = 0
  async function compare(step) {
    for (const width of [390,1280]) {
      const name = 'dialog-'+step+'-'+width
      const [classic,angular] = await both(async (page,view)=>{
        await page.setViewportSize({width,height:844})
        await page.mouse.move(0,0)
        await dialog(page).waitFor()
        assert.equal(await dialog(page).locator('studio-dialog').count(),view==='classic'?0:1)
        const fits = await dialog(page).evaluate(async el=>{
          await document.fonts.ready
          window.scrollTo(0,0)
          el.scrollTop = 0
          await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)))
          return el.scrollWidth<=el.clientWidth+1 && el.getBoundingClientRect().width<=innerWidth
        })
        assert.ok(fits,name+' '+view+' overflow')
        return page.screenshot({animations:'disabled'})
      })
      const match = classic.equals(angular)
      if (!match) diffs.push(name)
      if (!match || process.env.KEEP_VISUAL) {
        await mkdir(output,{recursive:true})
        await writeFile(output+'/'+name+'-classic.png',classic)
        await writeFile(output+'/'+name+'-angular.png',angular)
      }
      count++
    }
  }
  try {
    await both(async (page,view)=>{
      const origin = view==='classic' ? reference || classicBase : base
      await page.goto(origin+'?view='+view)
      await progress(page,view)
      await page.locator('#sound').press('Enter')
      assert.equal(await speed(page).isChecked(),false)
      if (updated(view)) await page.getByRole('dialog',{name:'Audio settings',exact:true}).waitFor()
    })
    await compare('audio')
    await both(async page=>{
      await sample(page,'Hear Ren','intro-0')
      await speed(page).check()
      await dialog(page).locator('summary').click()
      const names = await dialog(page).locator('.cast-list button').allTextContents()
      const expected = reference && view==='classic'
        ? await page.evaluate(()=>Object.values(cast).map(actor=>actor.name))
        : voiceNames
      assert.deepEqual(names.map(name=>name.trim()),expected)
      assert.equal(await dialog(page).locator('summary').innerText(),'Meet the '+expected.length+' voices')
    })
    await compare('cast')
    await both(async (page,view)=>{
      if (view==='dashboard') await sample(page,'Guesthouse host','inn-welcome')
      const aki = await page.evaluate(()=>Object.keys(recordings).find(id=>recordings[id].speaker==='aki'))
      await sample(page,'Aki',aki)
      await page.keyboard.press('Escape')
      await dialog(page).waitFor({state:'hidden'})
      await page.waitForFunction(()=>!lessonPlayer.active)
      assert.ok(await page.locator('#sound').evaluate(el=>document.activeElement===el))
      assert.equal((await saved(page)).slow,true)
      await page.reload()
      await progress(page,view)
      await page.locator('#sound').click()
      assert.ok(await speed(page).isChecked())
      if (updated(view)) {
        await page.route('**/audio/intro-0*.mp3',route=>route.abort())
        await button(page,'Hear Ren').click()
        await dialog(page).getByRole('status').filter({hasText:'Recording unavailable'}).waitFor()
      }
      await button(page,'Close').click()
      await dialog(page).waitFor({state:'hidden'})
      await page.getByRole('button',{name:'Reset Japanese progress'}).press('Enter')
      await button(page,'Cancel').waitFor()
      if (updated(view)) await page.getByRole('dialog',{name:'Clear this device?',exact:true}).waitFor()
    })
    await compare('reset')
    await both(async page=>{
      await button(page,'Cancel').click()
      await dialog(page).waitFor({state:'hidden'})
      const before = await saved(page)
      assert.equal(before.history,7)
      assert.equal(before.cards['0-0'].stage,1)
      assert.ok(before.arrivals['B01-01'].done)
      await page.getByRole('button',{name:'Reset Japanese progress'}).click()
      await button(page,'Clear practice data').click()
      await dialog(page).waitFor({state:'hidden'})
      await page.locator('main .intro').filter({hasText:'0 review attempts'}).waitFor()
      const after = await saved(page)
      assert.equal(after.history,0)
      assert.deepEqual(after.cards,{})
      assert.deepEqual(after.arrivals,{})
    })
    console.log(engine,count-diffs.length+'/'+count,'identical dialog captures',JSON.stringify(diffs))
    assert.deepEqual(errors,[])
    if (!reference) assert.deepEqual(diffs,[],'Inspect the pairs in '+output)
    return count
  } finally {
    await both(page=>page.close())
  }
}
