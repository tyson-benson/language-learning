import assert from 'node:assert/strict'

export async function checkInteractions(browser,engine,base,staged) {
  const page = await browser.newPage({reducedMotion:'reduce',viewport:{width:1280,height:900}})
  const errors = []
  page.on('pageerror',error=>errors.push(error.message))
  page.setDefaultTimeout(9000)
  const player = page.locator('studio-player')
  const station = page.locator('studio-arrival [data-session="B01-01"]')
  const playing = player.locator('[data-control="toggle"][aria-label="Pause"]')
  const paused = player.locator('[data-control="toggle"][aria-label="Play"]')
  const card = page.locator('#wg-card')
  const follow = page.locator('[data-wg="follow"]')
  const colours = page.locator('#wg-colours')
  async function pin(word) {
    await word.evaluate(el=>el.scrollIntoView({block:'center',behavior:'instant'}))
    await word.press('Enter')
    await card.locator('studio-word-card .wg-head').waitFor()
    assert.equal(await page.locator('[studioGuide]').count(),1)
    assert.equal(await word.getAttribute('aria-describedby'),'wg-description')
    assert.ok(await card.evaluate(el=>el.contains(document.activeElement)))
  }
  async function dismiss(word) {
    await page.keyboard.press('Escape')
    await card.waitFor({state:'hidden'})
    assert.ok(await word.evaluate(el=>document.activeElement===el))
    assert.equal(await page.locator('[aria-describedby="wg-description"],.wg-match').count(),0)
  }
  try {
    if (staged) await page.route(staged.url,staged.handle)
    await page.goto(base+'?lesson=meet-ren')
    await player.locator('[data-chapter="1"]').click()
    await player.locator('.pod-transcript summary').click()
    await page.mouse.move(0,0)
    await playing.waitFor()
    const word = player.locator('#pod-lines .wg-ja .wg-token').first()
    await pin(word)
    await paused.waitFor()
    const at = Number(await player.locator('#pod-seek').inputValue())
    await card.locator('[data-wg="resume"]').press('Enter')
    await card.waitFor({state:'hidden'})
    await page.waitForFunction(at=>Number(document.querySelector('#pod-seek').value)>at+0.1,at)
    await pin(word)
    await paused.waitFor()
    await dismiss(word)
    assert.ok(await paused.isVisible())

    await player.locator('[data-wg="options"]').press('Enter')
    await colours.selectOption('always')
    // Recreate both guides in the same document. Each keypress must toggle
    // the shared preference exactly once, even after returning to practice.
    for (const expected of ['false','true']) {
      await player.locator('[data-control="practice"]').press('Enter')
      const example = station.locator('.ar-example .wg-token[lang="ja"]').first()
      await pin(example)
      assert.equal(await player.count(),0)
      await card.locator('[data-wg="listen"]').press('Enter')
      await dismiss(example)
      assert.equal(await colours.inputValue(),'always')
      await follow.press('Enter')
      await page.locator('[data-wg="follow"][aria-pressed="'+expected+'"]').waitFor()
      await station.locator('.pod-return').press('Enter')
      await playing.waitFor()
      assert.equal(await station.count(),0)
      await player.locator('[data-wg="follow"][aria-pressed="'+expected+'"]').waitFor()
      assert.equal(await card.count(),1)
      assert.ok(await card.isHidden())
    }
    await page.reload()
    await paused.waitFor()
    await page.waitForFunction(()=>document.querySelector('#wg-colours')?.value==='always')
    // With an empty deck, saving the first word replaces Explore Foundations
    // behind the open dialog. Return to the new action on the same card.
    await page.locator('#nav [data-page="review"]').click()
    const review = page.locator('studio-review')
    await review.getByRole('button',{name:/^Foundations · 0$/}).click()
    const explore = review.getByRole('button',{name:'Explore Foundations'})
    await explore.press('Enter')
    const shelf = page.locator('dialog.fd-shelf[open]')
    await shelf.getByRole('searchbox').fill('黄色')
    await shelf.locator('[data-fd="open"][data-id="colours"]').click()
    await shelf.locator('.fd-match [data-fd="save"]').press('Enter')
    await page.locator('studio-review #review-prompt').waitFor()
    await page.keyboard.press('Escape')
    await review.locator('button[aria-describedby="review-prompt"]:focus').waitFor()
    assert.deepEqual(errors,[])
    console.log(engine,'word guide keyboard controls, audio resume and repeated player/practice transitions passed')
  } finally {await page.close()}
}
