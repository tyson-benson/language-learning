import assert from 'node:assert/strict'

export async function checkReferenceSave(page,base) {
  await page.goto(base+'?reference=colours')
  const shelf = page.locator('dialog.fd-shelf[open]')
  const button = (root,name)=>root.getByRole('button',{name,exact:true})
  await button(shelf,'Cheat sheet').click()
  const saveWord = button(shelf,'Save to My words · 黄色')
  const review = button(shelf,'Add to review · 黄色')
  await saveWord.waitFor()
  for (const width of [1280,390,320]) {
    await page.setViewportSize({width,height:740})
    const fits = await saveWord.evaluate(async el=>{
      await document.fonts.ready
      const row = el.closest('.fd-word')
      const body = el.closest('#fd-body')
      const save = el.getBoundingClientRect()
      const review = row.querySelector('[data-fd="save"]').getBoundingClientRect()
      return body.scrollWidth<=body.clientWidth+1 && save.width>=38 && save.height>=38 && save.right<=review.left
    })
    assert.ok(fits,'My words and Review should fit separately at '+width)
  }
  await saveWord.press('Enter')
  await shelf.getByText('黄色 saved to My words in this browser.').waitFor()
  assert.ok(await review.isEnabled(),'Saving a word should leave + available')
  await review.press('Enter')
  await button(shelf,'In review · 黄色').waitFor()
  await page.keyboard.press('Escape')
  await shelf.waitFor({state:'hidden'})
  await button(page,'My words').click()
  const book = page.locator('studio-dictionary')
  await book.locator('summary').click()
  assert.match(await book.locator('summary').innerText(),/黄色/)
  assert.match(await book.locator('summary').innerText(),/きいろ/)
  assert.match(await book.locator('summary').innerText(),/Yellow/)
  assert.match(await book.locator('.example').innerText(),/Foundations · Colours/)
  const link = book.getByRole('link',{name:'Open topic'})
  assert.equal(new URL(await link.getAttribute('href'),base).searchParams.get('reference'),'colours')
  await link.click()
  await shelf.getByRole('heading',{name:'Colours',exact:true}).waitFor()
}
