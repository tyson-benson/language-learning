// Read-only Azure management-plane summary. Never print CLI diagnostics, raw
// responses, deployment IDs, user identities or application logs.
import {cli,stagingTarget} from './azure.mjs'

const count = 'OnDemandFunctionExecutionCount'
const units = 'OnDemandFunctionExecutionUnits'

function total(metrics,name) {
  // The FULL interval returns one aggregate point for the whole time span.
  const matching = metrics.value.filter(m=>m.name?.value===name)
  const [metric] = matching
  const data = metric?.timeseries?.[0]?.data
  const value = data?.[0]?.total
  if (matching.length!==1 || (metric.errorCode && metric.errorCode!=='Success') ||
      metric.timeseries?.length!==1 || data?.length!==1 || !Number.isSafeInteger(value) || value<0)
    throw Error('Missing aggregate')
  return value
}

function cost(result,today) {
  const {columns,rows,nextLink} = result?.properties ?? {}
  if (nextLink) throw Error('Incomplete cost results')
  if (result===null || rows?.length===0) return {status:'pending',preTax:null}
  const names = columns.map(c=>c.name)
  const amount = names.indexOf('PreTaxCost')
  const date = names.indexOf('UsageDate')
  const currency = names.indexOf('Currency')
  let sum = 0
  const days = new Set()
  const code = rows[0][currency]
  const month = Math.floor(today/100)
  if (typeof code!=='string' || !/^[A-Z]{3}$/.test(code)) throw Error('Missing currency')
  for (const row of rows) {
    const day = row[date]
    if (!Number.isInteger(day) || day<=month*100 || day>today || days.has(day) ||
        !Number.isFinite(row[amount]) || row[currency]!==code) throw Error('Invalid cost row')
    days.add(day)
    sum += row[amount]
  }
  if (!Number.isFinite(sum)) throw Error('Invalid total')
  // A previous day's bill, even a zero, is not a current month-to-date total.
  if (!days.has(today)) return {status:'delayed',lastUsageDate:Math.max(...days),preTax:null}
  return {status:'provisional',preTax:sum,currency:code}
}

export function usage(az=cli,now=new Date()) {
  const to = now.toISOString()
  const from = to.slice(0,7)+'-01T00:00:00.000Z'
  const report = {ok:false,from,to,flex:null,cost:{status:'unknown',preTax:null}}
  let target
  try {
    target = stagingTarget(az)
  } catch {
    return {...report,failure:'deployment'}
  }
  const {app,scope} = target
  try {
    const params = new URLSearchParams({'api-version':'2023-10-01',aggregation:'Total',
      metricnames:count+','+units,interval:'FULL',timespan:from+'/'+to})
    const metrics = az('rest','--method','get','--url',
      scope+'Microsoft.Web/sites/'+app+'/providers/Microsoft.Insights/metrics?'+params)
    report.flex = {executions:total(metrics,count),gbSeconds:total(metrics,units)/1024000}
  } catch {
    report.failure = 'metrics'
  }

  // Storage can accrue charges even when the worker has no metric points.
  try {
    // Cost Management uses POST for its read-only query endpoint.
    const result = az('rest','--method','post','--url',scope+'Microsoft.CostManagement/query?api-version=2025-03-01',
      '--body',JSON.stringify({type:'ActualCost',timeframe:'MonthToDate',dataset:{
        granularity:'Daily',aggregation:{totalCost:{name:'PreTaxCost',function:'Sum'}}
      }}))
    report.cost = cost(result,Number(to.slice(0,10).replaceAll('-','')))
  } catch {
    report.failure = report.failure ? 'metrics-and-cost' : 'cost'
  }
  report.ok = report.flex!==null && report.cost.status==='provisional'
  return report
}

if (import.meta.main) {
  const report = usage()
  console.log(JSON.stringify(report))
  if (!report.ok) process.exitCode = 1
}
