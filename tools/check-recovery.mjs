import assert from 'node:assert/strict'

// Fresh origin storage. Exercise the compiled editor from the classic course,
// restore on the dashboard, then damage the primary and recover from IndexedDB.
export async function checkRecovery(browser, base, staged) {
  const page = await browser.newPage({viewport:{width:320,height:540}})
  const key = 'language-learning.ja-aobane.v1'
  const errors = [], api = []
  page.setDefaultTimeout(9000)
  page.on('pageerror', e => errors.push(e.message))
  if (staged) await page.route(staged.url,staged.handle)
  await page.route('**/api/**',route => { api.push(route.request().url()); return route.abort() })
  const click = name => page.getByRole('button',{name,exact:true}).click()
  const modal = page.locator('.learner-dialog')
  const raw = () => page.evaluate(key=>localStorage.getItem(key),key)
  const health = () => page.evaluate(async () => {await progressStore.flush(); return progressStore.health})
  const choose = data => modal.locator('input[type=file]').setInputFiles({
    name:'progress.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(data))
  })
  async function fits() {
    for (const width of [320,390,768,1280]) {
      await page.setViewportSize({width,height:540})
      assert.ok(await modal.evaluate(el => el.scrollWidth <= el.clientWidth + 1 &&
        el.getBoundingClientRect().width <= innerWidth), 'dialog overflow at '+width)
    }
    await page.setViewportSize({width:320,height:540})
  }
  async function replace() {
    await Promise.all([page.waitForEvent('domcontentloaded'),click('Replace progress')])
    await page.locator('#session-title').waitFor()
    assert.equal(await health(),'mirrored')
  }
  try {
    await page.goto(base)
    await page.locator('[data-page=progress]').click()
    await click('Learner profile')
    await modal.getByLabel('Display name').fill('River')
    await modal.getByLabel('Speech speed').selectOption('slow')
    await modal.getByLabel('Reading aid').selectOption('none')
    await click('Enrol')
    await fits()
    await click('Save profile')
    await modal.getByText('Profile saved in this browser.').waitFor()
    await page.keyboard.press('Escape')
    await modal.waitFor({state:'detached'})
    assert.equal(JSON.parse(await raw()).slow,true)

    await page.goto(base+'?view=dashboard#snow')
    await page.locator('#session-title').waitFor()
    await click('Learner profile')
    assert.equal(await modal.getByLabel('Display name').inputValue(),'River')
    assert.equal(await modal.getByLabel('Reading aid').inputValue(),'none')
    assert.equal(JSON.parse(await raw()).hideRoman,true)
    assert.equal(await page.locator('html.plain-reading').count(),1)
    await click('Close')
    const original = await raw()
    await click('Restore progress')
    await choose({version:42})
    await modal.getByRole('alert').waitFor()
    assert.equal(await raw(),original)
    const backup = {version:1,language:'ja',courseId:'ja-aobane',exportedAt:Date.now(),
      state:{current:0,sessions:[{done:true}],cards:{'0-0':{stage:3,at:12345678}},history:12}}
    await choose({...backup,state:{...backup.state,arrivals:{unknown:{done:true}}}})
    await modal.getByText(/unrecognised/).waitFor()
    assert.equal(await modal.getByText('Replace progress').count(),0)
    await click('Back')
    await choose(backup)
    await modal.getByRole('cell',{name:'12',exact:true}).waitFor()
    await fits()
    assert.equal(await raw(),original)
    await replace()
    assert.equal(JSON.parse(await raw()).history,12)
    assert.deepEqual(JSON.parse(await raw()).cards,backup.state.cards)
    await click('Restore progress')
    await choose(backup)
    await modal.getByText(/already matches/).waitFor()
    await click('Back')
    await click('Undo last restore')
    await replace()
    assert.equal(JSON.parse(await raw()).history,0)
    assert.equal(JSON.parse(await raw()).slow,true)

    await page.evaluate(key=>localStorage.setItem(key,'{damaged'),key)
    await page.reload()
    await page.locator('#session-title').waitFor()
    assert.equal(await health(),'invalid')
    await click('Restore progress')
    await click('Preview browser backup')
    assert.equal(await raw(),'{damaged')
    await replace()
    assert.equal(JSON.parse(await raw()).slow,true)
    assert.deepEqual(errors,[])
    assert.deepEqual(api,[])
    console.log('Guest profile, import preview, undo, mirror recovery and narrow dialogs passed')
  } finally { await page.close() }
}
