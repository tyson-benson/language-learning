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

export async function checkInstallPrompt(page,dialog) {
  // Only the outer document gets the event, including during account study.
  await page.evaluate(()=>{
    const event = new Event('beforeinstallprompt',{cancelable:true})
    event.prompt = async()=>window.dispatchEvent(new Event('appinstalled'))
    window.dispatchEvent(event)
  })
  await button(dialog,'Install Aobane').click()
  await dialog.getByText(/Aobane installed/).waitFor()
  assert.equal(await button(dialog,'Install Aobane').count(),0)
}

export async function checkAppShell(page,mode) {
  const link = page.locator('link[rel=manifest]')
  assert.equal(await link.getAttribute('href'),'pwa/manifest.webmanifest')
  const details = await page.evaluate(async()=>{
    const response = await fetch(document.querySelector('link[rel=manifest]').href)
    const {id,start_url,scope,display,icons} = await response.json()
    const sizes = await Promise.all([...icons,{src:'apple-touch-icon.png'}].map(async icon=>{
      const image = new Image()
      image.src = new URL(icon.src,response.url).href
      await image.decode()
      return [image.naturalWidth,image.naturalHeight,icon.purpose || 'any']
    }))
    return {id,start_url,scope,display,sizes,type:response.headers.get('Content-Type').split(';')[0]}
  })
  assert.deepEqual(details,{id:'/',start_url:'/',scope:'/',display:'standalone',
    sizes:[[192,192,'any'],[512,512,'any'],[512,512,'maskable'],[180,180,'any']],type:'application/manifest+json'})
  const cacheName = 'aobane-shell-v1-'+mode
  // The worker can claim the page before the final verified cache write.
  // Await the actual response instead of polling a promise as a boolean.
  const assets = await page.evaluate(async cacheName=>{
    const limit = Date.now()+90_000
    while (Date.now()<limit) {
      const saved = await caches.match('/.aobane-shell/current',{cacheName})
      if (saved && navigator.serviceWorker.controller?.state==='activated') return saved.json()
      await new Promise(resolve=>setTimeout(resolve,100))
    }
    throw Error('Startup cache incomplete. Worker '+navigator.serviceWorker.controller?.state+
      ', cached files '+(await (await caches.open(cacheName)).keys()).length)
  },cacheName)
  assert.equal(assets.some(file=>file.path==='account-study.html'),mode==='account')
  assert.ok(assets.some(file=>file.path==='index.html'))
  assert.ok(assets.some(file=>file.path.endsWith('/packages/B01-E01-S001.js')))
  console.log(mode,'startup cache',assets.length,'files,',assets.reduce((size,file)=>size+file.bytes,0),'bytes')
  assert.ok(!assets.some(file=>file.url!==file.path || /\.(mp3|webp)$|profile-redirect|api\//.test(file.path)))
  assert.equal(await page.evaluate(()=>caches.has('aobane-travel-v1')),false)
}

async function install(page,setServerOffline) {
  // Only the isolated, local browser simulates a nearly full device.
  if (setServerOffline) await page.evaluate(()=>{
    Object.defineProperty(navigator,'storage',{value:{estimate:async()=>({usage:10,quota:10})},configurable:true})
  })
  const packs = await downloads(page)
  const all = button(packs,'Download all')
  await all.waitFor()
  if (setServerOffline) {
    assert.ok(await all.isDisabled())
    assert.ok(await button(packs,'Download Meet Ren').isDisabled())
    await packs.getByRole('alert').filter({hasText:'Not enough storage'}).waitFor()
    await page.evaluate(()=>delete navigator.storage)
    await button(packs,'Check storage again').click()
    await packs.locator('.summary button:enabled').waitFor()
  }
  assert.equal(await page.evaluate(()=>caches.has('aobane-travel-v1')),false,
    'Lesson downloads must wait for the learner to opt in')
  if (setServerOffline) await checkInstallPrompt(page,packs)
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

  const ready = packs.getByText('Ready offline',{exact:true})
  const failure = packs.getByRole('alert')
  const expected = await packs.locator('ul[aria-label="Audio lessons"] li').count()
  if (setServerOffline) {
    const select = packs.getByRole('combobox',{name:'Download selection'})
    const options = await select.locator('option').allTextContents()
    for (const level of ['Episode','Module','Story arc']) assert.ok(options.some(text=>text.startsWith(level+' · ')))
    const episode = options.findIndex(text=>text.startsWith('Episode · B01-E01 · '))
    assert.ok(episode>0)
    const count = await page.evaluate(()=>[...CourseReader.audioLessons.values()].filter(lesson=>
      !lesson.short && CourseReader.sessions.get(lesson.sessionId).episodeId==='B01-E01').length)
    await select.selectOption({index:episode})
    await packs.getByText(count+' lessons to add',{exact:true}).waitFor()
    // Hold the first recording at the loopback server so Pause cannot race
    // a fast install. Resume from a new document, after losing in-memory state.
    setServerOffline('pause')
    await Promise.all([page.waitForRequest(/\.mp3$/),button(packs,'Download set').click()])
    await button(packs,'Pause').click()
    setServerOffline(false)
    await button(packs,'Resume').waitFor()
    await page.reload()
    await downloads(page)
    await button(packs,'Resume').click()
    await ready.first().or(failure).first().waitFor({timeout:120_000})
    assert.deepEqual(await failure.allTextContents(),[],'Episode download failed')
    assert.equal(await ready.count(),count)
    assert.ok(!(await select.locator('option').allTextContents()).includes(options[episode]))
  }
  await all.click()
  await ready.nth(expected-1).or(failure).first().waitFor({timeout:setServerOffline ? 120_000 : 300_000})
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

async function recoverDownloads(page,shortcut,offline) {
  // Make the local edition one catalogue change older. Leave file hashes
  // intact so the update must reuse the shared media already on disk.
  await page.evaluate(async()=>{
    const cache = await caches.open('aobane-travel-v1')
    const key = '/.aobane-travel/v1/current'
    const current = await (await cache.match(key)).json()
    const {lessons,assets} = current.manifest
    // An older, now retired lesson reused an existing recording. Retiring
    // the extra copy must preserve the original file under its other name.
    const sample = assets.find(asset=>asset.path.endsWith('.mp3'))
    const path = 'courses/ja/aobane/lessons/previous/intro.mp3'
    lessons.push({id:'previous',title:'Previous story',path:'lessons/previous/'})
    assets.push({...sample,group:'previous',path,url:path})
    current.packs.push('previous')
    lessons[0].title += ' (previous edition)'
    const bytes = new TextEncoder().encode(JSON.stringify([lessons,assets]))
    const hash = await crypto.subtle.digest('SHA-256',bytes)
    current.manifest.revision = Array.from(new Uint8Array(hash),n=>n.toString(16).padStart(2,'0')).join('')
    await cache.put(key,Response.json(current))
  })
  const dialog = await downloads(page)
  await dialog.getByRole('alert').filter({hasText:'Some downloads are no longer published'}).waitFor()
  assert.equal(await button(dialog,'Update').count(),0)
  const retired = button(dialog,'Remove Previous story')
  await retired.click()
  await dialog.getByRole('alert').filter({hasText:'retired lessons'}).waitFor()
  await button(dialog,'Cancel').click()
  await dialog.getByRole('link',{name:'Open Previous story'}).waitFor()
  await retired.click()
  await button(dialog,'Confirm removal').click()
  await dialog.getByText('Download removed.',{exact:true}).waitFor()
  await dialog.getByText('No additional lesson data',{exact:true}).waitFor()
  assert.equal(await retired.count(),0)
  await button(dialog,'Update').click()
  await dialog.getByText('Download complete.',{exact:true}).waitFor({timeout:120_000})
  await checkLibrary(page,dialog)
  await button(dialog,'Close').click()
  // Evict one shared dependency in the temporary profile. Cold launch
  // should offer recovery instead of loading a broken or mixed release.
  assert.ok(await page.evaluate(async()=>{
    const cache = await caches.open('aobane-travel-v1')
    const key = '/.aobane-travel/v1/'
    const {manifest} = await (await cache.match(key+'current')).json()
    const asset = manifest.assets.find(file=>file.path==='catalog.js')
    return cache.delete(key+'files/'+asset.sha256)
  }))
  await offline(true)
  const cold = await page.context().newPage()
  try {
    const response = await cold.goto(shortcut)
    assert.equal(response.status(),503)
    await cold.getByText(/Reconnect, open Downloads/).waitFor()
  } finally {
    await cold.close()
    await offline(false)
  }
  await downloads(page)
  await button(dialog,'Repair').waitFor()
  assert.equal(await dialog.getByText('Ready offline',{exact:true}).count(),0)
  await button(dialog,'Repair').click()
  await dialog.getByText('Download complete.',{exact:true}).waitFor({timeout:120_000})
  await checkLibrary(page,dialog)
  await button(dialog,'Close').click()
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

export async function practiseAndReview(page) {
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
  const options = {serviceWorkers:'allow',reducedMotion:'reduce',
    viewport:mobile?{width:390,height:844}:{width:1220,height:900},hasTouch:mobile,isMobile:mobile}
  // WebKit needs a persistent data store for offline workers. The empty
  // directory name creates a temporary profile, discarded when closed.
  const context = engine==='webkit' && setServerOffline
    ? await browser.launchPersistentContext('',{...options,executablePath:process.env.WEBKIT_PATH})
    : await browser.newContext(options)
  context.setDefaultTimeout(15_000)
  const errors = []
  context.on('weberror',error=>errors.push(error.error().message))
  try {
    const online = context.pages()[0] ?? await context.newPage()
    await online.goto(base)
    await checkAppShell(online,'guest')
    if (setServerOffline) {
      const cold = await context.newPage()
      setServerOffline(true)
      try {
        const response = await cold.goto(base)
        assert.ok(response.ok())
        if (engine==='chromium') assert.ok(response.fromServiceWorker())
        await cold.locator('studio-learn #session-title').waitFor()
        const dialog = await downloads(cold)
        await dialog.getByRole('alert').waitFor()
        assert.equal(await button(dialog,'Remove all').count(),0)
        assert.equal(await dialog.getByText('Ready offline',{exact:true}).count(),0)
      } finally {
        setServerOffline(false)
        await cold.close()
      }
    }
    const shortcut = await install(online,setServerOffline)
    // The WebKit network override can reject the navigation itself. Kill
    // the loopback connection for both the page and worker, even when
    // the OS reports connectivity. The public smoke test has no loopback.
    async function offline(value) {
      setServerOffline?.(value)
      if (engine !== 'webkit' || !setServerOffline) await context.setOffline(value)
    }
    // Keep a blank tab alive so a persistent browser survives the last
    // course tab closing. It has no access to scripts or media from the app.
    const page = await context.newPage()
    await online.close()
    await offline(true)
    const landing = await page.goto(shortcut)
    if (engine==='chromium') assert.ok(landing.fromServiceWorker(),'Offline launch bypassed the worker')
    await page.locator('studio-learn #session-title').waitFor()
    if (setServerOffline) {
      // The manifest is never served from the saved edition.
      assert.equal(await page.evaluate(async()=>{
        try { return (await fetch('/travel.json',{cache:'no-store'})).ok }
        catch { return false }
      }),false,'The test origin is still reachable')
    }
    await page.evaluate(()=>progressStore.flush())
    const lesson = await page.goto(setServerOffline && engine==='chromium' ? base+'?lesson=meet-ren' : shortcut+'&lesson=meet-ren')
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

    await offline(false)
    await page.goto(base)
    await page.locator('studio-learn #session-title').waitFor()
    assert.deepEqual(await journal(page),saved,'Reconnect changed or duplicated offline activity')
    if (setServerOffline) {
      await recoverDownloads(page,shortcut,offline)
      assert.deepEqual(await journal(page),saved,'Updating or repairing downloads changed guest progress')
    }
    const installed = await downloads(page)
    await button(installed,'Remove Meet Ren').click()
    await button(installed,'Confirm removal').click()
    await installed.getByText('Download removed.',{exact:true}).waitFor()
    await button(installed,'Download Meet Ren').waitFor()
    await button(installed,'Remove The badge mix-up').waitFor()

    // Other recordings remain usable offline after removing Meet Ren.
    const remaining = await context.newPage()
    await page.close()
    await offline(true)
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
