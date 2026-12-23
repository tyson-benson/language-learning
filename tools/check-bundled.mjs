import {checkCast} from './check-cast.mjs'
import assert from 'node:assert/strict'
import {resolve} from 'node:path'
import {pathToFileURL} from 'node:url'

// Exercise the same assembled course over loopback and directly from disk.
// Isolated contexts keep an HTTP cache or a prior save from rescuing a broken bundle.
export async function checkBundled(browser,engine,base,site) {
  const file = pathToFileURL(resolve(site,'index.html')).href
  for (const entry of [base,file]) {
    const direct = entry === file
    const context = await browser.newContext({serviceWorkers:'block',offline:direct})
    const errors = []
    try {
      await context.route(/^https?:\/\//,route=>{
        const url = new URL(route.request().url())
        if (!direct && url.origin === new URL(base).origin) return route.continue()
        errors.push('Unexpected network request to '+url.origin)
        return route.abort()
      })
      await context.routeWebSocket(/.*/,socket=>{
        errors.push('Unexpected socket to '+new URL(socket.url()).origin)
        return socket.close()
      })
      const page = await context.newPage()
      page.on('pageerror',error=>errors.push(error.message))
      page.setDefaultTimeout(9000)
      await page.goto(entry)
      const learn = page.locator('studio-learn')
      await learn.locator('#session-title').waitFor()
      assert.equal(await learn.getByRole('button',{name:'Downloads',exact:true}).count(),direct ? 0 : 1)
      await learn.getByRole('button',{name:'Today’s plan'}).click()
      await page.locator('studio-plan').waitFor({state:'attached'})
      await page.keyboard.press('Escape')
      await page.locator('.study-dialog').waitFor({state:'detached'})
      await learn.locator('.recording').filter({hasText:'Meet Ren'}).click()

      const player = page.locator('studio-player .pod')
      assert.equal(await player.locator('h1').innerText(),'Meet Ren')
      await player.locator('[data-chapter="1"]').click()
      await player.locator('[data-chapter="1"][aria-current="step"]').waitFor()
      await page.waitForFunction(()=>Number(document.querySelector('#pod-seek').value)>.2)
      await player.locator('[data-control="toggle"][aria-label="Pause"]').click()
      assert.ok(await player.locator('#pod-error').isHidden())
      await player.locator('[data-control="practice"]').click()

      const practice = page.locator('studio-practice studio-arrival [data-session="B01-01"]')
      await practice.getByRole('button',{name:'Try reading'}).click()
      await practice.locator('#ar-answers').waitFor()
      await page.locator('studio-navigation [data-page="progress"]').click()
      const log = page.locator('studio-progress')
      await log.locator('.metric').first().waitFor()
      const resume = log.locator('[aria-describedby="practice-B01-01"]')
      assert.equal(await resume.innerText(),'Resume')
      await resume.click()
      await practice.locator('#ar-answers').waitFor()
      if (direct) await checkCast(page,entry)
    } finally {
      await context.close()
    }
    assert.deepEqual(errors,[])
    console.log(engine,direct?'offline file':'bundled HTTP','Angular playback, practice, progress and resume passed')
  }
}
