import assert from 'node:assert/strict'
import test from 'node:test'
import {localSync} from './local-sync.ts'
import {accountSync} from '../../platform/sync/http.ts'

const origin = 'http://127.0.0.1:30455'
const course = {version:1,language:'ja',courseId:'ja-aobane'}
const scope = {...course,generation:1}
const page = {...scope,after:0,limit:64}
const registration = {...scope,learnerId:'test',deviceId:'11-22'}
const challenge = 'AB'.repeat(32)
const ticket = 'CD'.repeat(32)

function setup(t) {
  const login = new AbortController()
  const location = {origin}
  Object.defineProperty(globalThis,'location',{configurable:true,value:location})
  t.after(()=>{ login.abort(); delete globalThis.location })
  const pair = crypto.subtle.generateKey({name:'ECDSA',namedCurve:'P-256'},false,['sign','verify'])
  const keyFor = t.mock.fn(()=>pair)
  const open = ()=>localSync('test','11-22','test-session',login.signal,keyFor)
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
  return {location,send,open,login,client,reply,keyFor}
}

test('the local sync transport binds a verified owner and device before signing',async t=>{
  const {location,send,open,client,reply,keyFor} = setup(t)
  for (const site of ['https://example.org','http://127.0.0.1:3000.example.org','http://localhost:3000']) {
    location.origin = site
    assert.throws(open,{issue:'invalid'})
  }
  location.origin = origin
  await assert.rejects(client.pull(page),{issue:'invalid'})
  assert.equal(send.mock.callCount(),0)
  for (const changes of [
    {learnerId:'other'},{deviceId:'other'},{generation:2},{language:'zh'},{courseId:'other'},
    {challenge:''},{challenge:challenge.toLowerCase()},{challenge:'A'.repeat(65)}
  ]) {
    reply({...registration,challenge,...changes})
    await assert.rejects(client.register(scope),{issue:'invalid'})
    await assert.rejects(client.pull(page),{issue:'invalid'})
  }
  reply({...registration,learnerId:'other',issue:'deleted'},410)
  await assert.rejects(client.register(scope),{issue:'invalid'})
  assert.equal(keyFor.mock.callCount(),0)
})

test('fresh generation discovery verifies the account and course and never registers the device',async t=>{
  const {send,client,reply} = setup(t)
  for (const changes of [{learnerId:'other'},{courseId:'wrong'},{language:'zh'},{generation:0},{generation:1.1}]) {
    reply({...scope,learnerId:'test',...changes})
    await assert.rejects(client.status(course),{issue:'invalid'})
  }
  reply({...course,learnerId:'test',generation:2})
  assert.equal(await client.status(course),2)
  const [url,options] = send.mock.calls.at(-1).arguments
  assert.equal(url,origin+'/v1/sync/status')
  assert.deepEqual(JSON.parse(options.body),course)
  await assert.rejects(client.pull({...page,generation:2}),{issue:'invalid'})
})

test('the device signs the challenge and uses the resulting ticket only for the matching journal',async t=>{
  const {client,reply,send,keyFor} = setup(t)
  reply({...registration,challenge})
  reply({...registration,ticket})
  await client.register(scope)
  const [[first,a],[second,b]] = send.mock.calls.map(call=>call.arguments)
  assert.equal(first,origin+'/v1/sync/challenge')
  assert.equal(second,origin+'/v1/sync/register')
  assert.deepEqual(keyFor.mock.calls[0].arguments,[['test','ja','ja-aobane','11-22']])
  assert.deepEqual(JSON.parse(a.body),{...scope,deviceId:'11-22'})
  const {publicKey,signature,...rest} = JSON.parse(b.body)
  assert.deepEqual(rest,{...scope,deviceId:'11-22',challenge})
  const key = await crypto.subtle.importKey('spki',Buffer.from(publicKey,'base64'),
    {name:'ECDSA',namedCurve:'P-256'},false,['verify'])
  assert.ok(await crypto.subtle.verify({name:'ECDSA',hash:'SHA-256'},key,
    Buffer.from(signature,'base64'),Buffer.from('Aobane sync v1\n'+challenge)))
  for (const options of [a,b]) assert.equal(options.headers['X-Learner-Device-Ticket'],undefined)
  for (const changes of [{language:'zh'},{courseId:'ja-other'},{generation:2}])
    await assert.rejects(client.pull({...page,...changes}),{issue:'invalid'})
  assert.equal(send.mock.callCount(),2)
  reply({...page,next:0,more:false,events:[]})
  await client.pull(page)
  const options = send.mock.calls.at(-1).arguments[1]
  assert.equal(options.headers['X-Learner-Device-Ticket'],ticket)
  assert.deepEqual(JSON.parse(options.body),page)
  for (const changes of [{learnerId:'other'},{deviceId:'other'},{generation:2},{ticket:'not-a-ticket'}]) {
    reply({...registration,challenge})
    reply({...registration,ticket,...changes})
    await assert.rejects(client.register(scope),{issue:'invalid'})
    await assert.rejects(client.pull(page),{issue:'invalid'})
  }
})

