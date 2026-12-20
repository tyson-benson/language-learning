// Publish only the checked main-branch worker to the isolated stage.
// This command never provisions resources or turns on profile storage.
import {cli,stagingTarget} from './azure.mjs'
import {functionApp,staticSite} from './smoke.mjs'
import {packagePath} from './package.mjs'
import {publishWorker} from './publish-worker.mjs'

export async function release(args,{az=cli,publish=publishWorker,verify=packagePath,
  expectedSubscription=process.env.AZURE_SUBSCRIPTION_ID,now=Date.now()}={}) {
  const [directory,option] = args
  let phase = 'arguments'
  try {
    if (!directory || !expectedSubscription || !(args.length===1 || (args.length===2 && option==='--publish')))
      throw Error()
    phase = 'package'
    verify(directory)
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
    if (budget.filter || budget.category!=='Cost' || budget.timeGrain!=='Monthly' || !(budget.amount>0 && budget.amount<=5) ||
        !(Date.parse(budget.timePeriod.startDate)<=now && Date.parse(budget.timePeriod.endDate)>now) ||
        !alert.enabled || alert.thresholdType!=='Actual' || alert.threshold!==80 ||
        alert.operator!=='GreaterThanOrEqualTo' || !alert.contactEmails?.length) throw Error()

    if (!option) return {ok:true,published:false,api,site}
    phase = 'publish'
    return await publish([directory,api,site],{az,subscription})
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
