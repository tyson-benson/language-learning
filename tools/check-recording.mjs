import assert from 'node:assert/strict'

// Keep permission under test control. Use a 100 ms silent, mono 8 kHz WAV
// so the browser can load the exercise's real blob URL and native player.
function installMicrophone() {
  const header = Uint8Array.from(atob('UklGRmQGAABXQVZFZm10IBAAAAABAAEAQB8AAIA+AAACABAAZGF0YUAGAAA='),c=>c.charCodeAt(0))
  const mic = window.testMic = {starts:0, tracks:[], pending:[], revoked:[]}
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
      this.state = 'recording'
    }
    stop() {
      this.state = 'inactive'
      setTimeout(()=>{
        this.ondataavailable({data:new Blob([header,new Uint8Array(1600)])})
        this.onstop()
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
    const grant = ()=>page.evaluate(()=>testMic.pending.pop().grant())
    const revoked = url=>page.evaluate(src=>testMic.revoked.includes(src),url)
    async function capture() {
      await record.click()
      assert.ok(await record.isDisabled())
      await grant()
      await click('Stop recording')
      await pilot.getByRole('button',{name:'Record again'}).waitFor()
      const clip = pilot.locator('#clip audio[controls]')
      await clip.waitFor()
      await page.waitForFunction(()=>document.querySelector('#clip audio')?.readyState>=1)
      const src = await clip.getAttribute('src')
      assert.match(src,/^blob:/)
      assert.ok(!await revoked(src))
      assert.ok(await page.evaluate(()=>testMic.tracks.every(track=>track.stopped)))
      return src
    }
    try {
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
      const first = await capture()
      const second = await capture()
      assert.notEqual(first,second)
      assert.ok(await revoked(first))
      await click('Previous step')
      await pilot.locator('#answers').waitFor()
      assert.ok(await revoked(second))

      // Denial of a previous request must not stop a newer recording.
      await speaking()
      await record.click()
      await click('Previous step')
      await speaking()
      await record.click()
      await grant()
      await pilot.getByRole('button',{name:'Stop recording'}).waitFor()
      await page.evaluate(()=>testMic.pending.shift().deny())
      assert.equal(await page.evaluate(()=>testMic.tracks.at(-1).stopped),false,
        'An old permission denial stopped the active recording in '+view)
      await click('Previous step')

      // Granting permission after leaving must release the track immediately.
      await speaking()
      await record.click()
      assert.ok(await record.isDisabled())
      await click('Exit lesson')
      await record.waitFor({state:'detached'})
      await grant()
      assert.deepEqual(await page.evaluate(()=>({
        starts:testMic.starts,
        stopped:testMic.tracks.map(track=>track.stopped),
        clip:!!document.querySelector('#clip audio')
      })),{starts:3,stopped:[true,true,true,true],clip:false})
      assert.deepEqual(errors,[])
    } finally {
      await page.close()
    }
  }))
  console.log(engine,'practice recording, replacement, cleanup and late permission passed')
}
