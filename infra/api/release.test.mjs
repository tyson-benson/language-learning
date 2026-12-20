import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {mkdtempSync,rmSync,writeFileSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import test from 'node:test'
import {packagePath,release} from './release.mjs'

const subscription = '12345678-aaaa-bbbb-cccc-123456789abc'
const app = 'learn-stage-0123456789abc'
const api = 'https://'+app+'-abc.australiaeast-01.azurewebsites.net'
const site = 'https://new-site-1234.3.azurestaticapps.net'
const target = {id:'/subscriptions/'+subscription+'/resourceGroups/rg-learner-api-stage/providers/Microsoft.Resources/deployments/api-stage',
  app,api,site,state:'Succeeded',test:false}
const alert = {enabled:true,thresholdType:'Actual',threshold:80,operator:'GreaterThanOrEqualTo',contactEmails:['private@example.invalid']}
const budget = {category:'Cost',timeGrain:'Monthly',amount:5,notifications:{actual80:alert},
  timePeriod:{startDate:'2026-12-01',endDate:'2027-12-01'}}
const publish = ['/release','--publish']

function stub() {
  const calls = [], checks = []
  const responses = [target,new URL(api).hostname,new URL(site).hostname,budget,{}]
  const options = {
    expectedSubscription:subscription,now:Date.parse('2026-12-20'),verify:dir=>dir+'/learner-api.zip',
    az(...args) {
      calls.push(args)
      const response = responses.shift()
      if (response instanceof Error) throw response
      return response
    },
    check(args){checks.push(args);return {ok:true}}
  }
  return {calls,checks,responses,options}
}

test('verify the exact worker checksum and reject subsequent changes before Azure reads',async t=>{
  const dir = mkdtempSync(join(tmpdir(),'release-'))
  t.after(()=>rmSync(dir,{recursive:true,force:true}))
  const path = join(dir,'learner-api.zip')
  writeFileSync(path,'worker')
  writeFileSync(path+'.sha256',createHash('sha256').update('worker').digest('hex')+'  learner-api.zip\n')
  assert.equal(packagePath(dir),path)
  writeFileSync(path,'changed')
  const {options,calls} = stub()
  const result = await release([dir,'--publish'],{...options,verify:packagePath})
  assert.equal(result.failure,'package')
  assert.equal(calls.length,0)
})

test('preview checks deployed hosts and budget without publishing or smoke testing',async()=>{
  const {options,calls,checks} = stub()
  assert.deepEqual(await release(['/release'],options),{ok:true,published:false,api,site})
  assert.deepEqual(calls.map(args=>args[0]),['deployment','rest','rest','rest'])
  assert.ok(calls.slice(1).every(args=>args[2]==='get' && args[4].includes('/resourceGroups/rg-learner-api-stage/')))
  assert.match(calls[2][4],/staticSites\/swa-learn-stage-0123456789abc\?/)
  assert.match(calls[3][4],/budgets\/learner-api-staging\?/)
  assert.deepEqual(checks,[])
})

test('refuse drifted deployments, incorrect hosts and expired or missing alerts before any write',async()=>{
  for (const [index,change] of [
    [0,{...target,id:target.id.replace(subscription,subscription.replace('123','456'))}],
    [0,{...target,state:'Failed'}],[0,{...target,test:true}],
    [1,'private.azurewebsites.net'],[2,'live.3.azurestaticapps.net'],
    [3,{...budget,amount:50}],[3,{...budget,timePeriod:{...budget.timePeriod,endDate:'2026-12-10'}}],
    [3,{...budget,notifications:{actual80:{...alert,enabled:false}}}],[3,new Error('private')]
  ]) {
    const {options,responses,calls,checks} = stub()
    responses[index] = change
    const result = await release(publish,options)
    assert.equal(result.failure,index===3?'budget':'deployment')
    assert.ok(calls.every(args=>args[0]!=='functionapp'))
    assert.deepEqual(checks,[])
    assert.doesNotMatch(JSON.stringify(result),/private/)
  }
})

test('publish and rollback use the checked archive unchanged and require a disabled smoke result',async()=>{
  for (const ok of [true,false]) {
    const {options,calls,checks} = stub()
    options.check = args=>{checks.push(args);return {ok}}
    const result = await release(publish,options)
    assert.equal(result.ok,ok)
    assert.equal(result.published,true)
    assert.deepEqual(calls.at(-1),['functionapp','deployment','source','config-zip','--subscription',subscription,
      '--resource-group','rg-learner-api-stage','--name',app,'--src','/release/learner-api.zip','--build-remote','false'])
    assert.deepEqual(checks,[[api,site,'disabled']])
  }
})
