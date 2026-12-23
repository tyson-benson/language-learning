import assert from 'node:assert/strict'

// Exercise the packaged site without an HTTP server. Opening a cast profile
// must work before loading a lesson and must not switch tracks on its own.
export async function checkCast(page,entry) {
  const opener = page.getByRole('button',{name:'Meet the cast',exact:true})
  const dialog = page.getByRole('dialog',{name:'Meet the cast'})
  const search = dialog.getByRole('searchbox')
  const tiles = dialog.locator('.tile')
  const open = async () => {
    await page.goto(entry)
    await opener.click()
    await tiles.first().waitFor()
  }
  const select = async name => {
    await search.fill(name)
    await tiles.first().click()
    await dialog.locator('.who').waitFor()
  }
  const width = async () => assert.ok(await dialog.evaluate(el=>el.scrollWidth<=el.clientWidth+1))
  const original = page.viewportSize()
  await page.setViewportSize({width:320,height:740})
  await open()
  assert.equal(await tiles.count(),52)
  await width()
  await select('レン')
  await page.waitForFunction(()=>document.querySelectorAll('.artwork img').length===2 &&
    [...document.querySelectorAll('.artwork img')].every(img=>img.naturalWidth>0))
  await width()
  await dialog.locator('.return').click()
  await dialog.locator('.tile:focus').waitFor()
  assert.equal(await search.inputValue(),'レン')
  await page.keyboard.press('Escape')
  await dialog.waitFor({state:'detached'})
  assert.ok(await opener.evaluate(el=>el.matches(':focus')))
  await page.setViewportSize(original)

  await open()
  await select('Ellie')
  await dialog.getByRole('button',{name:'Listen to Two beats'}).click()
  await page.locator('studio-player h1').filter({hasText:'Two beats'}).waitFor()

  await open()
  await select('Ellie')
  await dialog.getByRole('button',{name:'Practise Meet Ren'}).click()
  await page.locator('studio-practice [data-session="B01-01"]').waitFor()

  await open()
  await select('Aki')
  await dialog.getByRole('button',{name:'Chapters · 50'}).click()
  await dialog.locator('.jump').first().click()
  await page.locator('studio-reader h1').waitFor()
  assert.equal(await page.locator('studio-reader select').inputValue(),'0')

  await open()
  await select('apprentice')
  assert.equal(await dialog.locator('.session').count(),0)
  const plan = dialog.locator('.jump').filter({hasText:/FA\d+-E/}).first()
  const key = await plan.locator('small').innerText()
  await plan.click()
  await page.locator('.plan-module[open] #episode-'+key+':focus').waitFor()
}
