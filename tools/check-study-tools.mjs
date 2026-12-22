import assert from 'node:assert/strict'
import {checkReferenceSave} from './check-reference-save.mjs'
import {checkPlan} from './check-plan.mjs'
import {checkListening} from './check-listening.mjs'
import {checkInsights} from './check-insights.mjs'
import {checkDictionary} from './check-dictionary.mjs'
import {checkReviewTools} from './check-review-tools.mjs'
import {checkConversation} from './check-conversation.mjs'
import {checkPracticeClock} from './check-practice-clock.mjs'

async function checkShortcuts(page,base) {
  const url = '**/tools-*.js'
  let requests = 0
  await page.route(url,route=>{ requests++; return requests===1 ? route.abort() : route.continue() })
  await page.goto(base)
  const shortcuts = page.getByRole('group',{name:'Study tools'})
  const buttons = shortcuts.getByRole('button')
  await shortcuts.waitFor()
  assert.equal(requests,0,'Opening Learn must not load study tools')
  await buttons.first().press('Enter')
  await page.getByText(/Could not load these tools/).waitFor()
  await page.getByRole('dialog').getByRole('button',{name:'Close'}).click()
  await page.locator('.study-dialog').waitFor({state:'detached'})
  const names = ['Today’s plan','My words','Conversations','Study insights']
  for (const name of names) {
    const opener = shortcuts.getByRole('button',{name,exact:true})
    await opener.focus()
    await opener.press('Enter')
    const dialog = page.getByRole('dialog',{name,exact:true})
    await dialog.getByRole('heading',{name,exact:true}).waitFor()
    await dialog.locator('.heading button:focus').waitFor()
    for (const width of [320,390,768,1280]) {
      await page.setViewportSize({width,height:740})
      const spill = await dialog.evaluate(async el=>{
        await document.fonts.ready
        await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)))
        return Math.max(el.scrollWidth-el.clientWidth,el.getBoundingClientRect().right-innerWidth)
      })
      assert.ok(spill<=1,name+' overflows by '+spill+' at '+width)
    }
    await page.keyboard.press('Escape')
    await dialog.waitFor({state:'detached'})
    assert.ok(await opener.evaluate(el=>document.activeElement===el),name+' must return keyboard focus')
  }
  assert.equal(requests,2,'The four tools share one retriable entry script')
}

export async function checkStudyTools(browser,engine,base,staged) {
  const failures = []
  for (const check of [checkShortcuts,checkPlan,checkDictionary,checkReferenceSave,checkInsights,checkListening,checkPracticeClock,checkReviewTools,checkConversation]) {
    const page = await browser.newPage({viewport:engine==='webkit'?{width:390,height:844}:{width:1220,height:900},
      acceptDownloads:true,hasTouch:engine==='webkit',reducedMotion:'reduce'})
    const errors = []
    page.on('pageerror',e=>errors.push(e.message))
    page.setDefaultTimeout(9000)
    if (staged) await page.route(staged.url,staged.handle)
    try {
      await check(page,base)
      assert.deepEqual(errors,[])
      console.log(engine,check.name,'passed')
    } catch (error) {
      console.error(engine,check.name,errors,error)
      failures.push(error)
    } finally { await page.close() }
  }
  if (failures.length) throw new AggregateError(failures,'Learner tool checks failed')
}
