import {mkdir, writeFile} from 'node:fs/promises'
import assert from 'node:assert/strict'
import {settledCapture} from './visual-comparison.mjs'

// Render the same learner in two independent contexts. Compare in the same
// browser run to avoid committing machine-dependent fonts or screenshot files.
export async function checkLayout(browser, engine, base, serveMedia, classicBase = base) {
  const output = 'dist/visual/' + engine
  const errors = []
  const reference = process.env.PROTOTYPE_ORIGIN
  if (reference && !['127.0.0.1','localhost'].includes(new URL(reference).hostname))
    throw Error('Serve the prototype on loopback')
  const pages = await Promise.all(['classic','dashboard'].map(async view=>{
    const page = await browser.newPage({viewport:{width:1280,height:900},reducedMotion:'reduce'})
    page.setDefaultTimeout(9000)
    page.on('pageerror', e=>errors.push(e.message))
    if (serveMedia) await page.route(serveMedia.url,serveMedia.handle)
    await page.addInitScript(()=>{
      localStorage.setItem('aobane.story.v1',JSON.stringify({
        current:0, sessions:[{}], history:7,
        arrivals:{'B01-01':{done:true,read:'First try',listen:'Retried',spoke:'independent'}},
        cards:{'0-0':{stage:1,at:1000},'ex-B01-0':{stage:0,at:2000}},
        speechPractice:{'B01-1':{notice:{0:true,1:false},say:{1:false}}},
        foundationPractice:{desu:{0:{'です':true}}}
      }))
    })
    await page.goto(view==='classic' && reference ? reference : (view==='classic'?classicBase:base)+'?view='+view)
    await page.locator(view==='classic'?'.hero':'#session-title').waitFor()
    await page.addStyleTag({content:'* {animation:none!important;transition:none!important;scroll-behavior:auto!important}'})
    return page
  }))
  let count = 0
  const diffs = []
  async function capture(page, screen, width, variant) {
    await page.setViewportSize({width,height:844})
    await page.mouse.move(0,0)
    const issues = await page.evaluate(async () => {
      await document.fonts.ready
      await new Promise(resolve=>requestAnimationFrame(resolve))
      // A native dialog scrolls independently of the page. Reset both after
      // the narrow form reflows, not just once before the viewport changes.
      const dialog = document.querySelector('dialog.learner-dialog[open]')
      if (dialog) dialog.scrollTop = 0
      window.scrollTo(0,0)
      await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)))
      const result = []
      if (dialog) {
        if (dialog.scrollTop || scrollY) result.push('dialog scroll changed')
        if (dialog.scrollWidth > dialog.clientWidth + 1) result.push('dialog overflow')
        if (document.activeElement !== dialog.querySelector('button')) result.push('dialog lost focus')
      }
      if (document.documentElement.scrollWidth > innerWidth) result.push('horizontal scroll')
      for (const el of document.querySelectorAll('main button,nav button,main .row,main .between,main .metric')) {
        if (el.clientWidth && el.scrollWidth > el.clientWidth+1) result.push(el.textContent.trim().slice(0,36)+' overflows '+(el.scrollWidth-el.clientWidth)+'px')
      }
      const buttons = [...document.querySelectorAll('.route')]
      if (buttons.length && new Set(buttons.map(b=>b.offsetHeight)).size > 1) result.push('uneven track controls')
      const log = document.querySelector('.grid + .box')
      if (log && log.getBoundingClientRect().top - log.previousElementSibling.getBoundingClientRect().bottom < 12)
        result.push('no gap between progress summary and log')
      const filters = [...document.querySelectorAll('.filters button')]
      if (filters.length && filters.filter(b=>b.offsetTop===filters.at(-1).offsetTop).length === 1)
        result.push('stranded review filter')
      const skills = [...document.querySelectorAll('.skills strong')]
      if (innerWidth>740 && skills.length && skills[0].offsetTop !== skills[1].offsetTop)
        result.push('uneven skill labels')
      return result
    })
    if (issues.length && !(reference && variant==='classic')) errors.push({variant,screen,width,issues:issues.slice(0,4)})
    // Keep the native modal and its backdrop at the actual viewport height.
    const modal = screen === 'profile' || screen === 'restore'
    const captureFrame = () => page.screenshot({fullPage:!modal,animations:'disabled'})
    // Settle each side independently. The comparison still requires every
    // pixel of the dialog and backdrop to match the pinned reference.
    const png = modal ? await settledCapture(page,screen+'-'+variant+'-'+width,captureFrame) : await captureFrame()
    return {png, height:png.readUInt32BE(20), variant}
  }
  async function compare(screen, widths) {
    for (const width of widths) {
      const name = screen + '-' + width
      const [a,b] = await Promise.all(pages.map((p,i)=>capture(p,screen,width,i?'angular':'classic')))
      const match = a.png.equals(b.png)
      if (!match || process.env.KEEP_VISUAL) {
        await mkdir(output,{recursive:true})
        for (const {png,variant} of [a,b]) await writeFile(output+'/'+name+'-'+variant+'.png',png)
      }
      if (!match) {
        diffs.push([name,a.height,b.height])
        if (a.height === b.height && !reference) {
          // CI has no screenshot viewer. Identify the differing region and
          // element without logging screenshots, form values or guest data.
          const bounds = await pages[0].evaluate(async images => {
            const [a,b] = await Promise.all(images.map(async data => {
              const image = new Image()
              image.src = 'data:image/png;base64,' + data
              await image.decode()
              const canvas = document.createElement('canvas')
              canvas.width = image.width
              canvas.height = image.height
              const ctx = canvas.getContext('2d')
              ctx.drawImage(image,0,0)
              return ctx.getImageData(0,0,image.width,image.height)
            }))
            let left = a.width, top = a.height, right = 0, bottom = 0, pixels = 0
            const first = new Uint32Array(a.data.buffer), second = new Uint32Array(b.data.buffer)
            for (let i=0;i<first.length;i++) if (first[i]!==second[i]) {
              const x = i%a.width, y = Math.floor(i/a.width)
              left = Math.min(left,x); top = Math.min(top,y)
              right = Math.max(right,x); bottom = Math.max(bottom,y)
              pixels++
            }
            const el = document.elementFromPoint((left+right)/2,(top+bottom)/2)
            return {left,top,right,bottom,pixels,element:el?.tagName,classes:el?.className}
          },[a,b].map(item=>item.png.toString('base64')))
          console.log(name,JSON.stringify(bounds))
        }
      }
      count++
    }
  }
  async function navigate(i, screen, selector) {
    await Promise.all(pages.map(async(page,index)=>{
      await page.locator('nav button').nth(i).click()
      await page.locator((index?'studio-'+screen+' ':'')+selector).first().waitFor()
    }))
  }
  try {
    const widths = [320,390,768,1280]
    await navigate(3,'progress','.metric')
    await compare('progress',widths)
    // These dialogs postdate the historical prototype. Compare their built
    // entry points with the same guest and the same Progress page underneath.
    if (!reference) {
      for (const [name,ready,screen] of [
        ['Learner profile','Save profile','profile'],
        ['Restore progress','Choose backup file','restore']
      ]) {
        // Open at the target size so native form controls have the same
        // initial layout. checkRecovery separately resizes the open dialog.
        for (const width of widths) {
          await Promise.all(pages.map(async p=>{
            await p.setViewportSize({width,height:844})
            await p.getByRole('button',{name,exact:true}).click()
            const dialog = p.getByRole('dialog',{name,exact:true})
            await dialog.getByRole('button',{name:ready,exact:true}).waitFor()
          }))
          await compare(screen,[width])
          await Promise.all(pages.map(async p=>{
            await p.keyboard.press('Escape')
            await p.locator('.learner-dialog').waitFor({state:'detached'})
          }))
        }
      }
    }
    await navigate(2,'review','.flash')
    // The release reference has no session controls. checkReviewTools checks
    // the expanded controls and their layout in both engines.
    await pages[1].locator('studio-review [data-review-controls]').first().waitFor()
    const controls = await pages[1].addStyleTag({content:'studio-review [data-review-controls]{display:none!important}'})
    await compare('question',[390,1280])
    await Promise.all(pages.map(async p=>{
      await p.getByRole('button',{name:'Reveal answer'}).click()
      await p.locator('.rating').waitFor()
    }))
    await compare('answer',widths)
    await controls.evaluate(el=>el.remove())
    await navigate(1,'curriculum','.plan-module')
    if (!reference) {
      // Feed the historical layout the new study times. Keep the candidate
      // intact so wrapping, spacing and the extra link all compare pixel-for-pixel.
      await pages[0].locator('.intro p').evaluate(el=>{
        el.textContent=el.textContent.replace('About 55 min of study','About 1 h of study')
      })
      await pages[0].locator('.plan-module').first().locator('summary small').last().evaluate(el=>{
        el.textContent=el.textContent.replace('About 55 min available','About 1 h available')
      })
    }
    await compare('curriculum',widths)
    await Promise.all(pages.map(async p=>{
      await p.locator('.plan-module summary').first().click()
      await p.locator('[data-episode="B01-E01"]').waitFor()
    }))
    if (!reference) await pages[0].locator('[data-episode="B01-E01"]').evaluate(episode=>{
      const heading=episode.querySelector('strong small')
      heading.textContent=heading.textContent.replace('About 50 min available','About 55 min available')
      const first=episode.querySelector('[data-warm-lesson="meet-ren"]')
      const vowels=first.cloneNode(true)
      vowels.dataset.warmLesson='five-vowels'
      vowels.removeAttribute('onclick')
      vowels.lastChild.textContent=' Five vowels'
      first.after(' ',vowels)
    })
    await compare('expanded',widths)
    console.log(engine, count-diffs.length+'/'+count, 'identical page captures',JSON.stringify(diffs))
    assert.deepEqual(errors,[])
    if (!reference) assert.deepEqual(diffs,[], 'Inspect the pairs in '+output)
    return count
  } finally {
    await Promise.all(pages.map(page=>page.close()))
  }
}
