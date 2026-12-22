import assert from 'node:assert/strict'
import {mkdir, writeFile} from 'node:fs/promises'
import {settledCapture} from './visual-comparison.mjs'

// Learn deliberately has a different design from classic. Compare the
// approved Angular dashboard with the candidate's normal hosted entry.
export async function checkLearn(browser,engine,base,reference,staged) {
  assert.notEqual(new URL(reference).origin,new URL(base).origin,'Learn needs an independent reference site')
  const errors = []
  const pages = await Promise.all([reference,base].map(()=>browser.newPage({reducedMotion:'reduce'})))
  try {
    await Promise.all(pages.map(async (page,i)=>{
      page.setDefaultTimeout(9000)
      page.on('pageerror',err=>errors.push(err.message))
      if (i && staged) await page.route(staged.url,staged.handle)
      await page.goto(i ? base : reference+'?view=dashboard')
      await page.locator('studio-learn #session-title').waitFor()
      await page.getByRole('button',{name:'Download progress'}).waitFor()
      // Compare the common UI after validating the new study controls separately.
      const switcher = page.getByRole('button',{name:'Use classic view',exact:true})
      assert.equal(await switcher.count(),i ? 0 : 1)
      if (!i) {
        await switcher.evaluate(button=>button.remove())
        // The independent design predates this recording. Use its own card,
        // plus the approved artwork and timings, to check the entire new row.
        await page.route('**/lessons/five-vowels/ticket.webp',route=>route.fulfill({
          path:'web/courses/ja/aobane/lessons/five-vowels/ticket.webp',contentType:'image/webp'
        }))
        await page.locator('.episodes article').filter({hasText:'Meet Ren'}).evaluate(first=>{
          const card = first.cloneNode(true)
          card.querySelector('b').textContent='Five vowels'
          card.querySelector('.duration').textContent='Play audio · 3:16'
          card.querySelector('img').src='courses/ja/aobane/lessons/five-vowels/ticket.webp'
          card.querySelector('.practise').setAttribute('aria-label','Start practice · Five vowels')
          first.after(card)
        })
        await page.locator('.session').filter({hasText:'Five vowels'}).locator('small').evaluate(el=>{
          if (el.textContent!=='Beginner · 5 min') throw Error('Unexpected reference session')
          el.textContent='Beginner · 8 min'
        })
      } else {
        const vowels = page.locator('.recording[data-session="B01-E01-S002"]')
        assert.equal(await vowels.locator('b').innerText(),'Five vowels')
        assert.equal(await vowels.locator('.duration').innerText(),'Play audio · 3:16')
        await page.getByRole('button',{name:'Start practice · Five vowels',exact:true}).waitFor()
      }
      await page.addStyleTag({content:'* {animation:none!important;transition:none!important;scroll-behavior:auto!important}'})
      await page.evaluate(()=>Promise.all([...document.images].map(img=>img.decode())))
    }))
    const widths = [320,390,768,1280]
    const diffs = []
    for (const width of widths) {
      const [approved,current] = await Promise.all(pages.map(async page=>{
        await page.setViewportSize({width,height:844})
        await page.mouse.move(0,0)
        const overflow = await page.evaluate(async()=>{
          await document.fonts.ready
          window.scrollTo(0,0)
          await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)))
          return document.documentElement.scrollWidth-innerWidth
        })
        assert.ok(overflow<=0,'Learn overflows by '+overflow+'px at '+width)
        let added
        if (page===pages[1]) {
          const tools = page.getByRole('group',{name:'Study tools'})
          assert.deepEqual(await tools.locator('button').allTextContents(),['Today’s plan','My words','Conversations','Study insights','Downloads'])
          assert.ok(await tools.locator('button').evaluateAll(items=>items.every(el=>
            el.offsetHeight>=44 && el.scrollWidth<=el.clientWidth+1 && el.getBoundingClientRect().right<=innerWidth)))
          // The original dashboard predates this row. Isolate just that addition
          // for the existing full-page comparison, including everything below it.
          added = await page.addStyleTag({content:'studio-learn .study-shortcuts{display:none!important}'})
        }
        try {
          return await settledCapture(page,'Learn '+width,()=>page.screenshot({fullPage:true,animations:'disabled'}))
        } finally { if (added) await added.evaluate(el=>el.remove()) }
      }))
      const match = approved.equals(current)
      if (!match) diffs.push(width)
      if (!match || process.env.KEEP_VISUAL) {
        const output = 'dist/visual/'+engine
        await mkdir(output,{recursive:true})
        await writeFile(output+'/learn-'+width+'-reference.png',approved)
        await writeFile(output+'/learn-'+width+'-angular.png',current)
      }
    }
    assert.deepEqual(errors,[])
    assert.deepEqual(diffs,[],'Learn changed at widths '+diffs.join(', '))
    console.log(engine,'4/4 identical Learn captures')
  } finally {
    await Promise.all(pages.map(page=>page.close()))
  }
}
