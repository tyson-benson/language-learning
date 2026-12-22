import assert from 'node:assert/strict'

// Exercise a real wrong answer, successful retry and transcript-assisted reply.
// Verify that the report can return to the precise pilot in the specialist track.
export async function checkInsights(page, base) {
  const button = name => page.getByRole('button',{name, exact:true})
  const report = page.locator('studio-insights')
  await page.goto(base)
  await button('Study insights').click()
  await report.getByText(/No delayed checks in the last 30 days/).waitFor()
  await page.keyboard.press('Escape')
  await report.waitFor({state:'hidden'})
  await page.goto(base + '?lesson=FB02')
  await button('Try reading').click()
  await page.locator('#answers button').nth(1).click()
  await page.locator('#answers .wrong').waitFor()
  await page.locator('#answers button').first().click()
  await button('Try listening').click()
  await button('Show transcript').click()
  await page.locator('#answers button').nth(2).click()
  await button('Exit lesson').click()
  await button('Study insights').click()
  await report.getByText('0 with help · 1 missed',{exact:true}).waitFor()
  await report.getByText('1 with help · 0 missed',{exact:true}).waitFor()
  await report.getByText(/Transcripts 1/).waitFor()
  for (const days of [90,180]) {
    await button(days+' days').click()
    await report.getByText(new RegExp('No delayed checks in the last '+days+' days')).waitFor()
    assert.equal(await button(days+' days').getAttribute('aria-pressed'),'true')
  }
  const tracks = report.getByRole('combobox',{name:'Track',exact:true})
  await tracks.selectOption('core')
  await report.getByText(/Complete a graded exercise/).waitFor()
  await tracks.selectOption('fandom')
  await report.getByRole('combobox',{name:'Episode'}).waitFor()
  await button('Practise this lesson').click()
  await report.waitFor({state:'hidden'})
  await page.locator('studio-practice #answers').waitFor()
  assert.equal(new URL(page.url()).searchParams.get('lesson'),'FB02')
}
