import assert from 'node:assert/strict'

// Map the rendered clip back to the source sheet, independent of viewport size.
async function portraitBounds(image) {
  await image.scrollIntoViewIfNeeded()
  return image.evaluate(async img=>{
    await img.decode()
    const clip = img.parentElement.getBoundingClientRect()
    const photo = img.getBoundingClientRect()
    return {
      left:(clip.left-photo.left)*img.naturalWidth/photo.width,
      right:(clip.right-photo.left)*img.naturalWidth/photo.width,
      bottom:(clip.bottom-photo.top)*img.naturalHeight/photo.height,
      height:clip.height
    }
  })
}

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
  for (const name of ['Ellie','Tom']) {
    const crop = await portraitBounds(tiles.filter({hasText:name}).first().locator('img'))
    assert.ok(crop.bottom < 655,name+' should exclude the inset portrait')
    if (name==='Ellie') assert.ok(crop.right>=750,'Ellie’s hand should remain visible')
  }
  await select('レン')
  const portraits = dialog.locator('.artwork img')
  assert.equal(await portraits.count(),2)
  const uniform = await portraitBounds(portraits.first())
  const casual = await portraitBounds(portraits.last())
  assert.ok(casual.left>=511 && casual.right<992,'Ren must not include the neighbouring portrait')
  assert.ok(casual.bottom>=1023 && Math.abs(casual.height-uniform.height)<1,'Both full portraits should be the same height')
  await width()
  await dialog.locator('.return').click()
  await dialog.locator('.tile:focus').waitFor()
  assert.equal(await search.inputValue(),'レン')
  await page.keyboard.press('Escape')
  await dialog.waitFor({state:'detached'})
  assert.ok(await opener.evaluate(el=>el.matches(':focus')))
  await page.setViewportSize(original)

  await open()
  await select('Bus driver')
  const driver = await portraitBounds(dialog.locator('.artwork img'))
  assert.ok(driver.right<=513 && driver.bottom>=1023,'Keep the first driver and his side profile together')
  await dialog.getByRole('button',{name:'Listen to When the answer is no'}).click()
  await page.locator('studio-player h1').filter({hasText:'When the answer is no'}).waitFor()

  await open()
  await select('Ellie')
  await dialog.getByRole('button',{name:'Listen to Two beats'}).click()
  await page.locator('studio-player h1').filter({hasText:'Two beats'}).waitFor()

  await open()
  await select('Ellie')
  await dialog.getByRole('button',{name:'Practise Meet Ren'}).click()
  await page.locator('studio-practice [data-session="B01-01"]').waitFor()

  await open()
  await select('Guesthouse host')
  await dialog.getByRole('button',{name:'Listen to Whose booking?',exact:true}).click()
  await page.locator('studio-player h1').filter({hasText:'Whose booking?'}).waitFor()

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
