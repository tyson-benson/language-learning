import assert from 'node:assert/strict'
import {chromium} from 'playwright'
import {checkListening} from './check-listening.mjs'
import {checkTravel} from './check-travel.mjs'
import {checkBadgeJourney} from './check-badge-journey.mjs'
import {checkRecovery} from './check-recovery.mjs'

// Use the origin returned by the deploy step. Each check gets its own temporary
// guest storage and uses the site's actual scripts, lesson packages and media.
const site = process.env.SITE
assert.match(site ?? '',/^https:\/\/[a-z0-9.-]+\.azurestaticapps\.net\/?$/)
const base = new URL('/', site).href
const browser = await chromium.launch()
try {
  const page = await browser.newPage()
  const errors = []
  page.on('pageerror', error => errors.push(error.message))
  page.setDefaultTimeout(15000)
  await page.goto(base)
  await page.locator('studio-learn #session-title').waitFor()
  assert.equal(await page.locator('#classic-frame, .dashboard-open').count(),0)
  assert.equal(await page.getByRole('button',{name:'Use classic view'}).count(),0)
  await page.goto(base+'?view=classic&lesson=meet-ren&reference=desu')
  await page.locator('dialog[open] studio-shelf').getByRole('heading',{name:'Names and です',exact:true}).waitFor()
  await page.keyboard.press('Escape')
  await page.locator('studio-player .pod').waitFor()
  assert.deepEqual(errors,[])
  await page.close()
  console.log('Azure Angular home and bookmarked lesson with reference passed')
  const guest = await browser.newPage({reducedMotion:'reduce'})
  guest.setDefaultTimeout(20000)
  try {
    await checkListening(guest,base)
    console.log('Azure guest listening, pace changes, first tries and skill milestones passed')
  } finally { await guest.close() }
  await checkBadgeJourney(browser,'chromium',base)
  await checkRecovery(browser,base)
  await checkTravel(browser,'chromium',base)
} finally {
  await browser.close()
}
