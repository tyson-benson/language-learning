import assert from 'node:assert/strict'
import {mkdir, writeFile} from 'node:fs/promises'
import {difference} from './visual-comparison.mjs'

// Exercise the same shelf over the same lesson with two independent learners.
// Record only the dialog so changes behind its translucent backdrop cannot
// mask regressions in its scrollable body, fixed heading or return control.
export async function checkShelf(browser,engine,base,serveMedia, classicBase = base) {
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
    return {page,view}
  }))
  const both = action=>Promise.all(pages.map(({page,view})=>action(page,view)))
  const dialog = page=>page.locator('dialog.fd-shelf[open]')
  const click = selector=>both(page=>dialog(page).locator(selector).click())
  const act = name=>click('[data-fd="'+name+'"]')
  const button = name=>both(page=>dialog(page).getByRole('button',{name,exact:true}).click())
  const search = value=>both(page=>dialog(page).getByRole('searchbox').fill(value))
  const saved = page=>page.evaluate(()=>JSON.parse(localStorage.getItem('language-learning.ja-aobane.v1')))
  const updated = view=>!reference || view==='dashboard'
  const smallScreen = ()=>both(page=>page.setViewportSize({width:320,height:540}))
  // Check what is visible before any subsequent Playwright click can scroll
  // the target into view and hide a regression on a shorter phone.
  async function inView(page,first,last) {
    const boxes = await page.locator('#fd-body').evaluate((body,selectors)=>
      [body,...selectors.map(selector=>body.querySelector(selector))].map(node=>{
        const {top,bottom} = node.getBoundingClientRect()
        return {top,bottom}
      }),[first,last])
    const [body,a,b] = boxes
    assert.ok(a.top>=body.top-1 && a.bottom<=b.top+1 && b.bottom<=body.bottom+1,
      first+' and '+last+' must fit without overlapping: '+JSON.stringify(boxes))
  }
  let count = 0
  async function compare(step,screen,widths=[390,1280],atBottom=false) {
    await both(async (page,view)=>{
      await dialog(page).waitFor()
      assert.equal(await page.locator('dialog.fd-shelf').count(),1)
      assert.equal(await page.locator('dialog[studioShelfDialog]').count(),view==='classic'?0:1)
      assert.equal(await dialog(page).locator('studio-shelf').count(),view==='classic'?0:1)
      assert.equal(await dialog(page).locator('studio-shelf studio-'+screen).count(),view==='classic'?0:1)
      await page.mouse.move(0,0)
    })
    for (const width of widths) {
      const name = 'shelf-'+step+'-'+width
      const [classic,angular] = await both(async (page,view)=>{
        await page.setViewportSize({width,height:844})
        const defects = await dialog(page).evaluate(async (shelf,bottom)=>{
          document.activeElement.blur()
          const body = shelf.querySelector('#fd-body')
          await document.fonts.ready
          body.scrollTop = bottom ? body.scrollHeight : 0
          await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)))
          const issues = []
          const box = el=>el.getBoundingClientRect()
          if (body.scrollWidth>body.clientWidth || shelf.scrollWidth>shelf.clientWidth) issues.push('overflow')
          if (box(shelf).right>innerWidth || box(shelf).left<0 || box(shelf).bottom>innerHeight) issues.push('outside viewport')
          if (box(body).top<box(shelf.querySelector('.fd-top')).bottom ||
              box(body).bottom>box(shelf.querySelector('.fd-foot')).top) issues.push('obscured content')
          const speaker = shelf.querySelector('[data-fd="way-all"] svg')
          if (speaker && getComputedStyle(speaker).transform!=='none') issues.push('rotated Compare aloud speaker')
          for (const control of shelf.querySelectorAll('.fd-save,.fd-hear')) {
            const b = box(control), icon = box(control.querySelector('svg'))
            if (Math.abs(b.x+b.width/2-icon.x-icon.width/2)>1 || Math.abs(b.y+b.height/2-icon.y-icon.height/2)>1)
              issues.push('misaligned '+control.getAttribute('aria-label'))
          }
          return issues
        },atBottom)
        if (updated(view)) assert.deepEqual(defects,[],name+' '+view+' layout')
        // The pinned shelf predates the notebook. Check the new actions in
        // checkReferenceSave and compare every legacy word and review control.
        return dialog(page).screenshot({animations:'disabled',
          style:'#fd-body [data-word-save]{display:none!important}'})
      })
      const match = classic.equals(angular)
      if (!match) {
        diffs.push(name)
        if (diffs.length <= 3) console.log(name,JSON.stringify(await difference(pages[0].page,classic,angular,'dialog.fd-shelf')))
      }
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
    await both(async (page,view)=>{
      const origin = view==='classic' ? reference || classicBase : base
      await page.goto(origin+'?view='+view+'&lesson=FB02')
      await page.locator('.lessonbar').waitFor()
      await page.addStyleTag({content:'* {animation:none!important;transition:none!important;scroll-behavior:auto!important}'})
      await page.getByRole('button',{name:'Kana charts'}).press('Enter')
      await dialog(page).locator('.fd-kana.basic').waitFor()
      assert.match(await page.locator('#fd-return').innerText(),/No spoilers, please/)
    })
    await compare('hiragana','kana',widths)
    await smallScreen()
    await act('pair')
    await button('あ · a')
    await both(async (page,view)=>{
      assert.equal(await page.locator('.fd-kana [aria-pressed="true"] i').innerText(),'ア')
      if (updated(view)) await inView(page,'.fd-kana [aria-pressed="true"]','.fd-pick')
      await page.locator('.fd-save').click()
      await page.locator('.fd-save:disabled').waitFor()
      if (updated(view)) assert.equal(await page.locator('.fd-pick > span').innerText(),'In review')
      assert.ok((await saved(page)).cards['fd:hiragana:あ'])
    })
    await button('Katakana')
    await button('Combined')
    await act('roman')
    await compare('paired','kana')
    await button('Loanwords')
    await both(async page=>{
      assert.equal(await page.locator('.fd-kana i,.fd-kana small').count(),0)
      assert.ok((await saved(page)).pairKana)
      await page.locator('#fd-return').click()
      assert.ok(await page.locator('.fd-access button').first().evaluate(el=>document.activeElement===el))
      await page.getByRole('button',{name:'Kana charts'}).click()
      await page.locator('[data-fd="katakana"][aria-pressed="true"]').waitFor()
    })
    await act('roman')
    await button('All topics')
    await click('[data-fd="group"][data-i="0"]')
    await compare('topics','library')
    await search('not-a-topic')
    await both(page=>page.locator('#fd-list').getByText(/No matches/).waitFor())
    await smallScreen()
    await search('ティ')
    await click('[data-fd="open"][data-id="katakana"]')
    await both(async (page,view)=>{
      assert.equal(await page.locator('#fd-tile b').innerText(),'ティ')
      assert.equal(await page.locator('.fd-kana.loan [aria-pressed="true"]').count(),1)
      if (updated(view)) await inView(page,'.fd-kana [aria-pressed="true"]','.fd-pick')
    })
    await compare('loan','kana',[320,1280],true)
    await button('All topics')
    // Updating the results in-place must not steal focus from the input.
    await search('back')
    await both(async page=>{
      await page.keyboard.type('channels')
      assert.equal(await page.locator('#fd-search:focus').inputValue(),'backchannels')
    })
    await compare('search','library')
    await click('[data-fd="open"][data-id="aizuchi"]')
    await button('Lesson')
    await click('.fd-pause summary')
    await compare('lesson','topic')
    await compare('lesson-context','topic',[320,1280],true)
    await button('All topics')
    await search('黄色')
    await click('[data-fd="open"][data-id="colours"]')
    await both(async page=>{
      assert.equal(await page.locator('.fd-match strong').innerText(),'黄色')
      assert.equal(await page.locator('.fd-swatch').count(),13)
    })
    await compare('cheat','topic',widths)

    // With zero as each shuffle index, the second prompt is 何ですか。
    // This checks the placement of the plus icon in the original bug report.
    await button('All topics')
    await search('何ですか')
    await click('[data-fd="open"][data-id="questions"]')
    await button('Practise')
    await both(page=>page.evaluate(()=>{Math.random=()=>0}))
    await smallScreen()
    await click('[data-fd="start"][data-i="0"]')
    for (let i=0;i<5;i++) {
      await both(async (page,view)=>{
        await dialog(page).getByRole('button',{name:'Reveal answer'}).press('Enter')
        if (i<2 && updated(view)) {
          await inView(page,'.fd-task .fd-example','.fd-rates')
          assert.ok(await page.locator('[data-fd="miss"]').evaluate(el=>el===document.activeElement))
          await page.keyboard.press('Tab')
          assert.ok(await page.locator('[data-fd="hit"]').evaluate(el=>el===document.activeElement))
        }
      })
      if (i===1) {
        await both(async page=>assert.equal(await page.locator('.fd-example strong').innerText(),'何ですか。'))
        await compare('recall','topic',widths)
        await button('Add to review · 何ですか。')
        await both(async (page,view)=>{
          if (updated(view)) assert.equal(await page.locator('.fd-example .fd-opts > span').innerText(),'In review')
        })
      }
      await act(i===1?'miss':'hit')
    }
    await both(page=>page.getByText('4 of 5 recalled',{exact:true}).waitFor())
    await compare('result','topic')
    await button('Choose a skill')
    await both(async page=>{
      assert.match(await page.locator('[data-fd="start"]').first().innerText(),/4\/5 recalled/)
      await page.keyboard.press('Escape')
      await page.locator('dialog.fd-shelf').waitFor({state:'hidden'})
      await page.locator('.lesson .ways-open').press('Enter')
      await page.locator('.way-line').first().waitFor()
    })

    await compare('ways','ways')
    await compare('ways-note','ways',[320,1280],true)
    await click('[data-fd="way-save"][data-i="1"]')
    await button('Recognise')
    await click('.way-transcript summary')
    await button('New fan')
    await compare('recognise','ways')
    await button('Say it')
    await button('Show one way to say it')
    await button('Not yet')
    await compare('say','ways')
    await button('Compare')
    await both(page=>dialog(page).locator('.fd-links button:not(.fd-label)').first().click())
    await button('Return to Ways to say it')
    await both(async page=>{
      await page.locator('.way-line').first().waitFor()
      await page.keyboard.press('Escape')
      await page.locator('dialog.fd-shelf').waitFor({state:'hidden'})
      assert.ok(await page.locator('.lesson .ways-open').evaluate(el=>document.activeElement===el))
      await page.getByRole('button',{name:'Try reading'}).click()
      await page.locator('#answers button').nth(1).click()
      await page.locator('.fd-access [aria-label="Foundations"]').click()
      await dialog(page).locator('#fd-search').waitFor()
      await page.locator('#fd-return').click()
      assert.ok(await page.locator('#answers .wrong').isDisabled())
      await page.reload()
      await page.locator('#answers').waitFor()
      const db = await saved(page)
      assert.equal(Object.keys(db.cards).length,3)
      assert.ok(db.cards['fd:questions:何ですか。'])
      assert.ok(db.cards['way:FB02-2:1'])
      assert.equal(db.foundationPractice.questions[0]['何ですか。'],false)
      assert.equal(Object.values(db.foundationPractice.questions[0]).filter(Boolean).length,4)
      assert.equal(db.speechPractice['FB02-2'].notice[0],true)
      assert.equal(db.speechPractice['FB02-2'].say[1],false)
    })

    // Retry inside the same Angular dialog. The lesson, its answer and the
    // original opener survive a failure, a successful retry and a late script.
    const page = pages[1].page
    const kana = page.getByRole('button',{name:'Kana charts'})
    const bundle = '**/shelf-*.js'
    const gate = Promise.withResolvers()
    let attempts = 0
    await page.route(bundle,async route=>{
      if (++attempts===1) return route.abort()
      if (attempts===3) await gate.promise
      return route.continue()
    })
    try {
      await page.locator('#answers button').nth(1).click()
      await kana.click()
      await dialog(page).getByRole('alert').filter({hasText:'reference could not load'}).waitFor()
      assert.equal(await page.locator('studio-shelf,.fd-kana').count(),0)
      assert.equal(await page.locator('dialog[studioShelfDialog][open]').count(),1)
      const retry = dialog(page).getByRole('button',{name:'Try again'})
      assert.ok(await retry.evaluate(el=>el===document.activeElement))
      await retry.press('Enter')
      await dialog(page).locator('studio-shelf .fd-kana.basic').waitFor()
      await dialog(page).getByRole('button',{name:'Voiced'}).click()
      await dialog(page).locator('.fd-kana.voiced').waitFor()
      await page.locator('#fd-return').click()
      await page.locator('studio-pilot #answers').waitFor()
      assert.ok(await page.locator('#answers .wrong').isDisabled())
      assert.ok(await kana.evaluate(el=>el===document.activeElement))
      assert.equal(await page.locator('dialog.fd-shelf').count(),0)
      await page.reload()
      await page.locator('studio-pilot #answers').waitFor()
      await Promise.all([page.waitForRequest(bundle),kana.click()])
      await dialog(page).locator('studio-shelf').waitFor({state:'attached'})
      await page.keyboard.press('Escape')
      await dialog(page).waitFor({state:'hidden'})
    } finally {
      gate.resolve()
    }
    await page.waitForFunction(()=>typeof LearningShelf!=='undefined')
    assert.equal(await page.locator('studio-shelf').count(),0)
    assert.ok(await kana.evaluate(el=>el===document.activeElement))
    await kana.click()
    await dialog(page).locator('studio-shelf .fd-kana.basic').waitFor()
    await page.keyboard.press('Escape')
    await page.locator('studio-pilot #answers').waitFor()
    assert.equal(attempts,3,'reuse the completed download')
    assert.equal(await page.locator('dialog.fd-shelf,html.fd-open').count(),0)

    console.log(engine,count-diffs.length+'/'+count,'identical shelf captures',JSON.stringify(diffs))
    assert.deepEqual(errors,[])
    if (!reference) assert.deepEqual(diffs,[],'Inspect the pairs in '+output)
    return count
  } finally {
    await both(page=>page.close())
  }
}
