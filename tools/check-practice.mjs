import assert from 'node:assert/strict'
import {mkdir, writeFile} from 'node:fs/promises'

// Drive the same attempts in isolated browser contexts. Each exercise family
// must still be rendered by Angular after retries, navigation and completion.
export async function checkPractice(browser,engine,base,serveMedia, classicBase = base) {
  const reference = process.env.PROTOTYPE_ORIGIN
  if (reference && !['127.0.0.1','localhost'].includes(new URL(reference).hostname))
    throw Error('Serve the prototype on loopback')
  const output = 'dist/visual/'+engine
  const errors = [], diffs = []
  const pages = await Promise.all(['classic','dashboard'].map(async view=>{
    const page = await browser.newPage({viewport:{width:1280,height:844},reducedMotion:'reduce'})
    page.setDefaultTimeout(9000)
    page.on('pageerror',e=>errors.push(e.message))
    // Deny capture locally. No permissions prompt or real microphone is needed.
    await page.addInitScript(()=>Object.defineProperty(window,'MediaRecorder',{value:undefined}))
    if (serveMedia) await page.route(serveMedia.url,serveMedia.handle)
    return {page,view}
  }))
  const both = action=>Promise.all(pages.map(({page,view})=>action(page,view)))
  const click = selector=>both(page=>page.locator(selector).click())
  const button = name=>both(page=>page.getByRole('button',{name,exact:true}).click())
  const state = page=>page.evaluate(()=>JSON.parse(localStorage.getItem('language-learning.ja-aobane.v1')))
  const arrivals = (page,id)=>state(page).then(db=>db.arrivals[id])
  let count = 0, family
  async function rendered(page,view) {
    const selector = family==='pilot' ? '.lessonbar' : family==='arrival' ? '.arrival' : '.badge-desk'
    const host = 'studio-practice studio-'+family
    await page.locator((view==='classic'?'':host+' ')+selector).waitFor()
    assert.equal(await page.locator('studio-practice').count(),view==='classic'?0:1)
  }
  async function guide(page,view) {
    const angular = view==='dashboard'
    assert.equal(await page.locator('[studioGuide] #wg-options').count(),angular?1:0)
    assert.equal(await page.locator('[studioWords] .wg-token').count()>0,angular)
  }
  async function denyRecording() {
    await click('#record')
    await both(async (page,view)=>{
      await page.locator('#clip').getByText(/Microphone unavailable/).waitFor()
      assert.ok(await page.locator('#record').isEnabled())
      assert.equal(await page.locator('#record[studioRecord]').count(),view==='classic'?0:1)
    })
  }
  async function open(id,kind) {
    family = kind
    await both(async (page,view)=>{
      const origin = view==='classic' ? reference || classicBase : base
      await page.goto(origin+'?view='+view+'&lesson='+id)
      await rendered(page,view)
      await page.addStyleTag({content:'* {animation:none!important;transition:none!important;scroll-behavior:auto!important}'})
    })
  }
  async function compare(step,widths=[390,1280]) {
    await both(rendered)
    for (const width of widths) {
      const name = 'practice-'+family+'-'+step+'-'+width
      const [classic,angular] = await both(async (page,view)=>{
        await page.mouse.move(0,0)
        await page.keyboard.press('Escape')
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
    // The fandom pilot exercises furigana, reading retries and alternate replies.
    await open('FB02','pilot')
    await button('Rōmaji')
    await compare('expression',widths)
    await both(guide)
    await both(async (page,view)=>{
      assert.match(await page.locator('.sample').innerText(),/Nan-wa made/)
      assert.deepEqual(await page.locator('.sample .wg-token ruby rt').allTextContents(),['なんわ','み'])
      await page.locator('.sample').getByRole('button',{name:'Listen',exact:true}).click()
      await page.waitForFunction(()=>{
        const pair = document.querySelector('.sample .wg-pair')
        const ja = pair.querySelector('.wg-spoken[lang="ja"]')
        return ja && pair.querySelector('.wg-spoken[lang="en"][data-slot="'+ja.dataset.slot+'"]')
      })
      await page.waitForFunction(()=>!lessonPlayer.active && !document.querySelector('.sample .wg-spoken'))
      await page.locator('.sample .wg-token[lang="ja"]').first().hover()
      await page.locator('#wg-card').waitFor()
      assert.equal(await page.locator('#wg-card studio-word-card').count(),view==='classic'?0:1)
      assert.match(await page.locator('#wg-description').innerText(),/how many episodes/)
      assert.equal(await page.locator('.sample .wg-match[lang="en"]').innerText(),'Which episode')
      await page.keyboard.press('Escape')
      const ways = page.locator('.lesson .ways-open')
      await ways.click()
      await page.locator('dialog.fd-shelf[open]').waitFor()
      await page.keyboard.press('Escape')
      await page.locator('dialog.fd-shelf').waitFor({state:'hidden'})
      assert.ok(await ways.evaluate(el=>el===document.activeElement))
      assert.match(await page.locator('.sample').innerText(),/Nan-wa made/)
    })
    await button('Try reading')
    await click('#answers button:nth-child(2)')
    await both(async page=>assert.ok(await page.locator('#answers .wrong').isDisabled()))
    await compare('retry')
    await click('#answers button:first-child')
    await button('Try listening')
    await both(async page=>assert.ok(await page.locator('#transcript').isHidden()))
    await button('Show transcript')
    await both(page=>page.locator('#transcript').waitFor())
    await click('#answers button:nth-child(3)')
    await compare('transcript')
    await button('Practise speaking')
    await denyRecording()
    await compare('mic-denied',[320,390])
    await button('See one possible answer')
    await button('Hear the reply')
    await pages[1].page.locator('#reply h3:focus').waitFor()
    await button('Try a different reply')
    await button('Compare and self-assess')
    await both(async page=>{
      await page.waitForFunction(()=>!lessonPlayer.active)
      assert.match(await page.locator('#reply').innerText(),/Describe the premise/)
      assert.equal(await page.locator('.checklist li').count(),3)
    })
    await compare('speaking')
    await button('With help')
    await both(rendered)
    await both(async page=>{
      await page.getByText('Pilot complete',{exact:true}).waitFor()
      const db = await state(page), session = db.sessions[db.current]
      assert.equal(session.done,true)
      assert.equal(session.read,'Retried')
      assert.equal(session.listen,'Transcript used')
      assert.equal(session.spoke,'supported')
      assert.equal(session.model,true)
      assert.equal(Object.keys(db.cards).length,3)
    })

    // Actual playback unlocks the station question without using the transcript.
    await open('B01-07','arrival')
    await compare('discover')
    await both(guide)
    await click('[data-tile="1"]')
    await both(page=>page.locator('#ar-beat-count').filter({hasText:'Next, tap お名前.'}).waitFor())
    await click('[data-tile="0"]')
    await both(page=>page.locator('[data-tile="0"][aria-pressed="true"]').waitFor())
    await compare('beats')
    await click('[data-tile="1"]')
    await both(page=>page.locator('#ar-beat-count').filter({hasText:'without the tiles'}).waitFor())
    await click('[data-tile="0"]')
    await both(page=>page.locator('[data-tile="1"][aria-pressed="false"]').waitFor())
    await click('[data-ar="next"]')
    await click('[data-option="0"]')
    await both(page=>page.locator('#ar-feedback button:focus').waitFor())
    await click('[data-ar="next"]')
    await both(async page=>{
      const answer = page.locator('[data-option="2"]')
      assert.ok(await answer.isDisabled())
      await page.locator('[data-ar="hear"]').click()
      await page.locator('[data-option="2"]:enabled').waitFor()
      assert.equal((await arrivals(page,'B01-07')).attempt.listen[0].heard,true)
      await answer.click()
    })
    await click('[data-ar="next"]')
    await click('[data-badge="0"]')
    await both(page=>page.locator('#ar-match').filter({hasText:'try again'}).waitFor())
    await click('[data-badge="2"]')
    await click('[data-ar="swap"]')
    await both(page=>page.locator('#ar-swap button:focus').waitFor())
    await click('[data-ar="model"]')
    await pages[1].page.locator('#ar-model:focus').waitFor()
    await compare('swap')
    await denyRecording()
    await click('[data-ar="supported"]')
    await both(rendered)
    await both(async page=>{
      assert.match(await page.locator('.ar-summary').innerText(),/With help/)
      const attempt = await arrivals(page,'B01-07')
      assert.equal(attempt.done,true)
      assert.equal(attempt.listen,'First try')
    })

    // Visit the session menu and launch the next package through its audio lesson.
    await button('All sessions')
    await both(async page=>assert.match(await page.locator('.ar-route .ar-finished').innerText(),/Swap roles/))
    // The approved menu predates the Five vowels recording.
    if (!reference) await pages[0].page.locator('.ar-stopname').filter({hasText:'Five vowels'}).locator('span').evaluate(el=>{
      el.textContent=el.textContent.replace('About 5 min','About 8 min')
    })
    await compare('menu')
    await both(page=>page.route('**/packages/B01-E01-S009.js*',route=>route.abort(),{times:1}))
    await click('.ar-route button:has-text("The badge mix-up")')
    await click('#retry-session')
    await click('[data-control="practice"]')
    family = 'badge'
    await both(rendered)

    // Complete the packaged badge sequence, resuming halfway through a dialogue.
    const badge = action=>click('[data-bd="'+action+'"]')
    await click('[data-choice="0"]')
    await both(page=>page.locator('[data-choice="1"]:focus').waitFor())
    await compare('badges',widths)
    for (const [i,choice] of [1,2,0,2,0,1,2].entries()) {
      if (i===3) {
        await both(async page=>assert.ok(await page.locator('[data-choice="0"]').isDisabled()))
        await badge('play')
        await both(page=>page.locator('#bd-audio').filter({hasText:'Exchange complete.'}).waitFor({timeout:15000}))
        await click('[data-choice="0"]')
        await badge('text')
        await both(async page=>assert.ok(await page.locator('[data-choice="0"].wrong').isDisabled()))
      } else if (i>3) await badge('text')
      await click('[data-choice="'+choice+'"]')
      await badge('next')
    }
    for (let turn=0;turn<4;turn++) {
      if (turn===0) await denyRecording()
      if (turn===1) {
        await badge('play')
        await both(page=>page.locator('[data-bd="reply"]:enabled').waitFor())
      } else await badge('text')
      await badge('reply')
      if (turn===1) {
        await both(page=>page.locator('#bd-audio').filter({hasText:'Your turn.'}).waitFor())
        await both(async page=>assert.ok(await page.locator('[data-bd="check"]').isEnabled()))
      }
      if (turn===0) {
        await open('B01-09','badge')
        await both(async page=>{
          assert.equal((await arrivals(page,'B01-09')).attempt.rounds[7].turn,1)
          assert.match(await page.locator('.lesson .label').first().innerText(),/Turn 2\/2/i)
        })
        await badge('hint')
        await both(page=>page.locator('[data-bd="example"]:focus').waitFor())
      }
      await badge('text')
      await badge('check')
      if (turn===0) {
        await both(async page=>assert.equal(await page.locator('[data-bd="independent"]').count(),0))
        await compare('models')
        await both(guide)
      }
      await badge('supported')
    }
    for (let i=0;i<4;i++) {
      await badge('check')
      await badge(i===2?'later':'independent')
    }
    await both(rendered)
    await both(async page=>{
      const db = await state(page), session = db.arrivals['B01-09']
      assert.equal(session.done,true)
      assert.equal(session.read,'Retried')
      assert.equal(session.listen,'Transcript used')
      assert.equal(session.spoke,'supported')
      assert.equal(session.recall,'later')
      assert.equal(session.visits,1)
      assert.equal(Object.keys(db.cards).length,6)
      assert.match(await page.locator('.ar-summary').innerText(),/Saved for later/)
    })
    // Restoring the summary must not award another completion or add cards.
    const page = pages[1].page
    const restore = () => page.evaluate(()=>{
      window.dispatchEvent(new PageTransitionEvent('pagehide',{persisted:true}))
      window.dispatchEvent(new PageTransitionEvent('pageshow',{persisted:true}))
    })
    await restore()
    await page.locator('studio-badge .ar-summary').waitFor()
    assert.equal((await arrivals(page,'B01-09')).visits,1)
    assert.equal(Object.keys((await state(page)).cards).length,6)

    await open('B01-05','arrival')
    await click('[data-ar="print"][data-index="0"]')
    await both(page=>page.locator('[data-index="0"]').filter({hasText:'れん · レン'}).waitFor())
    await compare('printed-names')

    // The order is shuffled independently in each view.
    await open('B01-02','arrival')
    await click('[data-ar="next"]')
    await click('[data-option="2"]')
    await click('[data-ar="next"]')
    await both(async page=>{
      const order = (await arrivals(page,'B01-02')).attempt.order
      for (const line of order) {
        await page.locator('[data-ar="text"]').click()
        await page.locator('#ar-transcript').waitFor()
        await page.locator('[data-option="'+line+'"]').click()
        await page.locator('[data-ar="next"]').click()
      }
      await page.locator('[data-ar="shuffle"]').click()
      const vowels = await page.locator('#ar-mix').innerText()
      assert.deepEqual(vowels.trim().split(/\s+/).sort(),['あ','い','う','え','お'])
    })

    // The retired classic URL must resume the same learner in Angular.
    // Check small-screen focus and Japanese stops before and after the reload.
    await page.setViewportSize({width:390,height:844})
    await page.goto(base+'?view=dashboard&lesson=FB01&reference=desu')
    await page.locator('dialog.fd-shelf[open]').waitFor()
    assert.match(await page.locator('#fd-return').innerText(),/Two new names/)
    await page.keyboard.press('Escape')
    const pilot = page.locator('studio-pilot')
    await pilot.locator('.lessonbar').waitFor()
    assert.ok(await pilot.locator('.wg-tied').last().evaluate(group=>{
      const mark = document.createRange()
      mark.selectNodeContents(group.lastChild)
      const box = mark.getBoundingClientRect()
      const word = group.querySelector('button').getBoundingClientRect()
      return box.left>=word.right-1 && box.top<word.bottom && box.bottom>word.top
    }), 'Japanese stop must stay beside the final word')
    await page.setViewportSize({width:320,height:540})
    await pilot.getByRole('button',{name:'Try reading'}).press('Enter')
    await pilot.locator('#answers button').last().press('Enter')
    await pilot.locator('#answers button:enabled:focus').waitFor()
    await pilot.locator('#answers button').nth(1).press('Enter')
    await pilot.locator('#feedback button:focus').waitFor()
    await pilot.locator('#feedback button').press('Enter')
    await pilot.locator('.audio button').first().waitFor()
    await page.goto(base+'?view=classic&lesson=FB01')
    await page.locator('studio-practice studio-pilot .lessonbar').waitFor()
    await page.getByRole('button',{name:'Show transcript'}).click()
    await page.locator('#answers button').last().click()
    await page.getByRole('button',{name:'Practise speaking'}).click()
    await page.goto(base+'?view=dashboard&lesson=FB01')
    await pilot.locator('#record').waitFor()
    const saved = await state(page)
    assert.equal(saved.sessions[saved.current].read,'Retried')
    assert.equal(saved.sessions[saved.current].listen,'Transcript used')
    assert.equal(saved.sessions[saved.current].step,3)
    assert.equal(Object.keys(saved.cards).length,6)

    console.log(engine,count-diffs.length+'/'+count,'identical practice captures',JSON.stringify(diffs))
    assert.deepEqual(errors,[])
    if (!reference) assert.deepEqual(diffs,[],'Inspect the pairs in '+output)
    return count
  } finally {
    await both(page=>page.close())
  }
}
