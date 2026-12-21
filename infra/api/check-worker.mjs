// Run the published .NET package in disposable Core Tools hosts. All HTTP
// requests stay on loopback. The CI runner needs no Azure login or learner.
import assert from 'node:assert/strict'
import {spawn} from 'node:child_process'
import {randomUUID} from 'node:crypto'
import {cp, mkdtemp, readdir, readFile, rm, writeFile} from 'node:fs/promises'
import {tmpdir} from 'node:os'
import {join, resolve} from 'node:path'
import {setTimeout as sleep} from 'node:timers/promises'

const [dir] = process.argv.slice(2)
assert(dir, 'Specify the published Learner.Api directory')
const source = resolve(dir)
const files = await readdir(source, {recursive:true})
assert(!files.some(file=>/(^|\/)local\.settings(?:\.[^/]+)?\.json$/i.test(file)), 'Remove local settings from the release')
for (const name of ['host.json','Learner.Api.dll','functions.metadata','worker.config.json']) {
  assert(files.includes(name), 'Missing published file '+name)
}
const config = JSON.parse(await readFile(join(source,'worker.config.json'),'utf8'))
assert(config.description.language==='dotnet-isolated', 'Expected a .NET isolated package')

const ids = new Set()
async function request(origin, mode, path, method='GET') {
  const start = performance.now()
  const res = await fetch(origin+'/api/v1/'+path, {
    method, redirect:'error', signal:AbortSignal.timeout(10000)
  })
  const journal = path.startsWith('sync/')
  const enabled = journal ? mode==='journal' : mode!=='disabled'
  const status = path==='health' ? 200 : enabled ? 401 : 503
  assert.equal(res.status,status,method+' '+path+' returned HTTP '+res.status)
  const id = res.headers.get('x-request-id')
  assert(/^[a-f0-9]{32}$/.test(id) && !ids.has(id), 'Missing or repeated request ID')
  ids.add(id)
  assert(res.headers.get('cache-control')?.split(/,\s*/).includes('no-store'), 'Missing no-store')
  for (const name of ['etag','x-request-id']) {
    assert(res.headers.get('access-control-expose-headers')?.toLowerCase().split(/,\s*/).includes(name),
      'Missing browser access to response headers')
  }
  // Never include a response body or header value in an assertion diagnostic.
  const body = await res.json().catch(()=>{throw Error('Worker returned invalid JSON')})
  if (path==='health') {
    assert(body?.version===1 && body.status==='ok' && body.profiles===(mode==='journal'?'sql':mode), 'Unexpected worker mode')
  } else if (journal) {
    assert.deepEqual(body,{issue:enabled?'expired':'offline'})
    if (enabled) assert.equal(res.headers.get('www-authenticate'),'Bearer')
  } else {
    assert(body?.error?.requestId===id && body.error.code===(enabled?'unauthorized':'unavailable'),
      'Unexpected profile error or request ID')
    if (enabled) assert(res.headers.get('www-authenticate')==='Bearer', 'Missing authentication challenge')
    assert(!res.headers.has('etag') && !('profile' in body) && !('learnerId' in body), 'Profile was disclosed')
  }
  return performance.now()-start
}

async function exercise(mode, port) {
  const root = await mkdtemp(join(tmpdir(),'learner-worker-'))
  const app = join(root,'app')
  let host
  try {
    await cp(source,app,{recursive:true})
    // Only well-formed dummy identifiers. A request without a bearer token
    // must be rejected before discovery. Signed calls use in-process test keys.
    const values = {
      FUNCTIONS_WORKER_RUNTIME:'dotnet-isolated', AzureWebJobsStorage:'',
      AzureWebJobsSecretStorageType:'files', LearnerEnableTestStore:String(mode==='test'),
      LearnerEnableSqlStore:String(mode==='sql'||mode==='journal'),
      LearnerEnableJournal:String(mode==='test'||mode==='journal'), LearnerJournalDeploymentId:randomUUID(),
      LearnerIssuer:'https://local.ciamlogin.com/'+randomUUID()+'/v2.0',
      LearnerAudience:randomUUID(), LearnerClientId:randomUUID()
    }
    // No database is provisioned. Health and unauthenticated requests must
    // complete without opening this deliberately unusable loopback endpoint.
    if (mode==='sql'||mode==='journal')
      values.LearnerSqlConnection = 'Data Source=tcp:127.0.0.1,1;Initial Catalog=LearnerSmoke;Connect Timeout=1;ConnectRetryCount=0'
    await writeFile(join(app,'local.settings.json'),JSON.stringify({IsEncrypted:false,Values:values}))
    const started = performance.now()
    // Do not forward Core Tools logs, connection strings or deployment secrets.
    // Use a separate process group so script failures also stop the worker.
    host = spawn('func',['start','--no-build','--port',String(port),'--timeout','45'],{
      cwd:app, stdio:'ignore', detached:true,
      env:{PATH:process.env.PATH, HOME:root, DOTNET_ROOT:process.env.DOTNET_ROOT,
        DOTNET_CLI_TELEMETRY_OPTOUT:'1', FUNCTIONS_CORE_TOOLS_TELEMETRY_OPTOUT:'1', ...values}
    })
    let failed = false
    host.on('error',()=>{failed=true})
    const origin = 'http://127.0.0.1:'+port
    for (;;) {
      assert(!failed && host.exitCode===null && host.signalCode===null, 'Functions Core Tools failed to start')
      try {
        await request(origin,mode,'health')
        break
      } catch (e) {
        // Only retry before the socket is ready, never a malformed response.
        if (e.cause?.code!=='ECONNREFUSED' || performance.now()-started>=45000) throw e
        await sleep(250)
      }
    }
    const startupMs = Math.round(performance.now()-started)
    const samples = []
    for (let i=0;i<20;i++) samples.push(await request(origin,mode,'health'))
    samples.sort((a,b)=>a-b)
    await request(origin,mode,'profile')
    await request(origin,mode,'profile','PUT')
    for (const op of ['status','challenge','register','push','pull','retire'])
      await request(origin,mode,'sync/'+op,'POST')
    console.log('Local Functions worker',JSON.stringify({mode,anonymousSync:mode==='journal'?401:503,startupMs,warmHealthSamples:samples.length,
      medianMs:+((samples[9]+samples[10])/2).toFixed(2),p95Ms:+samples[18].toFixed(2),
      anonymousGetAndPut:mode==='disabled'?503:401,unexpectedResponses:0}))
  } finally {
    if (host?.pid) {
      try { process.kill(-host.pid,'SIGKILL') } catch (e) { if (e.code!=='ESRCH') throw e }
    }
    await rm(root,{recursive:true,force:true})
  }
}

await exercise('disabled',7071)
await exercise('test',7072)
await exercise('sql',7073)
await exercise('journal',7074)
await exercise('sql',7075)
await exercise('disabled',7076)
