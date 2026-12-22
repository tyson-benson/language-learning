import assert from 'node:assert/strict'

const button = (host,name)=>host.getByRole('button',{name,exact:true})

async function downloads(page) {
  await button(page.locator('studio-learn'),'Downloads').click()
  const dialog = page.getByRole('dialog',{name:'Downloads',exact:true})
  await dialog.waitFor()
  return dialog
}

async function checkLibrary(page,dialog,removed) {
  // The dashboard catalogue and the saved release must expose the same
  // long-form recordings, even when two activities reuse a media folder.
  const expected = await page.evaluate(excluded=>[...CourseReader.audioLessons.values()]
    .filter(lesson=>!lesson.short && lesson.id!==excluded)
    .map(lesson=>['Open '+lesson.title, '/?travel=1&lesson='+lesson.id]),removed)
  const links = dialog.locator('ul[aria-label="Audio lessons"] a')
  assert.deepEqual(await links.evaluateAll(rows=>rows.map(link=>
    [link.getAttribute('aria-label'),link.getAttribute('href')])),expected)
  assert.equal(await dialog.getByText('Ready offline',{exact:true}).count(),expected.length)
}

async function install(page,setServerOffline) {
  const packs = await downloads(page)
  const all = button(packs,'Download all')
  await all.waitFor()
  assert.equal(await page.evaluate(async()=>!!await navigator.serviceWorker.getRegistration('/')),false,
    'Downloads must wait for the learner to opt in')
  const viewport = page.viewportSize()
  for (const width of [320,390,768,1280]) {
    await page.setViewportSize({width,height:740})
    const spill = await packs.evaluate(async dialog=>{
      await document.fonts.ready
      await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)))
      const box = dialog.getBoundingClientRect()
      return Math.max(dialog.scrollWidth-dialog.clientWidth,box.right-innerWidth,-box.left)
    })
    assert.ok(spill<=1,'Downloads overflows by '+spill+' at '+width)
  }
  await page.setViewportSize(viewport)

  if (setServerOffline) {
    // Hold the first recording at the loopback server so Pause cannot race
    // a fast install. Resume from a new document, after losing in-memory state.
    setServerOffline('pause')
    await Promise.all([page.waitForRequest(/\.mp3$/),all.click()])
    await button(packs,'Pause').click()
    setServerOffline(false)
    await button(packs,'Resume').waitFor()
    await page.reload()
    await downloads(page)
    await button(packs,'Resume').click()
  } else await all.click()
  const ready = packs.getByText('Ready offline',{exact:true})
  const failure = packs.getByRole('alert')
  await ready.or(failure).first().waitFor({timeout:setServerOffline ? 120_000 : 300_000})
  assert.deepEqual(await failure.allTextContents(),[],'Download all failed')
  await checkLibrary(page,packs)
  await packs.getByRole('link',{name:'Open Five vowels'}).waitFor()
  await button(packs,'Verify downloads').click()
  await packs.getByText('Downloads verified.',{exact:true}).waitFor({timeout:60_000})
  const shortcut = await packs.getByRole('link',{name:'Open offline library'}).getAttribute('href')
  assert.equal(shortcut,'/?travel=1')
  await page.waitForFunction(()=>navigator.serviceWorker.controller?.state==='activated')
  return new URL(shortcut,page.url()).href
}

