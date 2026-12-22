import assert from 'node:assert/strict'
import test from 'node:test'
import {smoke} from './smoke.mjs'

const api = 'https://learn-stage-abcdef1234567-abc123.australiaeast-01.azurewebsites.net'
const site = 'https://test-site-abc123.3.azurestaticapps.net'
const token = 'private.test.token'
const signed = [api,site,'test','--signed-in']

function fixture(mode='test', alter=()=>{}) {
  let clock = 0, reads = 0
  const requests = []
  const times = [400,2,1,9,6,8,4,5,7,10,3]
  async function request(url,options) {
    requests.push({url,...options})
    clock += times.shift() ?? 3
    const id = requests.length.toString(16).padStart(32,'0')
    const {headers,method} = options
    const response = {status:200, headers:{}}
    if (headers.origin===site) response.headers['access-control-allow-origin'] = site
    if (method==='OPTIONS') {
      response.status = headers.origin===site ? 204 : 403
      response.headers['access-control-allow-methods'] = headers['access-control-request-method']
      response.headers['access-control-allow-headers'] = headers['access-control-request-headers']
    } else {
      Object.assign(response.headers,{
        'x-request-id':id,'access-control-expose-headers':'ETag, X-Request-Id',
        'content-type':'application/json; charset=utf-8','cache-control':'no-store'
      })
      if (url.endsWith('/health')) response.body = {version:1,status:'ok',profiles:mode}
      else if (url.endsWith('/sync/status')) {
        response.status = 401
        response.headers['www-authenticate'] = 'Bearer'
        response.body = {issue:'expired'}
      } else if (headers.authorization) {
        response.headers.etag = '"'+id+'"'
        response.body = {learnerId:'private-learner',profile:{version:1,displayName:'private-name'}}
      } else {
        const enabled = mode==='test' || mode==='sql'
        response.status = enabled ? 401 : 503
        if (enabled) response.headers['www-authenticate'] = 'Bearer'
        response.body = {error:{requestId:id,code:enabled?'unauthorized':'unavailable'}}
      }
    }
    alter(response,options)
    return new Response(response.raw ?? JSON.stringify(response.body),response)
  }
  return {request,requests,now:()=>clock,readToken(){reads++;return token+'\n'},get reads(){return reads}}
}

test('disabled staging measures initial and warm health and checks both preflights without a token',async()=>{
  const stub = fixture('disabled')
  const report = await smoke([api,site,'disabled'],stub)
  assert.equal(report.ok,true)
  assert.deepEqual(report.healthMs,{first:400,warmSamples:10,warmMedian:5.5,warmP95:10})
  assert.equal(report.checks.length,15)
  assert.equal(report.checks.at(-1).status,503)
  assert.equal(stub.reads,0)
  const options = stub.requests.filter(req=>req.method==='OPTIONS')
  assert.deepEqual(options.map(req=>req.headers['access-control-request-method']),['GET','PUT','PUT'])
  assert.deepEqual(options.map(req=>req.headers.origin),[site,site,'https://untrusted.invalid'])
  for (const req of stub.requests) {
    assert.ok(req.url===api+'/api/v1/health' || req.url===api+'/api/v1/profile')
    assert.ok(['GET','OPTIONS'].includes(req.method))
    assert.equal(req.body,undefined)
    assert.equal(req.headers.authorization,undefined)
    assert.equal(req.credentials,'omit')
    assert.equal(req.redirect,'error')
    assert.ok(req.signal instanceof AbortSignal)
  }
})

test('identity publishing requires a stable test or SQL store and a bearer challenge without credentials',async()=>{
  for (const mode of ['test','sql']) {
    const stub = fixture(mode)
    const report = await smoke([api,site,'identity'],stub)
    assert.equal(report.ok,true)
    assert.equal(report.checks.at(-1).status,401)
    assert.equal(stub.reads,0)
    assert.ok(stub.requests.every(req=>!req.headers.authorization))
    const missing = fixture(mode,r=>{delete r.headers['www-authenticate']})
    assert.deepEqual((await smoke([api,site,'identity'],missing)).failure,
      {phase:'anonymous-profile',code:'challenge'})
  }
})

test('identity publishing rejects missing, disabled, unknown and changing stores without weakening exact tests',async()=>{
  for (const mode of ['disabled','identity','other',null,undefined]) {
    const stub = fixture('test',r=>{r.body.profiles=mode})
    assert.deepEqual((await smoke([api,site,'identity'],stub)).failure,{phase:'first-health',code:'health'})
  }
  let samples = 0
  const changing = fixture('sql',r=>{if (++samples===2) r.body.profiles='test'})
  assert.deepEqual((await smoke([api,site,'identity'],changing)).failure,{phase:'warm-health',code:'health'})
  const wrong = fixture('sql')
  assert.deepEqual((await smoke(signed,wrong)).failure,{phase:'first-health',code:'health'})
  assert.equal(wrong.reads,0)
})

