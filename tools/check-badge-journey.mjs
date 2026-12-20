import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'

const badgeLesson = {
  id:'B01-E01-S009',key:'B01-09',slug:'badge-mix-up',title:'The badge mix-up',track:'core'
}

// Start with no guest data. Drive the Angular controls and verify the portable
// backup after a reload, without depending on controller globals or storage keys.
export async function checkBadgeJourney(browser,engine,base,staged,lesson=badgeLesson) {
  const page = await browser.newPage({reducedMotion:'reduce',acceptDownloads:true})
  const errors = []
  page.on('pageerror',error=>errors.push(error.message))
  page.setDefaultTimeout(9000)
  const {id:session,key=session,slug,title,track} = lesson
  const player = page.locator('studio-player')
  const badge = page.locator('studio-badge')
  const action = name=>badge.locator('[data-bd="'+name+'"]').click()
  const review = page.locator('studio-review')
  const pause = ()=>player.locator('[data-control="toggle"][aria-label="Pause"]').click()
  const position = async()=>Number(await player.locator('#pod-seek').inputValue())
  try {
    if (staged) await page.route(staged.url,staged.handle)
    await page.goto(base+'?lesson='+session)
    assert.equal(await player.locator('h1').innerText(),title)
    await player.locator('[data-chapter="1"]').click()
    await pause()
    await player.locator('[data-take="practice"]').click()
    await player.locator('.pod-transcript summary').click()
    // In the slow recording Emi's cue starts at 6.499 s. Wait for the audio
    // clock to advance past that jump before pausing and leaving the player.
    await player.locator('#pod-lines [data-cue="2"]').click()
    await page.waitForFunction(()=>Number(document.querySelector('#pod-seek').value)>6.65)
    await pause()
    await player.locator('#pod-lines [data-cue="2"][aria-current="true"]').waitFor()
    const paused = await position()
    await player.locator('[data-control="practice"]').click()

    assert.equal(await badge.locator('h1').innerText(),title)
    assert.equal(new URL(page.url()).hash,'#'+track)
    for (const [step,answer] of [1,2,0,2,0,1,2].entries()) {
      if (step>=3) await action('text')
      await badge.locator('[data-choice="'+answer+'"]').click()
      await action('next')
    }
    // Leave A008 between turns. Learn must offer the pending practice before
    // the audio bookmark, retaining the first turn's transcript disclosure.
    await action('text')
    await action('reply')
    const turn = badge.locator('.lesson > .label').filter({hasText:/Turn 2\/2/i})
    await turn.waitFor()
    await page.reload()
    const learn = page.locator('studio-learn')
    assert.equal(await learn.locator('#session-title').innerText(),title)
    assert.equal(new URL(page.url()).hash,'#'+track)
    await learn.locator('.feature').getByRole('button',{name:'Resume practice'}).click()
    await turn.waitFor()
    assert.equal(await badge.locator('.lesson h2').innerText(),'At the counter')
    await action('play')
    await badge.locator('#bd-audio').filter({hasText:'Your turn.'}).waitFor()
    await action('check')
    await badge.getByText('How did you do?').waitFor()
    assert.equal(await badge.locator('[data-bd="independent"]').count(),0)
    await action('supported')
    for (let i=0;i<3;i++) {
      await action('text')
      await action('reply')
      await action('text')
      await action('check')
      await action('supported')
    }
    for (let i=0;i<4;i++) {
      await action('check')
      await action('independent')
    }
    await badge.locator('.ar-summary').waitFor()
    assert.deepEqual(await badge.locator('.ar-summary dd').allTextContents(),
      ['First try','Transcript used','With help','On my own'])
    if (lesson.checkNext) {
      await lesson.checkNext(page)
      await page.locator('[data-page="review"]').click()
    } else await badge.getByRole('button',{name:'Review expressions'}).click()
    await review.getByText('2 due',{exact:true}).waitFor()
    await review.getByRole('button',{name:'Reveal answer'}).click()
    assert.equal(await review.locator('#review-answer').innerText(),'こんにちは。はるです。')
    const gradedAt = Date.now()
    await page.clock.setFixedTime(gradedAt)
    await review.getByRole('button',{name:/^Good/}).click()
    await review.getByText('1 due',{exact:true}).waitFor()
    await page.reload()
    await learn.getByText('1 due for review',{exact:true}).waitFor()

    const download = page.waitForEvent('download')
    await learn.getByRole('button',{name:'Download progress'}).click()
    const {state} = JSON.parse(await readFile(await (await download).path(),'utf8'))
    assert.equal(state.history,1)
    assert.equal(state.progressIds.arrivals[key],session)
    assert.equal(state.arrivals[key].visits,1)
    const cards = Object.entries(state.progressIds.cards)
      .filter(([, [owner]])=>owner===session).map(([slot,[,id]])=>[id,state.cards[slot]])
    assert.deepEqual(Object.fromEntries(cards),{
      R001:{stage:1,at:gradedAt+86400000},R002:{stage:0,at:0}
    })
    const mark = state.audioLessons[slug]
    assert.equal(state.progressIds.audio[slug],session)
    assert.deepEqual([mark.chapterId,mark.cueId,mark.delivery],['C02','Q003','practice'])
    assert.ok(mark.cueOffset>0 && Math.abs(mark.position-paused)<.01)

    await page.goto(base+'?lesson='+slug)
    await player.locator('[data-control="toggle"][aria-label="Play"]').waitFor()
    await player.locator('[data-take="practice"][aria-pressed="true"]').waitFor()
    await player.locator('[data-chapter="1"][aria-current="step"]').waitFor()
    assert.equal(await position(),paused)
    assert.deepEqual(errors,[])
    console.log(engine,session,'transcript seek, turn resume, review due date and portable backup passed')
  } finally {
    await page.close()
  }
}
