import {mkdir, writeFile} from 'node:fs/promises'
import assert from 'node:assert/strict'

// CI does not retain the PNGs. Identify the affected region and its nearest
// visible control in the log without allowing any pixel tolerance.
async function difference(page, classic, angular) {
  return page.evaluate(async urls=>{
    const [a,b] = await Promise.all(urls.map(async url=>{
      const image = new Image()
      image.src = url
      await image.decode()
      const canvas = document.createElement('canvas')
      const context = canvas.getContext('2d')
      canvas.width = image.width
      canvas.height = image.height
      context.drawImage(image,0,0)
      return context.getImageData(0,0,image.width,image.height)
    }))
    if (a.width!==b.width || a.height!==b.height) return {sizes:[[a.width,a.height],[b.width,b.height]]}
    const left = new Uint32Array(a.data.buffer), right = new Uint32Array(b.data.buffer)
    let x1=a.width, y1=a.height, x2=0, y2=0, pixels=0
    for (let i=0; i<left.length; i++) {
      if (left[i]===right[i]) continue
      const x=i%a.width, y=Math.floor(i/a.width)
      x1=Math.min(x,x1); y1=Math.min(y,y1); x2=Math.max(x,x2); y2=Math.max(y,y2)
      pixels++
    }
    const elements = Array.from(document.querySelectorAll('.pod *')).filter(element=>{
      const box=element.getBoundingClientRect()
      return box.width && box.height && box.left<=x1 && box.right>=x1 && box.top<=y1 && box.bottom>=y1
    }).slice(-4).map(el=>el.id || el.getAttribute('class') || el.tagName)
    return {pixels,box:[x1,y1,x2,y2],elements}
  }, [classic,angular].map(png=>'data:image/png;base64,'+png.toString('base64')))
}

// After a seek or viewport change, wait for the current slide and two
// identical frames in each independent page. Never choose a frame based
// on the other renderer's image.
async function settledPlayer(page,name,prototype) {
  const current = page.locator('.pod-art img[alt]:not([alt=""])')
  await current.evaluate(image=>image.decode())
  assert.ok(await current.isVisible(),name+' must show the current slide')
  if (!prototype) assert.equal(await page.locator('.pod-art img:visible').count(),1,name+' must show one slide with reduced motion')
  let previous
  for (let attempt=0;attempt<5;attempt++) {
    await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(resolve)))
    const png = await page.screenshot({fullPage:true,animations:'disabled'})
    if (previous?.equals(png)) return png
    previous = png
  }
  throw Error('Player did not settle for '+name)
}