test('only the optional profile GET receives the token and no private fields reach the report',async()=>{
  const stub = fixture()
  const report = await smoke(signed,stub)
  assert.equal(report.ok,true)
  assert.equal(stub.reads,1)
  assert.equal(report.checks.at(-2).status,401)
  assert.equal(report.checks.at(-1).status,200)
  assert.equal(stub.requests.at(-1).method,'GET')
  assert.equal(stub.requests.at(-1).headers.authorization,'Bearer '+token)
  assert.ok(stub.requests.slice(0,-1).every(req=>!req.headers.authorization))
  assert.doesNotMatch(JSON.stringify(report),/private|authorization|Bearer/i)
})

test('reject unexpected hosts, credentials, paths, flags and token arguments before any I/O',async()=>{
  for (const args of [
    ['https://production.azurewebsites.net',site,'test'],
    [api+'/api',site,'test'],[api+'@private.invalid',site,'test'],[api,site+'?private','test'],
    [api,site,'test',token],[...signed,token],[api,site,'disabled','--signed-in'],
    [api,site,'identity','--signed-in'],[api,site,'other']
  ]) {
    const stub = fixture()
    const result = await smoke(args,stub)
    assert.equal(result.failure.phase,'configuration')
    assert.equal(stub.reads,0)
    assert.equal(stub.requests.length,0)
    assert.doesNotMatch(JSON.stringify(result),/private/)
  }
})

test('an unexpected status, CORS grant, challenge or malformed error halts before reading credentials',async()=>{
  for (const [code,change] of [
    ['redirect',r=>{r.status=307}],
    ['health',r=>{r.body.profiles='disabled'}],
    ['origin',r=>{r.headers['access-control-allow-origin']='*'}],
    ['origin',r=>{r.headers['access-control-allow-credentials']='true'}],
    ['method',r=>{delete r.headers['access-control-allow-methods']}],
    ['headers',r=>{r.headers['access-control-allow-headers']='Authorization'}],
    ['untrusted-origin',r=>{if (r.status===403) r.headers['access-control-allow-origin']='*'}],
    ['cache',r=>{delete r.headers['cache-control']}],
    ['correlation',r=>{r.headers['x-request-id']=token}],
    ['correlation',r=>{r.headers['x-request-id']='a'.repeat(32)}],
    ['error-contract',r=>{if (r.status===401) r.body.profile={displayName:'private'}}],
    ['challenge',r=>{delete r.headers['www-authenticate']}],
    ['error-contract',r=>{if (r.status===401) r.body.error.requestId=token}],
    ['profile-status',r=>{if (r.status===401) r.status=200}]
  ]) {
    const stub = fixture('test',change)
    const result = await smoke(signed,stub)
    assert.equal(result.failure?.code,code)
    assert.equal(result.ok,false)
    assert.equal(stub.reads,0)
    assert.doesNotMatch(JSON.stringify(result),/private/)
  }
})

test('signed-in errors, network failures and token input failures produce only classified diagnostics',async()=>{
  for (const [code,change] of [
    ['invalid-json',r=>{r.raw='private-name'}],
    ['etag',r=>{r.headers.etag=token}],
    ['profile-contract',r=>{delete r.body.profile}],
    ['timeout',()=>{throw new DOMException(token,'TimeoutError')}],
    ['transport',()=>{throw new Error('private-name '+token)}]
  ]) {
    const stub = fixture('test',(res,options)=>{if (options.headers.authorization) change(res)})
    const result = await smoke(signed,stub)
    assert.deepEqual(result.failure,{phase:'signed-in-profile',code})
    assert.doesNotMatch(JSON.stringify(result),/private/)
  }
  for (const readToken of [()=>'',()=>token+'\n'+token,()=>{throw Error(token)}]) {
    const stub = fixture()
    const result = await smoke(signed,{...stub,readToken})
    assert.equal(result.failure.code,'token')
    assert.equal(stub.requests.length,15)
    assert.doesNotMatch(JSON.stringify(result),/private/)
  }
})

test('journal mode requires SQL and the ticket preflight, never submits progress and rejects an offline worker',async()=>{
  const args = [api,site,'journal']
  const stub = fixture('sql')
  assert.equal((await smoke(args,stub)).ok,true)
  assert.deepEqual(stub.requests.slice(-3).map(r=>r.method),['OPTIONS','OPTIONS','POST'])
  assert.equal(stub.reads,0)
  assert.ok(stub.requests.every(r=>!r.body && !r.headers.authorization))
  assert.equal((await smoke(args,fixture('test'))).failure.code,'health')
  for (const [code,change] of [
    ['headers',(res,req)=>{if (req.headers['access-control-request-method']==='POST')
      res.headers['access-control-allow-headers']='authorization,content-type'}],
    ['challenge',res=>{res.status=503}],
    ['journal-contract',res=>{res.body.ticket='sensitive'}]
  ]) {
    const result = await smoke(args,fixture('sql',(res,req)=>{
      if (req.method==='POST' || code==='headers') change(res,req)
    }))
    assert.equal(result.failure?.code,code)
    assert.doesNotMatch(JSON.stringify(result),/sensitive/)
  }
})
