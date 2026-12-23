import assert from 'node:assert/strict'
import test from 'node:test'
import {appInstallation} from '../platform/travel/install.ts'

function site(userAgent = 'Chrome', maxTouchPoints = 0) {
  const display = Object.assign(new EventTarget(), {matches:false})
  const host = Object.assign(new EventTarget(), {
    navigator:{userAgent,maxTouchPoints},
    document:{querySelector:selector=>selector==='link[rel~="manifest"]'},
    matchMedia:()=>display
  })
  host.top = host
  const changed = ()=>host.dispatchEvent(new Event('aobane-install-changed'))
  return {host,display,changed}
}

test('account Downloads uses the top-level prompt exactly once and only on request', async () => {
  const {host,changed} = site()
  let calls = 0
  host.aobaneInstallPrompt = {async prompt() { ++calls; return {outcome:'dismissed'} }}
  const app = appInstallation({top:host})
  assert.equal(app.mode(),'ready')
  assert.equal(calls,0)
  const pending = app.install()
  assert.equal(calls,1)
  assert.equal(app.mode(),'asking')
  assert.equal(host.aobaneInstallPrompt,undefined)
  await app.install()
  await pending
  assert.equal(app.mode(),'help')
  assert.equal(calls,1)

  host.aobaneInstallPrompt = {async prompt() { ++calls; return {outcome:'accepted'} }}
  changed()
  await app.install()
  assert.equal(calls,2)
  assert.notEqual(app.mode(),'installed')
  host.aobaneInstalled = true
  changed()
  assert.equal(app.mode(),'installed')
  app.destroy()
})

test('guest Downloads recovers from a failed prompt and removes listeners on close', async () => {
  const {host,display,changed} = site()
  const app = appInstallation(host)
  assert.equal(app.mode(),'help')
  assert.match(app.instructions,/Install app/)
  host.aobaneInstallPrompt = {prompt() { throw Error('Prompt no longer available') }}
  changed()
  assert.equal(app.mode(),'ready')
  await app.install()
  assert.equal(app.mode(),'help')
  assert.equal(app.failed(),true)
  app.destroy()
  host.aobaneInstalled = true
  changed()
  display.matches = true
  display.dispatchEvent(new Event('change'))
  assert.equal(app.mode(),'help')
})

test('show manual Apple installation steps only in browser mode', () => {
  const {host,display} = site('Macintosh Version/17.2 Safari/605.1',5)
  const app = appInstallation(host)
  assert.match(app.instructions,/Share → Add to Home Screen/)
  assert.match(appInstallation(site('iPhone').host).instructions,/Open as Web App/)
  assert.match(appInstallation(site('Macintosh Version/17.2 Safari/605.1').host).instructions,/Add to Dock/)
  display.matches = true
  display.dispatchEvent(new Event('change'))
  assert.equal(app.mode(),'hidden')
  display.matches = false
  host.navigator.standalone = true
  assert.equal(appInstallation(host).mode(),'hidden')
  assert.equal(appInstallation({top:{document:{querySelector:()=>null}}}),undefined)
  assert.equal(appInstallation({top:{get document() { throw Error('Cross origin') }}}),undefined)
})
