import test from 'node:test'
import assert from 'node:assert/strict'
import {mkdtemp,readFile,readdir,rm} from 'node:fs/promises'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {runInNewContext} from 'node:vm'
import {buildIdentity} from '../tools/build-identity.mjs'

const origin = 'https://victorious-pond-040e23300.6.azurestaticapps.net'

test('only an explicit demo build can run the simulation at the standalone staging origin', async t=>{
  const dir = await mkdtemp(join(tmpdir(),'learner-demo-'))
  t.after(()=>rm(dir,{recursive:true,force:true}))
  await assert.rejects(buildIdentity({LEARNER_DEMO:'yes'},dir))
  await assert.rejects(buildIdentity({LEARNER_DEMO:'1',LEARNER_WEB_ORIGIN:origin},dir))
  const {identity} = await buildIdentity({LEARNER_DEMO:'1'},dir)
  assert.match(identity,/^demo-[a-f0-9]{16}\.js$/)
  assert.deepEqual(await readdir(dir),[identity])
  const source = await readFile(join(dir,identity),'utf8')
  const page = (host=origin,embedded=false)=>{
    const window = {self:{}}
    window.top = embedded ? {} : window.self
    const context = {location:{origin:host},window,structuredClone,AbortController}
    runInNewContext(source,context)
    return context.LearningIdentity.prepare
  }
  await assert.rejects(page('https://elsewhere.example')())
  await assert.rejects(page(origin,true)())
  const open = page()
  const client = await open()
  await assert.rejects(client.login('Unknown'))
  const river = await client.login('River')
  assert.ok(!('token' in river || 'apiOrigin' in river))
  const draft = await river.store.load()
  draft.dailyMinutes = 23
  await river.store.save(draft)
  draft.dailyMinutes = 52
  await client.logout()
  assert.ok(river.session.aborted)
  await assert.rejects(river.store.save(draft))
  const fern = await client.login('Fern')
  await river.expire()
  assert.equal((await fern.store.load()).dailyMinutes,15)
  await fern.expire()
  assert.ok(fern.session.aborted)
  client.dispose()
  await assert.rejects(client.login('River'))
  const reopened = await (await open()).login('River')
  assert.equal((await reopened.store.load()).dailyMinutes,23)
  const fresh = await (await page()()).login('River')
  assert.equal((await fresh.store.load()).dailyMinutes,15)
})
