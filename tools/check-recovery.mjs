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
    // A newer profile in a second tab must survive a stale save attempt.
    await click('Learner profile')
    await modal.getByLabel('Display name').fill('Stale edit')
    const second = await page.context().newPage()
    try {
      if (staged) await second.route(staged.url,staged.handle)
      await second.goto(base+'?view=dashboard')
      await second.getByRole('button',{name:'Learner profile'}).click()
      await second.getByLabel('Display name').fill('River updated')
      await second.getByRole('button',{name:'Save profile'}).click()
      await second.getByText('Profile saved in this browser.').waitFor()
    } finally { await second.close() }
    await click('Save profile')
    await modal.getByText(/The profile changed/).waitFor()
    await click('Close')
    await page.reload()
    await page.locator('#session-title').waitFor()
    await click('Learner profile')
    assert.equal(await modal.getByLabel('Display name').inputValue(),'River updated')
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

    // The two copies have the same revision but different review histories.
    // Previewing either one must show the other copy in the first column.
    const other = JSON.stringify({...JSON.parse(await raw()),history:23})
    await page.evaluate(([key,value])=>localStorage.setItem(key,value),[key,other])
    await page.reload()
    await page.locator('#session-title').waitFor()
    assert.equal(await health(),'conflict')
    await click('Restore progress')
    const columns = () => modal.locator('thead th').allTextContents()
    const attempts = () => modal.getByRole('row',{name:/Review attempts/}).locator('td').allTextContents()
    await click('Preview local save')
    await modal.locator('table').waitFor()
    assert.deepEqual(await columns(),['Progress','Backup','Local'])
    assert.deepEqual(await attempts(),['0','23'])
    await fits()
    await click('Back')
    await click('Preview browser backup')
    await modal.locator('table').waitFor()
    assert.deepEqual(await columns(),['Progress','Local','Backup'])
    assert.deepEqual(await attempts(),['23','0'])
    await click('Back')
    assert.equal(await raw(),other)
    assert.equal(await modal.getByText('Choose backup file').count(),0)
    await click('Preview local save')
    await replace()
    assert.equal(JSON.parse(await raw()).history,23)
    await click('Restore progress')
    await click('Undo last restore')
    await modal.locator('table').waitFor()
    assert.deepEqual(await attempts(),['23','0'])
    await replace()
    assert.equal(JSON.parse(await raw()).history,0)

    // Both records decode, but the course rejects the nested answer values.
    const damaged = JSON.parse(await raw())
    damaged.sessions[0] = {read:'invalid answer'}
    await page.evaluate(async ([key,data]) => {
      const request = indexedDB.open(key+'.guest')
      await new Promise((resolve,reject) => {
        request.onerror = reject
        request.onsuccess = () => {
          const db = request.result
          const tx = db.transaction('progress','readwrite')
          tx.objectStore('progress').put(JSON.stringify({...data,history:1}),'current')
          tx.oncomplete = () => { db.close(); resolve() }
          tx.onabort = reject
        }
      })
      localStorage.setItem(key,JSON.stringify(data))
    },[key,damaged])
    await page.reload()
    await page.locator('#session-title').waitFor()
    assert.equal(await health(),'conflict')
    await click('Restore progress')
    await modal.getByText(/Neither browser copy/).waitFor()
    await choose(backup)
    await modal.getByText(/No other save/).waitFor()
    assert.equal(await raw(),JSON.stringify(damaged))
    await replace()
    assert.equal(JSON.parse(await raw()).history,12)
    await click('Restore progress')
    await modal.getByText('Choose backup file').waitFor()
    assert.equal(await modal.getByText('Undo last restore').count(),0)
    await click('Close')
    assert.deepEqual(errors,[])
    assert.deepEqual(api,[])
    console.log('Guest profile, import preview, conflict comparison, undo, damaged copies and narrow dialogs passed')
  } finally { await page.close() }
}
