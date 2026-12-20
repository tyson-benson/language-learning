import assert from 'node:assert/strict'

// Keep permission under test control. Use a 100 ms silent, mono 8 kHz WAV
// so the browser can load the exercise's real blob URL and native player.
function installMicrophone() {
  const header = Uint8Array.from(atob('UklGRmQGAABXQVZFZm10IBAAAAABAAEAQB8AAIA+AAACABAAZGF0YUAGAAA='),c=>c.charCodeAt(0))
  const mic = window.testMic = {starts:0, tracks:[], pending:[], created:[], revoked:[]}
  const create = URL.createObjectURL.bind(URL)
  URL.createObjectURL = blob=>{
    const url = create(blob)
    if (blob.type==='audio/wav') mic.created.push(url)
    return url
  }
  const revoke = URL.revokeObjectURL.bind(URL)
  URL.revokeObjectURL = url=>{
    mic.revoked.push(url)
    revoke(url)
  }
  const mediaDevices = {
    getUserMedia({audio}) {
      if (!audio) throw Error('Unexpected microphone request')
      return new Promise((resolve,reject)=>{
        mic.pending.push({
          deny(){ reject(new DOMException('Denied','NotAllowedError')) },
          grant(){
            const track = {stopped:false,stop(){this.stopped=true}}
            mic.tracks.push(track)
            resolve({getTracks:()=>[track]})
          }
        })
      })
    }
  }
  class Recorder {
    mimeType = 'audio/wav'
    state = 'inactive'
    start() {
      mic.starts++
      mic.recorder = this
      this.state = 'recording'
    }
    stop() {
      this.state = 'inactive'
      // A recorder error can still be followed by a final data chunk and stop.
      mic.flushing = true
      setTimeout(()=>{
        if (this.failed) this.onerror?.({error:new DOMException('Lost input','UnknownError')})
        this.ondataavailable?.({data:this.empty ? new Blob() : new Blob([header,new Uint8Array(1600)])})
        this.onstop?.()
        mic.flushing = false
      },0)
    }
  }
  Object.defineProperty(navigator,'mediaDevices',{value:mediaDevices})
  Object.defineProperty(window,'MediaRecorder',{value:Recorder})
}

export async function checkRecording(browser,engine,base,serveMedia) {
  await Promise.all(['classic','dashboard'].map(async view=>{
    const page = await browser.newPage({reducedMotion:'reduce'})
    const errors = []
    page.on('pageerror',err=>errors.push(err.message))
    page.setDefaultTimeout(9000)
    const click = name=>page.getByRole('button',{name,exact:true}).click()
    const pilot = page.locator(view==='classic' ? 'main' : 'studio-practice studio-pilot')
    const record = pilot.locator('#record')
    const clip = pilot.locator('#clip audio[controls]')
    const status = pilot.locator('#clip [role=status]')
    const grant = ()=>page.evaluate(()=>testMic.pending.pop().grant())
    const revoked = url=>page.evaluate(src=>testMic.revoked.includes(src),url)
    const starts = ()=>page.evaluate(()=>testMic.starts)
    async function request() {
      await record.click()
      await pilot.locator('#record:disabled').waitFor()
    }
    async function start() {
      await request()
      await grant()
      await pilot.getByRole('button',{name:'Stop recording'}).waitFor()
    }
    async function released() {
      await page.waitForFunction(()=>!testMic.flushing)
      assert.ok(await page.evaluate(()=>testMic.tracks.every(track=>track.stopped)),view+' leaked a microphone track')
      assert.equal(await page.evaluate(()=>testMic.recorder?.state),'inactive')
    }
    async function capture(finish) {
      await start()
      await finish()
      await pilot.getByRole('button',{name:'Record again'}).waitFor()
      await clip.waitFor()
      await page.waitForFunction(()=>document.querySelector('#clip audio')?.readyState>=1)
      const src = await clip.getAttribute('src')
      assert.match(src,/^blob:/)
      assert.ok(!await revoked(src))
      await released()
      return src
    }
    async function preserved(src,message) {
      if (message) await status.filter({hasText:message}).waitFor()
      await released()
      await pilot.getByRole('button',{name:'Record again'}).waitFor()
      assert.ok(await record.isEnabled())
      assert.equal(await clip.getAttribute('src'),src)
      assert.ok(!await revoked(src))
    }
    try {
      await page.clock.install()
      await page.addInitScript(installMicrophone)
      if (serveMedia) await page.route(serveMedia.url,serveMedia.handle)
      await page.goto(base+'?view='+view+'&lesson=FB02')
      await pilot.locator('.lessonbar').waitFor()
      await click('Try reading')
      await pilot.locator('#answers button:first-child').click()
      await click('Try listening')
      const speaking = async()=>{
        await pilot.locator('#answers button:nth-child(3)').click()
        await click('Practise speaking')
        await record.waitFor()
      }
      await speaking()
      for (const selector of ['#record[studioRecord]','#clip[studioClip]']) {
        assert.equal(await pilot.locator(selector).count(),view==='classic'?0:1,selector+' in '+view)
      }
      const first = await capture(()=>click('Stop recording'))

      // Keep the last usable take through failed retries and their final events.
      await request()
      await page.evaluate(()=>testMic.pending.pop().deny())
      await preserved(first,'Microphone unavailable')

      await start()
      await page.evaluate(()=>{testMic.recorder.empty=true})
      await click('Stop recording')
      await preserved(first,'No audio')

      await start()
      await page.evaluate(()=>{
        testMic.recorder.failed=true
        testMic.recorder.stop()
      })
      await preserved(first,'Microphone unavailable')

      // There is no step change to invalidate these pending permission requests.
      await click('See one possible answer')
      for (const interrupt of ['model','dialog']) {
        const before = await starts()
        await request()
        if (interrupt==='model') await click('Listen to the model')
        else {
          await page.locator('#sound').click()
          await page.locator('#modal[open]').waitFor()
          await page.keyboard.press('Escape')
          await page.locator('#modal').waitFor({state:'hidden'})
        }
        await grant()
        assert.equal(await starts(),before,view+' started recording after '+interrupt)
        await preserved(first)
      }

      // The reply ends an active first turn and keeps the audio already captured.
      const second = await capture(()=>click('Hear the reply'))
      assert.notEqual(first,second)
      assert.ok(await revoked(first))
      const timed = await capture(()=>page.clock.fastForward(45000))
      assert.notEqual(second,timed)
      assert.ok(await revoked(second))
      await click('Previous step')
      await pilot.locator('#answers').waitFor()
      assert.ok(await revoked(timed))

      // Denial of a previous request must not stop a newer recording.
      await speaking()
      await request()
      await click('Previous step')
      await speaking()
      await start()
      await page.evaluate(()=>testMic.pending.shift().deny())
      assert.equal(await page.evaluate(()=>testMic.tracks.at(-1).stopped),false,
        'An old permission denial stopped the active recording in '+view)
      await click('Previous step')
      await released()

      // Granting permission after leaving must release the track immediately.
      await speaking()
      const before = await starts()
      await request()
      await click('Exit lesson')
      await record.waitFor({state:'detached'})
      await grant()
      await released()
      assert.equal(await starts(),before)
      assert.equal(await page.locator('#clip audio').count(),0)
      assert.deepEqual(await page.evaluate(()=>testMic.created),[first,second,timed])
      assert.equal(await page.evaluate(()=>testMic.pending.length),0)
      assert.deepEqual(errors,[])
    } finally {
      await page.close()
    }
  }))
  console.log(engine,'simulated practice recording, retry, time limit, interruptions and cleanup passed')
}
