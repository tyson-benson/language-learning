// Publish only the checked main-branch worker to the isolated stage.
// This command never provisions resources or turns on profile storage.
import {createHash} from 'node:crypto'
import {readFileSync} from 'node:fs'
import {resolve} from 'node:path'
import {cli,group,stagingTarget} from './azure.mjs'
import {functionApp,staticSite,smoke} from './smoke.mjs'

export function packagePath(directory) {
  const path = resolve(directory,'learner-api.zip')
  const digest = createHash('sha256').update(readFileSync(path)).digest('hex')
  if (readFileSync(path+'.sha256','utf8').trim()!==digest+'  learner-api.zip')
    throw Error('Invalid release checksum')
  return path
}

export async function release(args,{az=cli,check=smoke,verify=packagePath,
  expectedSubscription=process.env.AZURE_SUBSCRIPTION_ID,now=Date.now()}={}) {
  const [directory,option] = args
  let phase = 'arguments'
  try {
    if (!directory || !expectedSubscription || !(args.length===1 || (args.length===2 && option==='--publish')))
      throw Error()
    phase = 'package'
    const path = verify(directory)
    phase = 'deployment'
    const {app,api,site,subscription,scope,state,test} = stagingTarget(az)
    if (subscription.toLowerCase()!==expectedSubscription.toLowerCase() || state!=='Succeeded' || test!==false ||
        !functionApp.test(api) || !staticSite.test(site) ||
        !api.startsWith('https://'+app)) throw Error()
    const origin = (resource,version,field)=>'https://'+az('rest','--method','get','--url',
      scope+'Microsoft.Web/'+resource+'?api-version='+version,'--query','properties.'+field)
    if (origin('sites/'+app,'2024-11-01','defaultHostName')!==api ||
        origin('staticSites/swa-'+app,'2025-03-01','defaultHostname')!==site) throw Error()

    phase = 'budget'
    const budget = az('rest','--method','get','--url',
      scope+'Microsoft.Consumption/budgets/learner-api-staging?api-version=2024-08-01','--query','properties')
    const alert = budget.notifications.actual80
    if (budget.category!=='Cost' || budget.timeGrain!=='Monthly' || !(budget.amount>0 && budget.amount<=5) ||
        !(Date.parse(budget.timePeriod.startDate)<=now && Date.parse(budget.timePeriod.endDate)>now) ||
        !alert.enabled || alert.thresholdType!=='Actual' || alert.threshold!==80 ||
        alert.operator!=='GreaterThanOrEqualTo' || !alert.contactEmails?.length) throw Error()

    if (!option) return {ok:true,published:false,api,site}
    phase = 'publish'
    az('functionapp','deployment','source','config-zip','--subscription',subscription,
      '--resource-group',group,'--name',app,'--src',path,'--build-remote','false')
    phase = 'smoke'
    const report = await check([api,site,'disabled'])
    return {ok:report.ok,published:true,api,site,report}
  } catch {
    // CLI diagnostics can include URLs, budget contacts and credentials.
    return {ok:false,failure:phase}
  }
}

if (import.meta.main) {
  const report = await release(process.argv.slice(2))
  console.log(JSON.stringify(report))
  if (!report.ok) process.exitCode = 1
}
