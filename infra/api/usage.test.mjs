import assert from 'node:assert/strict'
import test from 'node:test'
import {usage} from './usage.mjs'

const now = new Date('2026-12-20T01:02:03Z')
const scope = '/subscriptions/12345678-aaaa-bbbb-cccc-123456789abc/resourceGroups/rg-learner-api-stage'
const target = {id:scope+'/providers/Microsoft.Resources/deployments/api-stage',app:'learn-stage-0123456789abc'}
const metric = (value,total)=>({name:{value},errorCode:'Success',timeseries:[{data:[{total}]}]})
const metrics = {value:[metric('OnDemandFunctionExecutionUnits',2560000),metric('OnDemandFunctionExecutionCount',7)]}
const bill = (...rows)=>({properties:{columns:['Currency','UsageDate','PreTaxCost'].map(name=>({name})),rows}})

function record(...results) {
  const calls = []
  const report = usage((...args)=>{
    calls.push(args)
    const value = results.shift()
    if (value instanceof Error) throw value
    return value
  },now)
  return {calls,report}
}

test('reads the UTC month for the deployed staging app and only its group costs',()=>{
  const {calls,report} = record(target,metrics,bill(['AUD',20261220,0.125],['AUD',20261219,0.25]))
  assert.deepEqual(report,{ok:true,from:'2026-12-01T00:00:00.000Z',to:now.toISOString(),
    flex:{executions:7,gbSeconds:2.5},cost:{status:'provisional',preTax:0.375,currency:'AUD'}})
  assert.equal(calls.length,3)
  const [show,read,query] = calls
  assert.deepEqual(show.slice(0,7),['deployment','group','show','-g','rg-learner-api-stage','-n','api-stage'])
  assert.deepEqual(read.slice(0,4),['rest','--method','get','--url'])
  const url = new URL(read[4])
  assert.equal(url.origin,'https://management.azure.com')
  assert.equal(url.pathname,scope+'/providers/Microsoft.Web/sites/'+target.app+'/providers/Microsoft.Insights/metrics')
  assert.equal(url.searchParams.get('timespan'),report.from+'/'+report.to)
  assert.equal(url.searchParams.get('interval'),'FULL')
  assert.deepEqual(query.slice(0,6),['rest','--method','post','--url',
    'https://management.azure.com'+scope+'/providers/Microsoft.CostManagement/query?api-version=2025-03-01','--body'])
  assert.equal(JSON.parse(query[6]).timeframe,'MonthToDate')
})

test('distinguishes reported zero from delayed or absent cost data',()=>{
  const zero = record(target,metrics,bill(['AUD',20261220,0])).report
  assert.equal(zero.ok,true)
  assert.equal(zero.cost.preTax,0)
  for (const data of [null,bill(),bill(['AUD',20261219,0])]) {
    const {report} = record(target,metrics,data)
    assert.equal(report.ok,false)
    assert.equal(report.cost.preTax,null)
    assert.equal(report.cost.status,data?.properties.rows.length?'delayed':'pending')
    assert.equal(report.flex.executions,7)
  }
})

test('refuses incomplete, mixed or malformed billing records without printing raw details',()=>{
  for (const data of [
    {properties:{...bill(['AUD',20261220,0]).properties,nextLink:'sensitive'}},
    bill(['AUD',20261220,0],['USD',20261219,1]),bill(['AUD',20261220,1],['AUD',20261220,2]),
    bill(['AUD',20261220,null]),bill(['AUD',20261130,0]),bill(['sensitive',20261220,1]),
    new Error('sensitive')
  ]) {
    const {report} = record(target,metrics,data)
    assert.equal(report.failure,'cost')
    assert.equal(report.ok,false)
    assert.deepEqual(report.flex,{executions:7,gbSeconds:2.5})
    assert.equal(report.cost.preTax,null)
    assert.doesNotMatch(JSON.stringify(report),/sensitive|12345678/)
  }
})

test('rejects other deployments before querying metrics or cost',()=>{
  for (const data of [{...target,app:'learn-prod-0123456789abc'},
    {...target,id:target.id.replace('rg-learner-api-stage','production')},new Error('sensitive')]) {
    const {calls,report} = record(data)
    assert.equal(calls.length,1)
    assert.equal(report.failure,'deployment')
    assert.doesNotMatch(JSON.stringify(report),/sensitive/)
  }
})

test('retains group charges when the worker has no usable metrics',()=>{
  for (const data of [new Error('sensitive'),null,{value:[]},
      {value:[metrics.value[0],metric('OnDemandFunctionExecutionCount',null)]},
      {value:[metrics.value[0],{...metrics.value[1],errorCode:'Failed'}]}]) {
    const {calls,report} = record(target,data,bill(['AUD',20261220,0.25]))
    assert.equal(calls.length,3)
    assert.equal(report.ok,false)
    assert.equal(report.failure,'metrics')
    assert.equal(report.flex,null)
    assert.deepEqual(report.cost,{status:'provisional',preTax:0.25,currency:'AUD'})
    assert.doesNotMatch(JSON.stringify(report),/sensitive|12345678/)
  }
})

test('reports both failures and suppresses any sensitive diagnostics',()=>{
  const {calls,report} = record(target,new Error('sensitive'),new Error('sensitive'))
  assert.equal(calls.length,3)
  assert.equal(report.ok,false)
  assert.equal(report.failure,'metrics-and-cost')
  assert.equal(report.flex,null)
  assert.deepEqual(report.cost,{status:'unknown',preTax:null})
  assert.doesNotMatch(JSON.stringify(report),/sensitive|12345678/)
})
