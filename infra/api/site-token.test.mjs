import {test} from 'node:test'
import assert from 'node:assert/strict'
import {stageToken} from './site-token.mjs'

const subscription = 'aaaaaaaa-bbbb-cccc-dddd-eeeeeeeeeeee'
const group = 'rg-learner-api-stage', name = 'swa-learn-stage-3mlwzpgyj3hei'
const id = '/subscriptions/'+subscription+'/resourceGroups/'+group+'/providers/Microsoft.Web/staticSites/'+name
const site = {id,host:'victorious-pond-040e23300.6.azurestaticapps.net',plan:'Free'}
const token = 'a'.repeat(60)+'-b'

test('publication requests only the verified staging token', () => {
  const calls = []
  assert.equal(stageToken(subscription,(...args)=>{
    calls.push(args)
    return calls.length===1 ? site : token
  }),token)
  assert.equal(calls[0][4],'https://management.azure.com'+id+'?api-version=2025-03-01')
  assert.deepEqual(calls[1],['staticwebapp','secrets','list','--resource-group',group,'--name',name,
    '--subscription',subscription,'--query','properties.apiKey'])
  assert.equal(calls.length,2)
})

test('refuse an unexpected target before requesting any secret', () => {
  let calls = 0
  assert.throws(()=>stageToken('unknown',()=>calls++))
  assert.equal(calls,0)
  for (const wrong of [{id:id+'2'},{host:'example.azurestaticapps.net'},{plan:'Standard'}]) {
    calls = 0
    assert.throws(()=>stageToken(subscription,()=>{calls++;return {...site,...wrong}}))
    assert.equal(calls,1)
  }
})

test('reject empty, structured or multiline CLI output', () => {
  for (const value of [null,'',{},token+'\nother=1',token+'\r',token+'%0A']) {
    assert.throws(()=>stageToken(subscription,command=>command==='rest'?site:value))
  }
})
