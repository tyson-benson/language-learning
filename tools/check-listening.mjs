import assert from 'node:assert/strict'

// Cross-check real playback against the guest journal and the report. The
// transcript follows the media clock, so a stalled recording cannot pass.
export async function checkListening(page,base) {
  const player = page.locator('studio-player')
  const button = name => page.getByRole('button',{name,exact:true})
  const journal = () => page.evaluate(async()=>{
    await progressStore.flush()
    return (await progressStore.syncSource()).events
  })
  const listens = events => events.filter(e=>e.type==='listen')
  async function hearGreeting() {
    await player.locator('#pod-lines [data-cue][aria-current="true"]:not([data-cue="0"])').waitFor({state:'attached'})
    await player.locator('[data-control="toggle"][aria-label="Pause"]').click()
    await player.locator('[data-control="toggle"][aria-label="Play"]').waitFor()
    return listens(await journal())
  }

  await page.bringToFront()
  await page.goto(base+'?lesson=meet-ren')
  await player.locator('[data-chapter="1"]').click()
  const natural = await hearGreeting()
  assert.ok(natural.some(e=>e.sessionId==='B01-E01-S001' && e.chapterId==='C02' &&
    e.cueId==='Q001' && e.delivery==='natural' && !e.replay),'Emi’s first greeting should count once')

  // Changing pace and seeking while paused should only move the bookmark.
  await player.locator('[data-take="clear"]').click()
  await player.locator('#pod-seek').press('End')
  const paused = await journal()
  assert.ok(paused.some(e=>e.type==='checkpoint' && e.chapterId==='C02' && e.cueId==='Q006' && e.delivery==='clear'))
  assert.deepEqual(listens(paused),natural)

  await player.locator('[data-take="practice"]').click()
  await player.locator('.pod-transcript summary').click()
  await player.locator('#pod-lines [data-cue="0"]').click()
  const heard = await hearGreeting()
  assert.deepEqual(heard.filter(e=>e.sessionId==='B01-E01-S001' && e.chapterId==='C02' && e.cueId==='Q001')
    .map(e=>[e.delivery,e.replay]),[['natural',false],['practice',true]])

  await player.locator('[data-control="practice"]').click()
  const practice = page.locator('studio-arrival [data-session="B01-01"]')
  await button('Try reading').click()
  await practice.locator('#ar-answers button').filter({hasText:'レン'}).click()
  await button('Try listening').click()
  await practice.locator('[data-ar="hear"]').click()
  await practice.locator('#ar-answers button').filter({hasText:'His name is Ren.'}).click()
  await button('Practise speaking').click()
  await button('On my own').click()
  await practice.locator('.ar-summary').waitFor()
  assert.deepEqual(await practice.locator('.ar-summary dd').allTextContents(),['First try','First try','On my own'])
  await button('All sessions').click()
  await button('All lessons').click()
  await button('Study insights').click()

  // Another line can play before Pause on a slow device. Match the actual
  // journal totals, keeping the Clear bookmark out of the listening counts.
  const report = page.locator('studio-insights')
  const listening = report.locator('.listening')
  const count = pace => heard.filter(e=>e.delivery===pace).length
  const replays = heard.filter(e=>e.replay).length
  assert.equal(await listening.locator('p').first().innerText(),
    heard.length+' lines played · '+(heard.length-replays)+' new · '+replays+(replays===1?' replay':' replays'))
  assert.deepEqual(await listening.locator('.pace span').allTextContents(),
    ['Natural '+count('natural'),'Clear 0','Sound it out '+count('practice')])

  const milestones = report.locator('.milestones li')
  const recognition = milestones.filter({hasText:'I can pick out Ren’s name in his introduction.'})
  const speaking = milestones.filter({hasText:'I can say hello and give my name.'})
  assert.match(await recognition.innerText(),/First try without help/)
  assert.match(await speaking.innerText(),/Self-rated without help/)
  const reference = speaking.getByRole('link',{name:/Related JF Can-do · A1 · #102/})
  assert.equal(new URL(await reference.getAttribute('href')).origin,'https://www.jpf.go.jp')
}
