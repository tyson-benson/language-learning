import {appendFileSync} from 'node:fs'
import {cli,group} from './azure.mjs'

const site = 'swa-learn-stage-3mlwzpgyj3hei'
const host = 'victorious-pond-040e23300.6.azurestaticapps.net'

export function stageToken(subscription, az = cli) {
  if (!/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(subscription)) throw Error('Subscription')
  const id = '/subscriptions/'+subscription+'/resourceGroups/'+group+'/providers/Microsoft.Web/staticSites/'+site
  const target = az('rest','--method','get','--url','https://management.azure.com'+id+'?api-version=2025-03-01',
    '--subscription',subscription,'--query','{id:id,host:properties.defaultHostname,plan:sku.name}')
  if (target.id?.toLowerCase()!==id.toLowerCase() || target.host!==host || target.plan!=='Free')
    throw Error('Unexpected staging site')
  const token = az('staticwebapp','secrets','list','--resource-group',group,'--name',site,
    '--subscription',subscription,'--query','properties.apiKey')
  if (typeof token!=='string' || !/^[a-zA-Z0-9._+\/-]{32,1024}={0,2}$/.test(token)) throw Error('Deployment token')
  return token
}

if (import.meta.main) {
  try {
    if (process.env.GITHUB_EVENT_NAME!=='workflow_dispatch' || process.env.GITHUB_REF!=='refs/heads/main' ||
        process.env.GITHUB_REPOSITORY!=='tyson-benson/language-learning' || !process.env.GITHUB_OUTPUT)
      throw Error('Workflow context')
    const token = stageToken(process.env.AZURE_SUBSCRIPTION_ID)
    console.log('::add-mask::'+token)
    appendFileSync(process.env.GITHUB_OUTPUT,'token='+token+'\n')
  } catch {
    // CLI errors can contain credentials and subscription details.
    console.error('Unable to verify the staging site or obtain its deployment token.')
    process.exitCode = 1
  }
}
