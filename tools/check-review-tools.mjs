import assert from 'node:assert/strict'

export async function checkReviewTools(page,base) {
  const cards = {'intro-8-0':{stage:0,at:0},'intro-8-1':{stage:0,at:1},'0-0':{stage:0,at:2}}
  await page.addInitScript(cards=>{
    if (!localStorage.getItem('aobane.story.v1')) {
      localStorage.setItem('aobane.story.v1',JSON.stringify({current:0,sessions:[{}],cards,history:7}))
    }
  },cards)
  await page.goto(base)
  const review = page.locator('studio-review')
  const open = async () => {
    await page.locator('studio-learn #session-title').waitFor()
    await page.locator('#nav [data-page="review"]').click()
    await review.locator('[data-review-controls]').first().waitFor()
  }
  const read = () => page.evaluate(async () => {
    await progressStore.flush()
    const {events} = await progressStore.syncSource()
    const {history,cards} = JSON.parse(localStorage.getItem(progressStore.key))
    return {history,cards,grades:events.filter(e=>e.type==='review').map(e=>e.grade)}
  })
  const click = name=>review.getByRole('button',{name,exact:typeof name==='string'}).click()
  const prompt = async previous=>{
    const field = review.locator('#review-prompt')
    if (previous) await field.filter({hasNotText:previous}).waitFor()
    return field.innerText()
  }
  const expectPrompt = text=>review.locator('#review-prompt').filter({hasText:text}).waitFor()
  const cap = review.getByRole('combobox',{name:'Daily limit'})
  const checkSize = async width => {
    await page.setViewportSize({width,height:780})
    const errors = await review.evaluate(async node=>{
      await document.fonts.ready
      const controls = [...node.querySelectorAll('[data-review-controls] button, [data-review-controls] select, [data-review-controls] label')]
      return [
        ...(document.documentElement.scrollWidth>innerWidth+1 ? ['page overflow'] : []),
        ...controls.filter(el=>el.scrollWidth>el.clientWidth+1 || el.offsetHeight<36).map(el=>el.innerText)
      ]
    })
    assert.deepEqual(errors,[], 'Review controls overflow at '+width)
  }
  await open()
  const skills = review.locator('details.skills')
  await skills.locator('summary').click()
  await skills.getByText('No attempts yet').first().waitFor()
  assert.equal(await skills.getByText('No attempts yet').count(),4)
  for (const width of [1280,768,390,320]) await checkSize(width)
  await skills.locator('summary').click()
  await cap.selectOption('1')
  await review.getByText(/0 of 1 ratings today/).waitFor()
  const first = await prompt()
  await click('Pause card')
  const second = await prompt(first)
  assert.notEqual(second,first)
  await click('Pause card')
  const otherLesson = await prompt(second)
  await checkSize(320)
  await click('Pause card')
  await review.getByText('Remaining cards paused').waitFor()
  await click('Undo pause')
  await expectPrompt(otherLesson)
  await click('Undo pause')
  await expectPrompt(second)
  await click('Undo pause')
  await expectPrompt(first)
  await review.getByRole('checkbox',{name:'Confirm ratings'}).check()
  await click('Reveal answer')
  await click(/^Good/)
  await click('Undo rating')
  assert.deepEqual(await read(),{history:7,cards,grades:[]})
  await click(/^Again/)
  await click('Save rating · Again')
  await review.getByText('Review limit reached').waitFor()
  const scheduled = await read()
  assert.deepEqual(scheduled.grades,[0])
  assert.equal(scheduled.history,8)
  assert.deepEqual(scheduled.cards['intro-8-1'],cards['intro-8-1'])
  await checkSize(320)
  await click('Retry missed (1)')
  await expectPrompt(first)
  await click('Reveal answer')
  assert.equal(await review.locator('.rating').count(),0)
  await click('Finish retry')
  assert.deepEqual(await read(),scheduled)
  await click(/^Catch up/)
  // Interleaving should skip the second card from the same lesson.
  await expectPrompt(otherLesson)
  await page.reload()
  await open()
  await review.getByText('Review limit reached').waitFor()
  assert.equal(await cap.inputValue(),'1')
  await cap.selectOption('0')
  await expectPrompt(second)
  assert.deepEqual(await read(),scheduled)

  // A real incorrect answer, its retry and a transcript never create card grades.
  await page.goto(base + '?lesson=FB02')
  const button = name => page.getByRole('button',{name,exact:true})
  await button('Try reading').click()
  await page.locator('#answers button').nth(1).click()
  await page.locator('#answers .wrong').waitFor()
  await page.locator('#answers button').first().click()
  await button('Try listening').click()
  await button('Show transcript').click()
  await page.locator('#answers button').nth(2).click()
  await button('Exit lesson').click()
  await page.clock.setFixedTime(new Date(Date.now()+2*86400000))
  await open()
  await skills.locator('summary').click()
  const row = label => skills.locator('li').filter({hasText:label})
  await row('Recognition').getByText(/0 with help · 1 missed/).waitFor()
  await row('Listening').getByText(/1 with help · 0 missed/).waitFor()
  await skills.getByText(/Transcripts 1/).waitFor()
  await row('Recognition').getByText(/missed this exercise/).waitFor()
  await row('Listening').getByText(/used help on this exercise/).waitFor()
  await checkSize(320)
  await row('Listening').getByRole('button').click()
  await page.locator('studio-practice #answers').waitFor()
  assert.equal(new URL(page.url()).searchParams.get('lesson'),'FB02')
  assert.deepEqual((await read()).grades,[0])
}
