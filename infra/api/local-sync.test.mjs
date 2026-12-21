import assert from 'node:assert/strict'
import test from 'node:test'
import {localSync} from './local-sync.ts'

const origin = 'http://127.0.0.1:30455'
const scope = {version:1,language:'ja',courseId:'ja-aobane',generation:1}
const page = {...scope,after:0,limit:64}

function setup(t) {
  const login = new AbortController()
  const location = {origin}
  Object.defineProperty(globalThis,'location',{configurable:true,value:location})
  t.after(()=>{ login.abort(); delete globalThis.location })
  const open = ()=>localSync('test','11-22','test-session',login.signal)
  const client = open()
  const responses = []
  const send = t.mock.method(globalThis,'fetch',async (url,options)=>{
    assert.ok(url.startsWith(origin+'/v1/sync/'))
    assert.equal(options.mode,'same-origin')
    assert.equal(options.redirect,'error')
    assert.equal(options.credentials,'omit')
    assert.equal(options.headers.Authorization,'Bearer test-session')
    return responses.shift()
  })
  function reply(data,status=200) { responses.push(Response.json(data,{status})) }
  return {location,send,open,login,client,reply}
}

test('the local sync transport binds a verified owner and device before delivering evidence',async t=>{
  const {location,send,open,client,reply} = setup(t)
  for (const site of ['https://example.org','http://127.0.0.1:3000.example.org','http://localhost:3000']) {
    location.origin = site
    assert.throws(open,{issue:'invalid'})
  }
  location.origin = origin
  await assert.rejects(client.pull(page),{issue:'invalid'})
  assert.equal(send.mock.callCount(),0)
  for (const registration of [
    {...scope,learnerId:'other',deviceId:'11-22'},
    {...scope,learnerId:'test',deviceId:'other'},
    {...scope,learnerId:'test',deviceId:'11-22',generation:2}
  ]) {
    reply(registration)
    await assert.rejects(client.register(scope),{issue:'invalid'})
    await assert.rejects(client.pull(page),{issue:'invalid'})
  }
  assert.equal(send.mock.callCount(),3)
})

test('only explicit retirement clears local work and expired sessions cannot send again',async t=>{
  const {send,login,client,reply} = setup(t)
  reply({...scope,learnerId:'test',deviceId:'11-22'})
  await client.register(scope)
  for (const [status,body,issue] of [
    [410,'invalid','invalid'], [400,'deleted','invalid'], [503,'deleted','offline'],
    [409,'conflict','conflict'], [409,'stale','stale'], [401,'expired','expired'], [410,'deleted','deleted']
  ]) {
    reply({issue:body},status)
    await assert.rejects(client.pull(page),{issue})
  }
  login.abort()
  await assert.rejects(client.retire(scope),{issue:'expired'})
  assert.equal(send.mock.callCount(),8)
})
