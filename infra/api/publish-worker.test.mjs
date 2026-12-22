import assert from 'node:assert/strict'
import test from 'node:test'
import {publishWorker} from './publish-worker.mjs'

const subscription = '12345678-aaaa-bbbb-cccc-123456789abc'
const app = 'learn-stage-0123456789abc'
const id = '/subscriptions/'+subscription+'/resourceGroups/rg-learner-api-stage/providers/Microsoft.Web/sites/'+app
const host = app+'-xyz.australiaeast-01.azurewebsites.net'
const scm = host.replace('.','.scm.')
const api = 'https://'+host
const site = 'https://staging-site-123.3.azurestaticapps.net'
const args = ['/release',api,site]
const deployment = '75add95f-139e-4006-bdd1-feab9c157f98'
const accepted = ()=>Response.json(deployment,{status:202})
const progress = (status,id=deployment)=>Response.json({id,status,message:'sensitive'})
const archive = Buffer.from('checked worker')

function fixture(responses=[accepted(),progress(4)]) {
  const calls = [], requests = [], checks = []
  const target = {id,host,ssl:[{name:host,hostType:'Standard'},{name:scm,hostType:'Repository'}]}
  const options = {
    subscription,load:()=>archive,pause:async()=>{},
    az(...args) {
      calls.push(args)
      return args[0]==='rest' ? target : 'sensitive.token'
    },
    async request(url,init) {
      requests.push({url,...init})
      const res = responses.shift()
      if (res instanceof Error) throw res
      return res
    },
    async check(input){checks.push(input);return {ok:true}}
  }
  return {calls,requests,checks,target,options}
}

test('uses only app read and scoped SCM publish, waits for this ID and checks disabled mode',async()=>{
  const {options,calls,requests,checks} = fixture([
    accepted(),new Response(null,{status:404}),progress(4,subscription),progress(2),progress(4)
  ])
  const result = await publishWorker(args,options)
  assert.equal(result.ok,true)
  assert.equal(result.published,true)
  assert.deepEqual(checks,[[api,site,'disabled']])
  assert.equal(calls.length,2)
  assert.deepEqual(calls[0].slice(0,7),['rest','--method','get','--url',
    'https://management.azure.com'+id+'?api-version=2024-11-01','--subscription',subscription])
  assert.deepEqual(calls[1],['account','get-access-token','--subscription',subscription,
    '--resource','https://appservice.azure.com','--query','accessToken'])
  assert.equal(requests.length,5)
  for (const [i,req] of requests.entries()) {
    assert.equal(req.url,'https://'+scm+(i?'/api/deployments/latest':'/api/publish?RemoteBuild=false&Deployer=learner-api-stage'))
    assert.equal(req.method,i?'GET':'POST')
    assert.equal(req.headers.authorization,'Bearer sensitive.token')
    assert.equal(req.headers['content-type'],i?undefined:'application/zip')
    assert.equal(req.body,i?undefined:archive)
    assert.equal(req.redirect,'error')
    assert.equal(req.credentials,'omit')
    assert.ok(req.signal instanceof AbortSignal)
  }
  assert.doesNotMatch(JSON.stringify(result),/sensitive|12345678/)
})

test('rejects invalid inputs and an unverified package before any Azure call',async()=>{
  for (const input of [[...args,'extra'],['/release',api+'.invalid',site],['/release',api,site+'/path'],
    ['/release','https://live.azurewebsites.net',site],args]) {
    const {calls,requests,options} = fixture()
    options.load = ()=>{throw Error('sensitive')}
    const result = await publishWorker(input,options)
    assert.deepEqual(result,{ok:false,published:false,failure:input===args?'package':'arguments'})
    assert.deepEqual(calls,[])
    assert.deepEqual(requests,[])
  }
})

test('rejects wrong subscription, app and missing or unexpected SCM names before obtaining credentials',async()=>{
  for (const change of [{id:id.replace('12345678','eeeeeeee')},{host:'live.azurewebsites.net'},
    {ssl:[]},{ssl:[{name:scm,hostType:'Standard'}]},
    {ssl:[{name:'other.scm.azurewebsites.net',hostType:'Repository'}]},
    {ssl:[{name:scm+'.invalid',hostType:'Repository'}]}]) {
    const {options,target,calls,requests} = fixture()
    Object.assign(target,change)
    assert.deepEqual(await publishWorker(args,options),{ok:false,published:false,failure:'target'})
    assert.equal(calls.length,1)
    assert.deepEqual(requests,[])
  }
})

test('never repeats an uncertain upload or reports another deployment as successful',async()=>{
  for (const sequence of [
    [new Error('sensitive')],[new Response('sensitive',{status:409})],[Response.redirect('https://other.invalid')],
    [Response.json('sensitive',{status:202})],[accepted(),new Error('sensitive')],
    [accepted(),progress(2),progress(4,subscription)],
    [accepted(),...Array.from({length:16},()=>progress(4,subscription))],
    ...[-1,3,5,6,99].map(status=>[accepted(),progress(status)])
  ]) {
    const {options,requests,checks} = fixture(sequence)
    const result = await publishWorker(args,options)
    assert.equal(result.ok,false)
    assert.equal(result.published,null)
    assert.equal(requests.filter(req=>req.method==='POST').length,1)
    assert.deepEqual(checks,[])
    assert.doesNotMatch(JSON.stringify(result),/sensitive/)
  }
})

test('retries an unavailable first health request only and keeps confirmed publication visible',async()=>{
  const {options,requests} = fixture()
  const unavailable = {ok:false,checks:[{status:503}],failure:{phase:'first-health'}}
  const badMode = {ok:false,checks:[{status:200}],failure:{phase:'first-health',code:'health'}}
  const reports = [unavailable,badMode,{ok:true}]
  options.check = async()=>reports.shift()
  assert.deepEqual(await publishWorker(args,options),{ok:false,published:true,report:badMode})
  assert.equal(reports.length,1)
  assert.equal(requests.length,2)
})

test('SQL and journal checks are limited to the deployed staging pair',async()=>{
  for (const mode of ['sql','journal']) {
    const {options,calls,checks,target} = fixture()
    assert.equal((await publishWorker([...args,mode],options)).failure,'arguments')
    assert.equal(calls.length,0)
    const app = 'learn-stage-3mlwzpgyj3hei'
    const host = app+'.azurewebsites.net'
    target.id = id.slice(0,id.lastIndexOf('/')+1)+app
    target.host = host
    target.ssl[1].name = host.replace('.','.scm.')
    const probe = ['https://'+host,'https://victorious-pond-040e23300.6.azurestaticapps.net',mode]
    assert.equal((await publishWorker(['/release',...probe],options)).ok,true)
    assert.deepEqual(checks,[probe])
  }
})
