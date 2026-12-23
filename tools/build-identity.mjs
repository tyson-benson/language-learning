import {build} from 'esbuild'
import {createHash} from 'node:crypto'
import {writeFile} from 'node:fs/promises'
import {join} from 'node:path'

const guid = /^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i
const origin = /^https:\/\/(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,63}$/
const validId = value => guid.test(value) && value !== '00000000-0000-0000-0000-000000000000'

// The ordinary site, including extracted ZIPs, has no identity entry point.
export async function buildIdentity(env = process.env, out = 'dist/site') {
  const config = {
    webOrigin:env.LEARNER_WEB_ORIGIN, apiOrigin:env.LEARNER_API_ORIGIN,
    tenant:env.LEARNER_TENANT, tenantId:env.LEARNER_TENANT_ID,
    clientId:env.LEARNER_CLIENT_ID, apiId:env.LEARNER_API_ID
  }
  const journal = env.LEARNER_JOURNAL === '1'
  if (env.LEARNER_JOURNAL && (!journal || env.LEARNER_DEMO || !config.apiId))
    throw Error('Study history requires an explicit staging identity build')
  if (env.LEARNER_DEMO) {
    if (env.LEARNER_DEMO !== '1' || Object.values(config).some(Boolean)) throw Error('Invalid demo configuration')
    return {identity:await bundle('demo', 'demo', {globalName:'LearningIdentity'})}
  }
  if (!Object.values(config).some(Boolean)) return {}
  if (!origin.test(config.webOrigin) || !origin.test(config.apiOrigin) || config.webOrigin === config.apiOrigin ||
    !config.tenant || !/^[a-z0-9]{1,63}$/.test(config.tenant) ||
    ![config.tenantId,config.clientId,config.apiId].every(validId) ||
    new Set([config.tenantId,config.clientId,config.apiId].map(id => id.toLowerCase())).size !== 3) throw Error('Invalid staging learner identity configuration')

  async function bundle(name, entry, options = {}) {
    const result = await build({
      entryPoints:['platform/identity/' + entry + '.ts'], bundle:true, format:'iife', target:'es2022',
      minify:true, write:false, ...options
    })
    const bytes = result.outputFiles[0].contents
    const file = name + '-' + createHash('sha256').update(bytes).digest('hex').slice(0,16) + '.js'
    await writeFile(join(out, file), bytes)
    return file
  }

  // External ID returns a GUID-hosted issuer. Include the tenant ID in the
  // discovery path so MSAL can validate it against this exact directory.
  const authority = 'https://' + config.tenant + '.ciamlogin.com/' + config.tenantId.toLowerCase() + '/'
  const {webOrigin,apiOrigin,clientId,apiId} = config
  const journalScope = journal ? 'api://' + apiId + '/journal.sync' : undefined
  const identity = await bundle('identity', journal ? 'history-browser' : 'browser', {
    globalName:'LearningIdentity', define:{HOSTED_IDENTITY:'true',PROFILE_AUTH:JSON.stringify({webOrigin,apiOrigin,clientId,apiId,authority,journalScope})}
  })
  const bridge = await bundle('profile-redirect', 'redirect')
  await writeFile(join(out, 'profile-redirect.html'), '<!doctype html><html lang="en"><meta charset="utf-8">' +
    '<meta name="referrer" content="no-referrer"><title>Signing in</title><body>' +
    'Checking your session…<script src="' + bridge + '"></script></body></html>\n')
  return {identity}
}