// Use actual MP3s and lesson files. Only take screenshots at rest. The slider
// drives both players to the same beat without depending on playback speed.
export async function checkPlayer(browser, engine, base, serveMedia, classicBase = base) {
  const errors = [], diffs = []
  const output = 'dist/visual/' + engine
  const reference = process.env.PROTOTYPE_ORIGIN
  if (reference && !['127.0.0.1','localhost'].includes(new URL(reference).hostname))
    throw Error('Serve the prototype on loopback')
  const pages = await Promise.all(['classic','dashboard'].map(async view=>{
    const page = await browser.newPage({viewport:{width:1280,height:844},reducedMotion:'reduce'})
    page.setDefaultTimeout(9000)
    page.on('pageerror',e=>errors.push(e.message))
    if (serveMedia) await page.route(serveMedia.url,serveMedia.handle)
    return {page,view}
  }))
  const both = fn=>Promise.all(pages.map(({page,view})=>fn(page,view)))
  async function open(lesson) {
    await both(async (page,view)=>{
      const origin = view==='classic' ? reference || classicBase : base
      await page.goto(origin+'?view='+view+'&lesson='+lesson)
      await page.locator(view==='classic'?'.pod':'studio-player .pod').waitFor()
      assert.equal(await page.locator('studio-player').count(),view==='classic'?0:1)
      for (const part of ['#pod-lines[studioTranscript]','#pod-guide[studioGuide]','.pod-now[studioCaption]'])
        assert.equal(await page.locator(part).count(),view==='classic'?0:1,lesson+' '+part)
      await page.addStyleTag({content:'* {animation:none!important;transition:none!important;scroll-behavior:auto!important}'})
      await page.locator('.pod-art img[alt]:not([alt=""])').waitFor()
    })
  }
  let count = 0
  async function compare(screen, widths, detail) {
    for (const width of widths) {
      const name = 'player-'+screen+'-'+width
      const [classic,angular] = await both(async (page,view)=>{
        // Reset scroll before resizing so Chromium repaints the offscreen
        // English underlines at the same scale in both browser contexts.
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
        if (!(reference && view==='classic')) assert.ok(overflow<=0,name+' overflows by '+overflow+'px')
        if (detail) return detail(page,view)
        return settledPlayer(page,name+' '+view,reference && view==='classic')
      })
      const match = classic.equals(angular)
      if (!match) {
        diffs.push(name)
        console.log(name, JSON.stringify(await difference(pages[0].page,classic,angular)))
      }
      if (!match || process.env.KEEP_VISUAL) {
        await mkdir(output,{recursive:true})
        await writeFile(output+'/'+name+'-classic.png',classic)
        await writeFile(output+'/'+name+'-angular.png',angular)
      }
      count++
    }
  }
  async function chapter(page, index) {
    await page.locator('[data-chapter="'+index+'"]').click()
    await page.locator('[data-control="toggle"][aria-label="Pause"]').click()
  }
  const seek = (page,seconds)=>page.locator('#pod-seek').evaluate((slider,value)=>{
    slider.value = value
    slider.dispatchEvent(new Event('input',{bubbles:true}))
  },seconds)
  try {
    const widths = [390,320,768,1280]
    await open('meet-ren')
    await compare('intro',widths)
    await both(async page=>{
      await chapter(page,1)
      await page.locator('.pod-transcript summary').click()
      await page.locator('[data-wg="english"]').click()
      await page.locator('[data-take="clear"]').click()
      assert.equal(await page.locator('[data-take="clear"]').getAttribute('aria-pressed'),'true')
      const clear = Number(await page.locator('#pod-seek').getAttribute('max'))
      await page.locator('[data-take="practice"]').click()
      assert.ok(Number(await page.locator('#pod-seek').getAttribute('max')) > clear)
      await seek(page,'6.7')
      await page.locator('.pod-art img[alt*="jacket badge"]').waitFor()
      assert.equal(await page.locator('#pod-beats .sounding').innerText(),'レ')
      assert.equal(await page.locator('#pod-words .wg-spoken').innerText(),'レン')
      assert.equal(await page.locator('#pod-gloss .wg-spoken').innerText(),'Ren')
      await page.locator('#pod-lines [data-cue="2"][aria-current="true"]').waitFor()
      await page.locator('#pod-loop').click()
      assert.equal(await page.locator('#pod-loop').getAttribute('aria-pressed'),'true')
    })
    await compare('dialogue',widths)
    // Pin only after resizing and centring the word. A full-page capture
    // would move this fixed-position dictionary away from its anchor.
    await compare('dictionary',[390,1280],async (page,view)=>{
      const word = page.locator('#pod-words .wg-spoken')
      const card = page.locator('#wg-card')
      await word.evaluate(el=>el.scrollIntoView({block:'center',behavior:'instant'}))
      await word.press('Enter')
      await card.waitFor()
      assert.equal(await card.locator('studio-word-card').count(),view==='classic'?0:1)
      assert.equal(await card.locator('.wg-head strong').innerText(),'レン')
      if (!reference || view==='dashboard') {
        assert.ok(await card.evaluate(el=>{
          const box = el.getBoundingClientRect()
          const anchor = document.querySelector('#pod-words .wg-spoken').getBoundingClientRect()
          return el.contains(document.activeElement) && box.left>=0 && box.right<=innerWidth &&
            box.top>=0 && box.bottom<=innerHeight && (box.top>=anchor.bottom || box.bottom<=anchor.top)
        }),'Keyboard dictionary must have focus and leave its word visible')
      }
      const png = await card.screenshot({animations:'disabled'})
      await page.keyboard.press('Escape')
      await card.waitFor({state:'hidden'})
      if (!reference || view==='dashboard')
        assert.ok(await word.evaluate(el=>document.activeElement===el),'Escape returns focus to Ren')
      return png
    })
    await both(async page=>{
      await page.locator('#pod-loop').click()
      assert.equal(await page.locator('#pod-loop').getAttribute('aria-pressed'),'false')
      const word = page.locator('#pod-words .wg-spoken')
      await word.hover()
      await page.locator('#wg-card').waitFor()
      assert.match(await page.locator('#wg-description').innerText(),/a given name/)
      assert.equal(await page.locator('#pod-gloss .wg-match').innerText(),'Ren')
      await word.click()
      const ending = page.locator('#pod-words .wg-token').filter({hasText:'です'})
      await ending.press('Enter')
      assert.equal(await page.locator('#wg-description b').innerText(),'Am · is · are')
      assert.equal(await word.getAttribute('aria-describedby'),null)
      assert.equal(await ending.getAttribute('aria-describedby'),'wg-description')
      await page.keyboard.press('Escape')
      await page.locator('#wg-card').waitFor({state:'hidden'})
      // Clicking the line body should start at Emi’s entrance (9.95s).
      await page.locator('[data-pair="4"] .wg-row b').click()
      await page.waitForFunction(()=>Number(document.querySelector('#pod-seek').value)>10)
      await page.locator('[data-control="toggle"][aria-label="Pause"]').click()
      await page.locator('.pod-art img[alt*="hand to her chest"]').waitFor()
      await page.locator('[data-cue="4"][aria-current="true"]').waitFor()
      await seek(page,'10.4')
    })
    await open('meet-ren')
    await both(async page=>{
      await page.locator('[data-take="practice"][aria-pressed="true"]').waitFor()
      assert.equal(await page.locator('#pod-seek').inputValue(),'10.4')
      assert.equal(await page.locator('[data-chapter][aria-current="step"]').getAttribute('data-chapter'),'1')
      await page.locator('[data-wg="options"]').click()
      await page.locator('#wg-colours').selectOption('always')
      await page.locator('[data-colours="always"] #wg-options').waitFor()
      await page.locator('.pod-art img[alt*="hand to her chest"]').waitFor()
    })
    await compare('guide',[390,1280])
    await both(async page=>{
      const follow = page.locator('[data-wg="follow"]')
      await follow.click()
      await page.locator('[data-take="clear"]').click()
      assert.equal(await follow.getAttribute('aria-pressed'),'false')
      assert.equal(await page.locator('#wg-colours').inputValue(),'always')
      assert.ok(await page.locator('#wg-options').isVisible())
      assert.equal(await page.locator('[data-wg="english"]').getAttribute('aria-pressed'),'true')
      await follow.click()
      await page.locator('[data-take="practice"]').click()
      await page.locator('[data-wg="options"]').click()
      // Start the chapter at its first capture width, so the incoming
      // illustration is decoded and painted at the mobile layout size.
      await page.setViewportSize({width:390,height:844})
      await chapter(page,2)
      await page.locator('.pod-transcript summary').click()
      const transcript = page.locator('#pod-lines')
      assert.deepEqual(await transcript.locator('[data-cue]').evaluateAll(nodes=>nodes.map(n=>Number(n.dataset.cue))),
        Array.from({length:13},(_,i)=>i),'Each recording needs exactly one transcript jump')
      assert.equal(await transcript.locator('.wg-en').count(),6)
      assert.ok(await page.locator('[data-wg="english"]').isDisabled())
      // English “I'm Ren” reverses the order of the two Japanese words.
      // Keep keyboard focus on です as the spoken highlight moves to レン.
      await seek(page,'16.65')
      const pair = transcript.locator('[data-pair="5"]')
      const ending = pair.locator('.wg-ja .wg-token').filter({hasText:'です'})
      assert.deepEqual(await pair.locator('.wg-spoken').allTextContents(),['です',"'m"])
      await ending.focus()
      await seek(page,'17')
      assert.ok(await ending.evaluate(el=>el===document.activeElement),'A word change must preserve the focused transcript token')
      assert.deepEqual(await pair.locator('.wg-spoken').allTextContents(),['レン','Ren'])
      assert.deepEqual(await page.locator('.pod-now .wg-spoken').allTextContents(),['レン','Ren'])
      assert.equal(await transcript.locator('[aria-current="true"]').getAttribute('data-cue'),'6')
      await page.keyboard.press('Escape')
      await page.locator('#wg-card').waitFor({state:'hidden'})
      await page.locator('.pod-art img[alt*="jacket badge"]').waitFor()
    })
    await compare('translation',[390,1280])
    await both(async (page,view)=>{
      await page.locator('.pod-transcript summary').click()
      await page.setViewportSize({width:390,height:844})
      await chapter(page,4)
      await page.locator('[data-take="guided"][aria-pressed="true"]').waitFor()
      // The teacher plays the original line and then the articulated take.
      await seek(page,'10.55')
      const play = page.locator('[data-control="toggle"]')
      const before = await play.evaluate(button=>button.offsetTop)
      assert.match(await page.locator('#pod-who').textContent(),/Natural/)
      assert.equal(await page.locator('#pod-beats').isVisible(),false)
      await seek(page,'18.84')
      assert.match(await page.locator('#pod-who').textContent(),/Sound it out/)
      assert.equal(await page.locator('#pod-beats .sounding').innerText(),'レ')
      await page.locator('.pod-art img[alt*="two fingers"]').waitFor()
      if (!reference || view==='dashboard') {
        assert.equal(await play.evaluate(button=>button.offsetTop),before,'Keep Play still as the beat row appears')
      }
    })
    await compare('guided',[390,1280])
    await open('club-chat')
    await both(async page=>{
      assert.equal(await page.locator('.pod-delivery').isVisible(),false)
      await page.locator('[data-turn="1"]').click()
      await page.locator('[data-control="toggle"][aria-label="Pause"]').click()
      await seek(page,'0.3')
      await page.locator('[data-turn="1"][aria-current="true"]').waitFor()
      assert.equal(await page.locator('[data-control="next"]').getAttribute('aria-label'),'Next line')
    })
    await compare('short',[390,1280])
    // Both renderers share word-guide CSS. Comparing their pixels alone
    // cannot detect an orphaned full stop or a dictionary covering its word.
    await open('badge-mix-up')
    await both(async (page,view)=>{
      if (reference && view==='classic') return
      await page.setViewportSize({width:390,height:844})
      await page.locator('[data-wg="options"]').click()
      await page.locator('#wg-colours').selectOption('inspect')
      await page.locator('[data-wg="options"]').click()
      await chapter(page,1)
      await page.locator('[data-take="practice"]').click()
      await seek(page,'5.2')
      await page.locator('.pod-transcript summary').click()
      const line = page.locator('.wg-row .wg-ja').filter({hasText:'レンさんはどなたですか。'})
      assert.ok(await line.evaluate(el=>{
        // Template anchors may follow the last text node in Angular.
        const punctuation = Array.from(el.childNodes).findLast(n=>n.nodeType===Node.TEXT_NODE && n.textContent.endsWith('。'))
        if (!punctuation) return false
        const dot = document.createRange()
        dot.selectNodeContents(punctuation)
        const lastWord = Array.from(el.querySelectorAll('.wg-token')).at(-1)
        return dot.getBoundingClientRect().top < lastWord.getBoundingClientRect().bottom
      }), 'The full stop should stay with the final word')
      await page.setViewportSize({width:680,height:320})
      await page.locator('#pod-words .wg-token').first().evaluate(word=>{
        word.scrollIntoView({block:'center',behavior:'instant'})
        word.click()
      })
      await page.locator('#wg-card').waitFor()
      assert.ok(await page.evaluate(()=>{
        const card = document.querySelector('#wg-card').getBoundingClientRect()
        const word = document.querySelector('[aria-describedby="wg-description"]').getBoundingClientRect()
        return card.top>=0 && card.bottom<=innerHeight && (word.bottom<=card.top || word.top>=card.bottom)
      }), 'Dictionary must fit beside the selected word in landscape')
    })
    for (const [id,title,lines,link] of [
      ['lodge-introductions','At the lodge',4,'.ways-open'],
      ['window-seat','The window seat',5,'.fd-links button:last-child']
    ]) {
      await open(id)
      await both(async page=>{
        assert.equal(await page.locator('.pod-heading h1').innerText(),title)
        assert.equal(await page.locator('.pod-transcript [data-turn]').count(),lines)
        await page.locator('#pod-topics '+link).click()
        await page.locator('dialog.fd-shelf[open]').waitFor()
        await page.keyboard.press('Escape')
        await page.locator('dialog.fd-shelf').waitFor({state:'hidden'})
        await chapter(page,lines-1)
        assert.ok(await page.locator('[data-control="next"]').isDisabled())
      })
    }
    console.log(engine,count-diffs.length+'/'+count,'identical player captures',JSON.stringify(diffs))
    assert.deepEqual(errors,[])
    if (!reference) assert.deepEqual(diffs,[],'Inspect the pairs in '+output)
    return count
  } finally {
    await both(page=>page.close())
  }
}
