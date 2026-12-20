import assert from 'node:assert/strict'

export async function checkMobile(browser,engine,base,serveMedia) {
  const page = await browser.newPage({
    viewport:{width:390,height:844}, isMobile:true, hasTouch:true, reducedMotion:'reduce'
  })
  const errors = []
  page.on('pageerror',err=>errors.push(err.message))
  page.setDefaultTimeout(9000)
  const play = page.locator('studio-player [data-control="toggle"][aria-label="Play"]')
  const pause = page.locator('studio-player [data-control="toggle"][aria-label="Pause"]')
  const position = async()=>Number(await page.locator('#pod-seek').inputValue())
  const advance = from=>page.waitForFunction(start=>Number(document.querySelector('#pod-seek').value)>start+.2,from)
  const checkWidth = async()=>{
    const {width} = page.viewportSize()
    assert.ok(await page.evaluate(w=>document.documentElement.scrollWidth<=w,width),'overflow at '+width)
  }

  try {
    if (serveMedia) await page.route(serveMedia.url,serveMedia.handle)
    await page.goto(base+'?lesson=meet-ren')
    await play.waitFor()
    await checkWidth()
    await play.tap()
    await advance(0)

    // Opening a reference interrupts the lesson. Returning should restore
    // both the original control's focus and playback from the same chapter.
    const kana = page.locator('header [aria-label="Kana charts"]')
    await kana.tap()
    await page.locator('studio-shelf .fd-kana.basic').waitFor()
    await play.waitFor()
    const interrupted = await position()
    const resume = page.locator('#fd-return')
    assert.match(await resume.innerText(),/Resume/)
    await resume.tap()
    assert.ok(await kana.evaluate(el=>el===document.activeElement))
    await advance(interrupted)
    await pause.tap()
    await play.waitFor()

    await page.locator('.pod-transcript summary').tap()
    const cue = '#pod-lines[studioTranscript] [data-cue="5"]'
    await page.locator(cue).tap()
    await page.locator(cue+'[aria-current="true"]').waitFor()
    await advance(await position())
    await pause.tap()
    await play.waitFor()
    assert.ok(await page.locator('#pod-error').isHidden())

    const paused = await position()
    await page.setViewportSize({width:844,height:390})
    await checkWidth()
    assert.equal(await position(),paused)
    await page.reload()
    await play.waitFor()
    assert.ok(Math.abs(await position()-paused)<.05,'restore the paused bookmark')
    await page.locator('[data-control="back"]').tap()
    await page.locator('studio-learn #session-title').waitFor()
    assert.equal(new URL(page.url()).searchParams.has('lesson'),false)
    assert.deepEqual(errors,[])
    console.log(engine,'emulated phone touch playback, interruption, transcript seek and bookmark passed')
  } finally {
    await page.close()
  }
}

// Only substitute the microphone input. The native recorder encodes the tone,
// which feeds a MediaStream directly without connecting to the speakers.
function installTone() {
  const tone = window.testTone = {sizes:new Map(), revoked:new Set()}
  const devices = tone.devices = {
    async getUserMedia({audio}) {
      if (!audio) throw Error('Expected an audio request')
      const context = tone.context = new AudioContext()
      const oscillator = tone.oscillator = context.createOscillator()
      const gain = context.createGain()
      gain.gain.value = .1
      const destination = context.createMediaStreamDestination()
      oscillator.connect(gain).connect(destination)
      tone.track = destination.stream.getAudioTracks()[0]
      oscillator.start()
      await context.resume()
      return destination.stream
    }
  }
  Object.defineProperty(navigator,'mediaDevices',{value:devices})
  const create = URL.createObjectURL.bind(URL)
  const revoke = URL.revokeObjectURL.bind(URL)
  URL.createObjectURL = blob=>{
    const url = create(blob)
    tone.sizes.set(url,blob.size)
    return url
  }
  URL.revokeObjectURL = url=>{
    revoke(url)
    tone.revoked.add(url)
  }
}

export async function checkNativeRecording(browser,engine,base,serveMedia) {
  const page = await browser.newPage({
    viewport:{width:390,height:844}, isMobile:true, hasTouch:true, reducedMotion:'reduce'
  })
  const errors = []
  page.on('pageerror',err=>errors.push(err.message))
  page.setDefaultTimeout(9000)
  const pilot = page.locator('studio-practice studio-pilot')
  const button = name=>pilot.getByRole('button',{name,exact:true})
  try {
    await page.addInitScript(installTone)
    if (serveMedia) await page.route(serveMedia.url,serveMedia.handle)
    await page.goto(base+'?lesson=FB02')
    await button('Try reading').tap()
    await pilot.locator('#answers button:first-child').tap()
    await button('Try listening').tap()
    await pilot.locator('#answers button:nth-child(3)').tap()
    await button('Practise speaking').tap()
    assert.ok(await page.evaluate(()=>navigator.mediaDevices===testTone.devices),'synthetic input installed')
    const native = await page.evaluate(()=>typeof MediaRecorder==='function')
    if (!native) {
      // Playwright's Linux WebKit build lacks MediaRecorder. The learner
      // should still be able to finish both turns without requesting input.
      assert.equal(engine,'webkit','Chromium must exercise the native recorder')
      await button('Record myself').tap()
      await pilot.locator('#clip [role=status]').filter({hasText:'Microphone unavailable'}).waitFor()
      assert.equal(await page.evaluate(()=>testTone.context),undefined)
      assert.equal(await pilot.locator('#clip audio').count(),0)
      await button('See one possible answer').tap()
      await button('Listen to the model').waitFor()
      await button('Hear the reply').tap()
      await button('Compare and self-assess').tap()
      await button('With help').tap()
      await button('Review expressions').waitFor()
      assert.deepEqual(errors,[])
      console.log(engine,'no native MediaRecorder, speaking fallback and completion passed')
      return
    }
    await button('Record myself').tap()
    const stop = button('Stop recording')
    await stop.waitFor()
    const start = await page.evaluate(()=>testTone.context.currentTime)
    await page.waitForFunction(t=>testTone.context.currentTime>=t+1,start)
    await stop.tap()

    const clip = pilot.locator('#clip audio[controls]')
    await clip.waitFor()
    const src = await clip.getAttribute('src')
    assert.match(src,/^blob:/)
    assert.ok(await page.evaluate(url=>testTone.sizes.get(url)>0,src),'empty native recording')
    assert.equal(await page.evaluate(url=>testTone.revoked.has(url),src),false)
    assert.equal(await page.evaluate(()=>testTone.track.readyState),'ended')
    await page.evaluate(()=>{
      testTone.oscillator.stop()
      return testTone.context.close()
    })
    await clip.evaluate(audio=>{
      audio.muted = true
      audio.play().catch(err=>{testTone.playError = err.message})
    })
    await page.waitForFunction(()=>testTone.playError || document.querySelector('#clip audio').currentTime>.05)
    assert.equal(await page.evaluate(()=>testTone.playError),undefined,'muted playback failed')
    await button('Previous step').tap()
    await pilot.locator('#answers').waitFor()
    assert.ok(await page.evaluate(url=>testTone.revoked.has(url),src),'recording URL was not revoked')
    assert.deepEqual(errors,[])
    console.log(engine,'emulated phone native recording, muted playback and cleanup passed')
  } finally {
    await page.close()
  }
}