async function playOffline(page) {
  const player = page.locator('studio-player .pod')
  await player.getByRole('heading',{name:'Meet Ren',exact:true}).waitFor()
  const pause = player.locator('[data-control="toggle"][aria-label="Pause"]')
  await player.locator('[data-chapter="1"]').click()
  await page.waitForFunction(()=>Number(document.querySelector('#pod-seek').value)>.2)
  await pause.click()
  await player.locator('.pod-transcript summary').click()
  await player.locator('[data-wg="english"]').click()
  await player.locator('[data-take="practice"]').click()
  await player.locator('[data-take="practice"][aria-pressed="true"]').waitFor()

  // A static position makes the short beat and matching bilingual words deterministic.
  await player.locator('#pod-seek').evaluate(slider=>{
    slider.value = '6.7'
    slider.dispatchEvent(new Event('input',{bubbles:true}))
  })
  await player.locator('[data-cue="2"][aria-current="true"]').waitFor()
  assert.equal(await player.locator('#pod-beats .sounding').innerText(),'レ')
  assert.equal(await player.locator('#pod-words .wg-spoken').innerText(),'レン')
  assert.equal(await player.locator('#pod-gloss .wg-spoken').innerText(),'Ren')
  await player.locator('.pod-art img[alt*="jacket badge"]').evaluate(img=>img.decode())

  // The slider reports a requested position immediately. Also require the media
  // clock to advance after a transcript jump, and check an actual partial read.
  await player.locator('[data-cue="3"]').click()
  await page.waitForFunction(()=>Number(document.querySelector('#pod-seek').value)>8.3)
  await pause.click()
  assert.ok(await player.locator('#pod-error').isHidden())
  const range = await page.evaluate(async()=>{
    const url = Learning.mediaURL('courses/ja/aobane/lessons/meet-ren/02-station-practice.mp3')
    const response = await fetch(url,{headers:{Range:'bytes=128-255'}})
    return [response.status,(await response.arrayBuffer()).byteLength]
  })
  assert.deepEqual(range,[206,128])
  await player.locator('[data-control="practice"]').click()
}

async function practiseAndReview(page) {
  const practice = page.locator('studio-practice studio-arrival [data-session="B01-01"]')
  await button(practice,'Try reading').click()
  await practice.locator('[data-option="1"]').click()
  await button(practice,'Try listening').click()
  const answer = practice.locator('[data-option="0"]')
  await practice.locator('[data-option="0"]:disabled').waitFor()
  await practice.locator('[data-ar="hear"]').click()
  // Only the clip's ended event can unlock this question without a transcript.
  await answer.click()
  await button(practice,'Practise speaking').click()
  await button(practice,'On my own').click()
  await button(practice,'Review expressions').click()
  const review = page.locator('studio-review')
  await button(review,'Reveal answer').click()
  assert.equal(await review.locator('#review-answer').innerText(),'こんにちは。レンです。')
  await review.getByRole('button',{name:/^Good/}).click()
  await review.getByText('All caught up',{exact:true}).waitFor()
}

async function journal(page) {
  return page.evaluate(async()=>{
    await progressStore.flush()
    const {events} = await progressStore.syncSource()
    const {arrivals,cards,history,meetRen} = JSON.parse(localStorage.getItem(progressStore.key))
    return {events,practice:arrivals['B01-01'],cards,history,meetRen}
  })
}