test('only explicit retirement clears local work and expired sessions cannot send again',async t=>{
  const {send,login,client,reply} = setup(t)
  reply({...registration,challenge})
  reply({...registration,ticket})
  await client.register(scope)
  for (const [status,body,issue] of [
    [410,'invalid','invalid'], [400,'deleted','invalid'], [503,'deleted','offline'],
    [403,'invalid','invalid'], [409,'conflict','conflict'], [409,'stale','stale'], [401,'expired','expired'], [410,'deleted','deleted']
  ]) {
    reply({issue:body},status)
    await assert.rejects(client.pull(page),{issue})
  }
  login.abort()
  await assert.rejects(client.retire(scope),{issue:'expired'})
  assert.equal(send.mock.callCount(),10)
})

test('reconnect renews the same device once and resends the original batch',async t=>{
  const {send,client,reply} = setup(t)
  reply({...registration,challenge})
  reply({...registration,ticket})
  await client.register(scope)
  const next = 'EF'.repeat(32)
  reply({issue:'expired'},403)
  reply({...registration,challenge:'FA'.repeat(32)})
  reply({...registration,ticket:next})
  const ack = {...scope,receipts:[{eventId:'11-22:1',cursor:'1',receivedAt:300}]}
  reply(ack)
  const request = {...scope,after:0,events:[{eventId:'11-22:1'}]}
  const upload = client.push(request)
  request.events.length = 0
  assert.deepEqual(await upload,ack)
  assert.deepEqual(send.mock.calls.map(c=>c.arguments[0].split('/').at(-1)),
    ['challenge','register','push','challenge','register','push'])
  const [,first,oldBatch,renew,second,newBatch] = send.mock.calls.map(c=>c.arguments[1])
  assert.equal(renew.headers['X-Learner-Device-Ticket'],undefined)
  assert.equal(second.headers['X-Learner-Device-Ticket'],undefined)
  assert.equal(JSON.parse(second.body).publicKey,JSON.parse(first.body).publicKey)
  assert.equal(oldBatch.headers['X-Learner-Device-Ticket'],ticket)
  assert.equal(newBatch.headers['X-Learner-Device-Ticket'],next)
  assert.equal(oldBatch.body,newBatch.body)
  assert.equal(JSON.parse(newBatch.body).events.length,1)
})

test('concurrent reads share one proof, stop after the retry and never replay retirement',async t=>{
  const {send,client,reply,keyFor} = setup(t)
  reply({...registration,challenge})
  reply({...registration,ticket})
  await client.register(scope)
  reply({issue:'expired'},403)
  reply({issue:'expired'},403)
  reply({...registration,challenge})
  reply({...registration,ticket:'EF'.repeat(32)})
  reply({issue:'expired'},403)
  reply({issue:'expired'},403)
  await Promise.all([client.pull(page),client.pull(page)].map(p=>assert.rejects(p,{issue:'expired'})))
  assert.equal(keyFor.mock.callCount(),2)
  reply({issue:'expired'},403)
  await assert.rejects(client.retire(scope),{issue:'expired'})
  assert.equal(send.mock.callCount(),9)
})

test('a failed renewal preserves the partition and a verified reset prevents replay',async t=>{
  const {send,client,reply} = setup(t)
  reply({...registration,challenge})
  reply({...registration,ticket})
  await client.register(scope)
  for (const [failure,status,issue] of [
    [{issue:'offline'},503,'offline'],
    [{issue:'expired'},401,'expired'],
    [{...registration,challenge,generation:2},200,'invalid'],
    [{...registration,issue:'deleted',learnerId:'other'},410,'invalid'],
    [{...registration,issue:'deleted'},410,'deleted']
  ]) {
    reply({issue:'expired'},403)
    reply(failure,status)
    await assert.rejects(client.pull(page),{issue})
  }
  assert.equal(send.mock.callCount(),12)
  assert.ok(send.mock.calls.every(c=>!c.arguments[0].endsWith('/status')))
})

const apiOrigin = 'https://api.example.test'

