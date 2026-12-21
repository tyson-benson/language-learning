import {build} from 'esbuild'
import {createHash} from 'node:crypto'
import {writeFile} from 'node:fs/promises'
import {join} from 'node:path'

const guid = /^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i
const origin = /^https:\/\/(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,63}$/
const appId = value => guid.test(value) && value !== '00000000-0000-0000-0000-000000000000'

// The ordinary site, including extracted ZIPs, has no identity entry point.
export async function buildIdentity(env = process.env, out = 'dist/site') {
  const config = {
    webOrigin:env.LEARNER_WEB_ORIGIN, apiOrigin:env.LEARNER_API_ORIGIN, tenant:env.LEARNER_TENANT,
    clientId:env.LEARNER_CLIENT_ID, apiId:env.LEARNER_API_ID
  }
  if (env.LEARNER_DEMO) {
    if (env.LEARNER_DEMO !== '1' || Object.values(config).some(Boolean)) throw Error('Invalid demo configuration')
    return {identity:await bundle('demo', 'demo', {globalName:'LearningIdentity'})}
  }
  if (!Object.values(config).some(Boolean)) return {}
  if (!origin.test(config.webOrigin) || !origin.test(config.apiOrigin) || config.webOrigin === config.apiOrigin ||
    !config.tenant || !/^[a-z0-9]{1,63}$/.test(config.tenant) ||
    !appId(config.clientId) || !appId(config.apiId) ||
    config.clientId.toLowerCase() === config.apiId.toLowerCase()) throw Error('Invalid staging learner identity configuration')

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

  const identity = await bundle('identity', 'browser', {
    globalName:'LearningIdentity', define:{PROFILE_AUTH:JSON.stringify(config)}
  })
  const bridge = await bundle('profile-redirect', 'redirect')
  await writeFile(join(out, 'profile-redirect.html'), '<!doctype html><html lang="en"><meta charset="utf-8">' +
    '<meta name="referrer" content="no-referrer"><title>Signing in</title><body>' +
    'Checking your session…<script src="' + bridge + '"></script></body></html>\n')
  return {identity}
}