// Never intercept requests here. Closing the installing tab discards its media
// buffers. The loopback server also cuts off requests made by the worker itself.
export async function checkTravel(browser,engine,base,setServerOffline,mobile = engine==='webkit') {
  const context = await browser.newContext({serviceWorkers:'allow',reducedMotion:'reduce',
    viewport:mobile?{width:390,height:844}:{width:1220,height:900},hasTouch:mobile,isMobile:mobile})
  context.setDefaultTimeout(15_000)
  const errors = []
  context.on('weberror',error=>errors.push(error.error().message))
  try {
    const online = await context.newPage()
    await online.goto(base)
    const shortcut = await install(online,setServerOffline)
    await online.close()

    setServerOffline?.(true)
    await context.setOffline(true)
    const page = await context.newPage()
    const landing = await page.goto(shortcut)
    if (engine==='chromium') assert.ok(landing.fromServiceWorker(),'Offline launch bypassed the worker')
    await page.locator('studio-learn #session-title').waitFor()
    await page.evaluate(()=>progressStore.flush())
    const lesson = await page.goto(setServerOffline ? base+'?lesson=meet-ren' : shortcut+'&lesson=meet-ren')
    if (engine==='chromium') assert.ok(lesson.fromServiceWorker(),'Deep link bypassed the worker')
    await playOffline(page)
    await practiseAndReview(page)
    const saved = await journal(page)
    assert.equal(saved.practice.visits,1)
    assert.equal(saved.practice.listen,'First try')
    assert.equal(saved.meetRen.chapterId,'C02')
    assert.equal(saved.meetRen.delivery,'practice')
    assert.equal(saved.history,1)
    assert.deepEqual(saved.events.filter(event=>event.type==='attempt').map(event=>event.skillId),
      ['read','listen','speak'])
    assert.equal(saved.events.filter(event=>event.type==='complete').length,1)
    const grades = saved.events.filter(event=>event.type==='review')
    assert.deepEqual(grades.map(event=>[event.sessionId,event.cardId,event.grade]),[['B01-E01-S001','R001',2]])
    assert.deepEqual(saved.cards,{'intro-0-0':{stage:1,at:grades[0].dueAt}})

    setServerOffline?.(false)
    await context.setOffline(false)
    await page.goto(base)
    await page.locator('studio-learn #session-title').waitFor()
    assert.deepEqual(await journal(page),saved,'Reconnect changed or duplicated offline activity')
    const installed = await downloads(page)
    await button(installed,'Remove Meet Ren').click()
    await button(installed,'Confirm removal').click()
    await installed.getByText('Download removed.',{exact:true}).waitFor()
    await button(installed,'Download Meet Ren').waitFor()
    await button(installed,'Remove The badge mix-up').waitFor()

    // Other recordings remain usable offline after removing Meet Ren.
    await page.close()
    setServerOffline?.(true)
    await context.setOffline(true)
    const remaining = await context.newPage()
    await remaining.goto(shortcut)
    const library = await downloads(remaining)
    const open = library.getByRole('link',{name:'Open The badge mix-up'})
    await open.waitFor()
    await checkLibrary(remaining,library,'meet-ren')
    const vowels = await library.getByRole('link',{name:'Open Five vowels'}).getAttribute('href')
    assert.equal(vowels,'/?travel=1&lesson=five-vowels')
    assert.deepEqual(await journal(remaining),saved,'Removing a download changed guest progress')
    await open.click()
    const player = remaining.locator('studio-player .pod')
    await player.getByRole('heading',{name:'The badge mix-up',exact:true}).waitFor()
    await player.locator('[data-control="toggle"][aria-label="Play"]').click()
    await remaining.waitForFunction(()=>Number(document.querySelector('#pod-seek').value)>.2)
    await player.locator('[data-control="toggle"][aria-label="Pause"]').click()
    assert.ok(await player.locator('#pod-error').isHidden())
    await remaining.goto(new URL(vowels,base).href)
    await player.getByRole('heading',{name:'Five vowels',exact:true}).waitFor()
    assert.equal(await player.locator('[data-chapter]').count(),8)
    await player.locator('[data-replay="clear"]').click()
    await remaining.waitForFunction(()=>Number(document.querySelector('#pod-seek').value)>.2)
    await player.locator('[data-control="toggle"][aria-label="Pause"]').click()
    assert.ok(await player.locator('#pod-error').isHidden())
    await player.locator('[data-control="practice"]').click()
    await remaining.locator('studio-arrival [data-session="B01-02"] .ar-vowels').waitFor()
    if (setServerOffline) {
      // The transcript is shared, but a removed recording must not appear to play.
      await remaining.evaluate(()=>progressStore.flush())
      await remaining.goto(shortcut+'&lesson=meet-ren')
      await player.locator('[data-control="toggle"][aria-label="Play"]').click()
      await player.locator('#pod-error').filter({hasText:'Recording unavailable offline'}).waitFor()
      await player.locator('.pod-transcript summary').click()
      await player.locator('#pod-lines [data-cue="2"]').waitFor()
    }
    assert.deepEqual(errors,[])
    console.log(engine,mobile ? 'mobile' : 'desktop','Travel download, offline launch, audio, practice, review, reconnect and removal passed')
  } finally {
    setServerOffline?.(false)
    await context.close()
  }
}