function hosted(t) {
  const login = new AbortController()
  t.after(()=>login.abort())
  let reads = 0
  const identity = {apiOrigin,session:login.signal,token:t.mock.fn(async ()=>'access-'+ ++reads)}
  const pair = crypto.subtle.generateKey({name:'ECDSA',namedCurve:'P-256'},false,['sign','verify'])
  const open = ()=>accountSync(identity,'test','11-22',()=>pair)
  const responses = []
  const send = t.mock.method(globalThis,'fetch',async ()=>responses.shift())
  function reply(data,status=200) { responses.push(Response.json(data,{status})) }
  return {login,identity,open,send,reply}
}

test('account sync only accepts a bare configured HTTPS origin',t=>{
  const {identity,open,send} = hosted(t)
  for (const site of [undefined,'',origin,'http://api.example.test','https://127.0.0.1','https://api.example.test:443',
    apiOrigin+'/',apiOrigin+'/v1',apiOrigin+'?sync=1',apiOrigin+'#fragment',apiOrigin+'@other.test',apiOrigin+'\n']) {
    identity.apiOrigin = site
    assert.throws(open,{issue:'invalid'})
  }
  assert.equal(identity.token.mock.callCount(),0)
  assert.equal(send.mock.callCount(),0)
})

test('account sync pins its destination and token provider, renews device tickets and stops on 401',async t=>{
  const {identity,open,send,reply} = hosted(t)
  const client = open()
  identity.apiOrigin = 'https://other.example.test'
  identity.token = async ()=>'other-session'
  const next = 'EF'.repeat(32)
  reply({...scope,learnerId:'test'})
  assert.equal(await client.status(course),1)
  reply({...registration,challenge})
  reply({...registration,ticket})
  await client.register(scope)
  reply({issue:'expired'},403)
  reply({...registration,challenge:'FA'.repeat(32)})
  reply({...registration,ticket:next})
  const response = {...page,next:0,more:false,events:[]}
  reply(response)
  assert.deepEqual(await client.pull(page),response)
  reply({issue:'expired'},401)
  await assert.rejects(client.pull(page),{issue:'expired'})
  const operations = ['status','challenge','register','pull','challenge','register','pull','pull']
  const tickets = [undefined,undefined,undefined,ticket,undefined,undefined,next,next]
  assert.equal(send.mock.callCount(),operations.length)
  for (const [i,call] of send.mock.calls.entries()) {
    const [url,options] = call.arguments
    assert.equal(url,apiOrigin+'/api/v1/sync/'+operations[i])
    assert.equal(options.method,'POST')
    assert.equal(options.mode,'cors')
    assert.equal(options.redirect,'error')
    assert.equal(options.credentials,'omit')
    assert.equal(options.cache,'no-store')
    assert.equal(options.referrerPolicy,'no-referrer')
    assert.equal(options.headers.Authorization,'Bearer access-'+(i+1))
    assert.equal(options.headers['Content-Type'],'application/json')
    assert.equal(options.headers['X-Learner-Device-Ticket'],tickets[i])
    assert.ok(!options.body.includes('access-'))
    if (operations[i]==='pull') assert.deepEqual(JSON.parse(options.body),page)
  }
})

test('a sign-out during silent token acquisition sends no request under either session',async t=>{
  const {identity,login,open,send} = hosted(t)
  const pending = Promise.withResolvers()
  identity.token = t.mock.fn(()=>pending.promise)
  const client = open()
  const request = client.status(course)
  login.abort()
  identity.session = new AbortController().signal
  pending.resolve('late-token')
  await assert.rejects(request,{issue:'expired'})
  await assert.rejects(client.status(course),{issue:'expired'})
  assert.equal(identity.token.mock.callCount(),1)
  assert.equal(send.mock.callCount(),0)
})

test('account sync sends no request with an absent or malformed access token',async t=>{
  const {identity,open,send} = hosted(t)
  for (const token of [async ()=>null,async ()=>'',async ()=>'token\r\nheader',async ()=>{ throw Error('expired') }]) {
    identity.token = token
    await assert.rejects(open().status(course),{issue:'expired'})
  }
  assert.equal(send.mock.callCount(),0)
})

test('a signed-out account cannot consume an in-flight response',async t=>{
  const {login,open,send} = hosted(t)
  const client = open()
  send.mock.mockImplementationOnce(async ()=>{
    login.abort()
    return Response.json({...scope,learnerId:'test'})
  })
  await assert.rejects(client.status(course),{issue:'expired'})
  assert.ok(send.mock.calls[0].arguments[1].signal.aborted)
  assert.equal(send.mock.callCount(),1)
})
