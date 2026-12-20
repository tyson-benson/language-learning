import assert from 'node:assert/strict'
import {mkdir, writeFile} from 'node:fs/promises'

// Compare the same scene in independent guest sessions, then follow the
// learner's place across a reorder, a reload and the final chapter.
export async function checkReader(browser,engine,base,serveMedia, classicBase = base) {
  const reference = process.env.PROTOTYPE_ORIGIN
  if (reference && !['127.0.0.1','localhost'].includes(new URL(reference).hostname))
    throw Error('Serve the prototype on loopback')
  const output = 'dist/visual/'+engine
  const errors = [], diffs = []
  const pages = await Promise.all(['classic','dashboard'].map(async view=>{
    const page = await browser.newPage({viewport:{width:1280,height:844},reducedMotion:'reduce'})
    page.setDefaultTimeout(9000)
    page.on('pageerror',e=>errors.push(e.message))
    if (serveMedia) await page.route(serveMedia.url,serveMedia.handle)
    const reader = page.locator(view==='classic'?'.reader':'studio-reader .reader')
    return {page,view,reader}
  }))
  const both = action=>Promise.all(pages.map(action))
  const button = (root,name)=>root.getByRole('button',{name,exact:true})
  const click = name=>both(({reader})=>button(reader,name).click())
  const state = page=>page.evaluate(()=>JSON.parse(localStorage.getItem('language-learning.ja-aobane.v1')))
  const selected = reader=>reader.locator('option:checked')
  const read = page=>page.getByRole('button',{name:/^(Read the story|Continue reading)$/}).click()
  async function open(reload=false) {
    await both(async ({page,view,reader})=>{
      const origin = view==='classic' ? reference || classicBase : base
      if (reload) await page.reload()
      else await page.goto(origin+'?view='+view+'#love')
      await page.addStyleTag({content:'* {animation:none!important;transition:none!important;scroll-behavior:auto!important}'})
      await button(page,reload?'Continue reading':'Read the story').click()
      await reader.waitFor()
      assert.equal(await page.locator('studio-reader').count(),view==='classic'?0:1)
    })
  }
  let count=0
  async function compare(screen,widths=[390,1280]) {
    for (const width of widths) {
      const name = 'reader-'+screen+'-'+width
      const [classic,angular] = await both(async ({page,view,reader})=>{
        await reader.locator('#lines .utterance').first().waitFor()
        await page.mouse.move(0,0)
        await page.evaluate(()=>window.scrollTo({top:0,behavior:'instant'}))
        await page.setViewportSize({width,height:844})
        const overflow = await page.evaluate(async()=>{
          document.activeElement.blur()
          window.scrollTo({top:0,behavior:'instant'})
          await document.fonts.ready
          await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)))
          return document.documentElement.scrollWidth-innerWidth
        })
        if (!reference || view==='dashboard') assert.ok(overflow<=0,name+' overflows by '+overflow+'px')
        return page.screenshot({fullPage:true,animations:'disabled'})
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
    const widths = [390,320,768,1280]
    await open()
    await both(async ({reader})=>{
      assert.equal(await reader.locator('option').count(),50)
      assert.match(await selected(reader).innerText(),/^LB01/)
      assert.equal(await reader.locator('#lines .jp').count(),4)
      assert.equal(await reader.locator('#lines p').count(),0)
    })
    await compare('window',widths)
    await both(async ({reader,page,view})=>{
      if (view==='dashboard') {
        await button(reader,'Play scene').click()
        await page.waitForFunction(()=>lessonPlayer.playing)
        await page.locator('#sound').click()
        await page.locator('#modal[open]').waitFor()
        assert.equal(await page.evaluate(()=>lessonPlayer.active),false)
        await page.keyboard.press('Escape')
        await page.locator('#modal[open]').waitFor({state:'hidden'})
        await button(reader,'Play scene').waitFor()
      }
      // Play the cast recording, open a reference, then resume the scene.
      await button(reader,'Play scene').click()
      await page.waitForFunction(()=>lessonPlayer.playing)
      const opener = reader.locator('.ways-open')
      await opener.click()
      await page.locator('dialog.fd-shelf[open] .way-line').first().waitFor()
      assert.equal(await page.evaluate(()=>lessonPlayer.active),false)
      assert.match(await page.locator('#fd-return').innerText(),/Resume The seat by the window/)
      await page.keyboard.press('Escape')
      await page.waitForFunction(()=>lessonPlayer.playing)
      assert.ok(await opener.evaluate(el=>el===document.activeElement))
      await button(reader,'Stop playback').click()
      assert.equal(await page.evaluate(()=>lessonPlayer.active),false)

      const ren = reader.locator('.utterance').first()
      await button(ren,'English').click()
      await ren.getByText(/Is this seat free/).waitFor()
      assert.equal(await reader.locator('#lines p').count(),1)
      await reader.getByLabel('English',{exact:true}).check()
      await reader.getByLabel('Kana',{exact:true}).check()
      await reader.locator('#lines .kana').nth(1).waitFor()
      assert.equal(await reader.locator('#lines .kana').count(),2)
      assert.equal(await reader.locator('#lines p:not(.kana)').count(),4)
    })
    await compare('bilingual')
    await both(async ({reader})=>{
      await reader.getByLabel('English',{exact:true}).uncheck()
      await button(reader,'Be Aki').click()
      await button(reader,'Be Aki').and(reader.locator('[aria-pressed=true]')).waitFor()
      assert.equal(await reader.locator('.ways-open,#playlines,.aki .jp,.aki .kana,.aki [data-review-id]').count(),0)
      const aki = reader.locator('.aki').first()
      assert.match(await aki.innerText(),/here comes the bus/)
      await button(aki,'Reveal Japanese').press('Enter')
      assert.equal(await aki.locator('.jp').innerText(),'はい、どうぞ。あ、バスが来ましたよ。')
      assert.equal(await reader.locator('.aki .jp').count(),1)
    })
    // A restored page should keep the role and the one line already revealed.
    const dashboard = pages[1]
    await dashboard.page.evaluate(()=>{
      window.dispatchEvent(new PageTransitionEvent('pagehide',{persisted:true}))
      window.dispatchEvent(new PageTransitionEvent('pageshow',{persisted:true}))
    })
    await dashboard.reader.locator('.aki .jp').waitFor()
    assert.equal(await button(dashboard.reader,'Be Aki').getAttribute('aria-pressed'),'true')
    assert.equal(await dashboard.reader.locator('.aki .jp').count(),1)
    await compare('role',widths)
    await both(async ({reader,page})=>{
      // Check the overlay without resetting the role or revealing a second cue.
      const topics = button(reader,'Foundations')
      await topics.click()
      await page.locator('dialog[open] #fd-search').waitFor()
      await page.locator('#fd-return').click()
      assert.ok(await topics.evaluate(el=>document.activeElement===el))
      assert.equal(await button(reader,'Be Aki').getAttribute('aria-pressed'),'true')
      assert.equal(await reader.locator('.aki .jp').count(),1)
      const line = reader.locator('.aki').first()
      await button(line,'Add to review').click()
      assert.ok(await button(line,'In review deck').isDisabled())
      await button(line,'Hide Japanese').click()
      await button(reader,'Be Ren').click()
      await button(reader,'Be Ren').and(reader.locator('[aria-pressed=true]')).waitFor()
      assert.equal(await reader.locator('.ren .jp').count(),0)
      assert.ok(await button(line,'In review deck').isDisabled())
      assert.deepEqual(Object.keys((await state(page)).cards),['line-0-1'])
      await button(reader,'Read both').click()
      await button(reader,'Listen to line 2').click()
      await page.waitForFunction(()=>lessonPlayer.playing)
      await reader.locator('select').selectOption({index:10})
      await reader.locator('h1').filter({hasText:'You kept that?'}).waitFor()
      assert.equal(await page.evaluate(()=>lessonPlayer.active),false)
      assert.match(await selected(reader).innerText(),/^LI01/)
      assert.equal(await reader.getByLabel('Kana',{exact:true}).count(),0)
    })
    await click('Mark read & continue')
    await both(async ({page,reader})=>{
      // LI11 was inserted after LI01. Saved array positions are not story order.
      await selected(reader).filter({hasText:'LI11'}).waitFor({state:'attached'})
      const db=await state(page)
      assert.equal(db.progressIds.reader,'LI11')
      assert.equal(db.readChapters.LI01,true)
    })
    await open(true)
    await both(async ({reader,page})=>{
      assert.match(await selected(reader).innerText(),/^LI11/)
      assert.deepEqual(Object.keys((await state(page)).cards),['line-0-1'])
      await button(reader,'Previous').click()
      await button(reader,'Next scene').waitFor()
      assert.match(await selected(reader).innerText(),/^LI01.*✓$/)
      await reader.locator('select').selectOption({index:49})
      await button(reader,'Finish scene').waitFor()
      assert.match(await selected(reader).innerText(),/^LA10/)
    })
    await compare('ending')
    await click('Finish scene')
    await both(async ({page,reader})=>{
      await reader.waitFor({state:'detached'})
      assert.equal((await state(page)).readChapters.LA10,true)
    })
    // A fresh visit after finishing wraps to the first unread scene.
    // Retry must preserve that selection, the saved deck and the Angular frame.
    const {page} = dashboard
    await page.route('**/reader-*.js',route=>route.abort())
    await page.reload()
    await read(page)
    await page.locator('#app [role=alert]').waitFor()
    assert.equal(await page.locator('.reader').count(),0)
    assert.equal(await page.locator('header[studioHeader]').count(),1)
    assert.equal(new URL(page.url()).searchParams.get('view'),'dashboard')
    const pending = await state(page)
    await page.unroute('**/reader-*.js')
    await page.locator('#retry-feature').click()
    const {reader} = dashboard
    await reader.waitFor()
    assert.equal(await page.locator('.reader').count(),1)
    assert.match(await selected(reader).innerText(),/^LB01/)
    assert.equal((await state(page)).lastChapter,pending.lastChapter)
    assert.ok(await button(reader,'In review deck').isDisabled())
    await button(reader,'Be Aki').click()
    await button(reader.locator('.aki').first(),'Reveal Japanese').click()
    await reader.locator('.aki .jp').waitFor()
    const saved = await state(page)
    assert.deepEqual(Object.keys(saved.cards),['line-0-1'])
    assert.deepEqual(saved.readChapters,{LI01:true,LA10:true})

    // Saving the original Ways model should update the reader's matching
    // control and share its review identity in both renderers.
    // The retry stayed on the original URL. Navigating to its existing
    // fragment would keep the same open reader and role.
    assert.equal(new URL(page.url()).hash,'#love')
    await page.reload()
    await button(page,'Continue reading').click()
    await dashboard.reader.waitFor()
    await both(async ({page,reader,view})=>{
      if (view==='classic') await read(page)
      await reader.locator('.ways-open').click()
      await page.locator('dialog[open] [data-fd="way-save"][data-i="0"]').click()
      await page.keyboard.press('Escape')
      await reader.locator('[data-review-id="line-0-0"]:disabled').waitFor()
      assert.deepEqual(Object.keys((await state(page)).cards).sort(),['line-0-0','line-0-1'])
    })

    console.log(engine,count-diffs.length+'/'+count,'identical reader captures',JSON.stringify(diffs))
    assert.deepEqual(errors,[])
    if (!reference) assert.deepEqual(diffs,[],'Inspect the pairs in '+output)
    return count
  } finally {
    await both(({page})=>page.close())
  }
}
