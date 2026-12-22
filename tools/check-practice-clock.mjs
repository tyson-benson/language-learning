import assert from 'node:assert/strict'

// Verify browser activation and the durable journal together. The sequence
// records the click that advanced the exercise, never an elapsed page timer.
export async function checkPracticeClock(page,base) {
  await page.bringToFront()
  await page.goto(base+'?lesson=B01-E01-S009')
  await page.locator('studio-player [data-control="practice"]').click()
  const badge = page.locator('studio-badge')
  const times = () => page.evaluate(async()=>{
    const {events} = await progressStore.syncSource()
    return events.filter(e=>e.type==='active').map(e=>[e.sessionId,e.durationMs])
  })
  const choose = index => badge.locator('[data-choice="'+index+'"]').click()
  await choose(0)
  assert.deepEqual(await times(),[])
  await choose(1)
  const intervals = await times()
  assert.equal(intervals.length,1)
  const [[session,duration]] = intervals
  assert.equal(session,'B01-E01-S009')
  assert.ok(duration>0 && duration<=60_000)
  await page.evaluate(()=>window.dispatchEvent(new Event('blur')))
  await badge.locator('[data-bd="next"]').click()
  assert.deepEqual(await times(),intervals)
  await page.reload()
  await page.locator('studio-learn #session-title').waitFor()
  assert.deepEqual(await times(),intervals)
}
