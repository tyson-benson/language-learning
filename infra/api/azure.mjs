import {execFileSync} from 'node:child_process'

export const group = 'rg-learner-api-stage'
const deployment = /^\/subscriptions\/([a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12})\/resourceGroups\/rg-learner-api-stage\/providers\/Microsoft\.Resources\/deployments\/api-stage$/i

export function cli(...args) {
  const publish = args[0]==='functionapp'
  const out = execFileSync('az',[...args,'--only-show-errors','--output',publish?'none':'json'],{
    encoding:'utf8', stdio:['ignore','pipe','pipe'], timeout:publish ? 300000 : 30000
  })
  return out.trim() ? JSON.parse(out) : null
}

export function stagingTarget(az) {
  const result = az('deployment','group','show','-g',group,'-n','api-stage',
    '--query','{id:id,app:properties.outputs.appName.value,api:properties.outputs.apiOrigin.value,site:properties.outputs.siteOrigin.value,state:properties.provisioningState,test:properties.parameters.enableTestStore.value}')
  const subscription = deployment.exec(result.id)?.[1]
  if (!subscription || typeof result.app!=='string' || !/^learn-stage-[a-z0-9]{13}$/.test(result.app))
    throw Error('Invalid staging deployment')
  const scope = 'https://management.azure.com/subscriptions/'+subscription+'/resourceGroups/'+group+'/providers/'
  return {...result,subscription,scope}
}
