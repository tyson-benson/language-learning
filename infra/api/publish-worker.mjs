// App-scoped Flex OneDeploy. The operator verifies the budget, expected
// access policy and both staging origins before authorizing this job.
import {randomUUID} from 'node:crypto'
import {readFileSync} from 'node:fs'
import {setTimeout as sleep} from 'node:timers/promises'
import {cli,group} from './azure.mjs'
import {packagePath} from './package.mjs'
import {functionApp,staticSite,smoke} from './smoke.mjs'

const guid = /^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/i

function repository(az,subscription,api) {
  const host = new URL(api).hostname
  const [app] = host.match(/^learn-stage-[a-z0-9]{13}/)
  const id = '/subscriptions/'+subscription+'/resourceGroups/'+group+'/providers/Microsoft.Web/sites/'+app
  const site = az('rest','--method','get','--url','https://management.azure.com'+id+'?api-version=2024-11-01',
    '--subscription',subscription,'--query','{id:id,host:properties.defaultHostName,ssl:properties.hostNameSslStates}')
  const repos = site.ssl.filter(entry=>entry.hostType==='Repository')
  const expected = host.replace('.', '.scm.')
  if (site.id.toLowerCase()!==id.toLowerCase() || site.host!==host ||
      repos.length!==1 || repos[0].name!==expected) throw Error()
  return 'https://'+expected
}

// Match the accepted deployment ID. A stale or concurrent success from
// /latest must never mark this particular package as deployed.
async function waitForDeployment(scm,headers,id,request,pause) {
  const deadline = AbortSignal.timeout(450000)
  let seen = false
  for (let attempt=0;attempt<225;attempt++) {
    await pause(2000)
    const response = await request(scm+'/api/deployments/latest',{
      method:'GET',headers,redirect:'error',credentials:'omit',
      signal:AbortSignal.any([deadline,AbortSignal.timeout(20000)])
    })
    if (response.status===404 && !seen && attempt<15) continue
    if (![200,202].includes(response.status) || response.redirected) throw Error()
    const current = await response.json()
    if (current.id?.toLowerCase()!==id) {
      if (seen || attempt>=15) throw Error()
      continue
    }
    seen = true
    if (current.status===4) return
    if (![0,1,2].includes(current.status)) throw Error()
  }
  throw Error()
}

export async function publishWorker(args,{az=cli,subscription=process.env.AZURE_SUBSCRIPTION_ID,
  request=fetch,pause=sleep,check=smoke,load=dir=>readFileSync(packagePath(dir))}={}) {
  const [directory,api,site,mode='disabled'] = args
  let phase = 'arguments', published = false
  try {
    if (![3,4].includes(args.length) || !['disabled','sql','journal'].includes(mode) || !directory || !guid.test(subscription) || !functionApp.test(api) ||
        !staticSite.test(site) || new URL(api).origin!==api || new URL(site).origin!==site) throw Error()
    if (mode!=='disabled' && (api!=='https://learn-stage-3mlwzpgyj3hei.azurewebsites.net' ||
        site!=='https://victorious-pond-040e23300.6.azurestaticapps.net')) throw Error()
    phase = 'package'
    const body = load(directory)
    phase = 'target'
    const scm = repository(az,subscription,api)
    phase = 'authentication'
    // App Service token only. Keep it in memory and never follow redirects.
    const token = az('account','get-access-token','--subscription',subscription,
      '--resource','https://appservice.azure.com','--query','accessToken')
    if (typeof token!=='string' || !/^[a-zA-Z0-9._~+\/-]+=*$/.test(token)) throw Error()
    const headers = {authorization:'Bearer '+token,'cache-control':'no-cache',
      'user-agent':'learner-api-stage','x-ms-client-request-id':randomUUID()}
    phase = 'upload'
    // A disconnect after sending the archive leaves publication uncertain.
    // Do not automatically repeat the POST or expose SCM diagnostics.
    published = null
    const response = await request(scm+'/api/publish?RemoteBuild=false&Deployer=learner-api-stage',{
      method:'POST',body,headers:{...headers,'content-type':'application/zip'},
      credentials:'omit',redirect:'error',signal:AbortSignal.timeout(90000)
    })
    if (response.status!==202 || response.redirected) throw Error()
    phase = 'deployment'
    const value = (await response.text()).trim()
    const id = value.startsWith('"') ? JSON.parse(value) : value
    if (typeof id!=='string' || !guid.test(id)) throw Error()
    await waitForDeployment(scm,headers,id.toLowerCase(),request,pause)
    published = true
    phase = 'smoke'
    // Allow HTTP triggers to become available after OneDeploy. Never retry
    // a bad profile mode, a CORS failure or any profile request.
    for (let n=0;n<7;n++) {
      const report = await check([api,site,mode])
      if (report.ok || n===6 || report.failure?.phase!=='first-health' ||
          ![404,502,503,504].includes(report.checks[0]?.status))
        return {ok:report.ok,published,report}
      await pause(10000)
    }
  } catch {
    return {ok:false,published,failure:phase}
  }
}

if (import.meta.main) {
  const result = await publishWorker(process.argv.slice(2))
  console.log(JSON.stringify(result))
  if (!result.ok) process.exitCode = 1
}
