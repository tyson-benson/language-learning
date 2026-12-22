// Staging only. Use the two exact Bicep outputs. Never send a profile update.
import {readFileSync} from 'node:fs'

export const functionApp = /^https:\/\/learn-stage-[a-z0-9]{13}(?:-[a-z0-9]+)?(?:\.[a-z0-9-]+)?\.azurewebsites\.net$/
export const staticSite = /^https:\/\/[a-z0-9-]+(?:\.[a-z0-9-]+)?\.azurestaticapps\.net$/
const contains = (res, name, field) =>
  res.headers.get(name)?.toLowerCase().split(',').some(value=>value.trim()===field)

function stdin() {
  if (process.stdin.isTTY) return ''
  return readFileSync(0,'utf8')
}

export async function smoke(args, {request=fetch, readToken=stdin, now=()=>performance.now()}={}) {
  const [api,site,mode,option] = args
  const report = {ok:false, checks:[]}
  const seen = new Set()
  let phase = 'configuration'
  function requireCheck(condition, code) {
    if (!condition) {
      report.failure = {phase,code}
      throw Error(code)
    }
  }

  // Only report known labels, numeric measurements and validated request IDs.
  // Transport errors, response headers, JSON and parser messages can contain secrets.
  async function probe(name, path, headers, verify, method='GET') {
    phase = name
    const check = {name}
    report.checks.push(check)
    const started = now()
    const preflight = !!headers['access-control-request-method']
    try {
      const res = await request(api+'/api/v1/'+path, {
        method:preflight ? 'OPTIONS' : method, headers:{origin:site,...headers},
        redirect:'error', credentials:'omit', signal:AbortSignal.timeout(30000)
      })
      check.status = res.status
      requireCheck(!res.redirected && (res.status<300 || res.status>=400),'redirect')
      if (!preflight) {
        const id = res.headers.get('x-request-id')
        requireCheck(/^[a-f0-9]{32}$/.test(id) && !seen.has(id),'correlation')
        seen.add(id)
        check.requestId = id
        requireCheck(contains(res,'cache-control','no-store'),'cache')
        requireCheck(contains(res,'access-control-expose-headers','x-request-id'),'expose-request-id')
      }
      const origin = res.headers.get('access-control-allow-origin')
      if (headers.origin) {
        requireCheck(origin===null && (res.ok || [400,401,403,404,405].includes(res.status)),'untrusted-origin')
      } else {
        requireCheck(origin===site && !contains(res,'access-control-allow-credentials','true'),'origin')
      }
      if (preflight) {
        await res.body?.cancel()
        verify(res)
      } else {
        requireCheck(containsJson(res),'content-type')
        const body = await res.json().catch(()=>requireCheck(false,'invalid-json'))
        verify(res,body,check.requestId)
      }
    } finally {
      check.durationMs = Math.round(now()-started)
    }
    return check.durationMs
  }

  try {
    requireCheck(functionApp.test(api) && new URL(api).origin===api,'api-origin')
    requireCheck(staticSite.test(site) && new URL(site).origin===site,'site-origin')
    requireCheck(['disabled','test','identity','sql','journal'].includes(mode),'mode')
    requireCheck(args.length===3 || (args.length===4 && mode==='test' && option==='--signed-in'),'arguments')

    // Website identity releases support either authenticated store. Pin the
    // first result so a mixed deployment fails even if both stores require login.
    let store = mode==='journal' ? 'sql' : mode
    const health = (res,body) => {
      if (store==='identity') {
        requireCheck(body?.profiles==='test' || body?.profiles==='sql','health')
        store = body.profiles
      }
      requireCheck(res.status===200 && body?.version===1 && body.status==='ok' && body.profiles===store,'health')
    }
    const first = await probe('first-health','health',{},health)
    const warm = []
    for (let i=0;i<10;i++) warm.push(await probe('warm-health','health',{},health))
    warm.sort((a,b)=>a-b)
    report.healthMs = {first,warmSamples:warm.length,warmMedian:(warm[4]+warm[5])/2,
      warmP95:warm[Math.ceil(.95*warm.length)-1]}

    for (const method of ['GET','PUT']) {
      const fields = method==='GET' ? ['authorization'] : ['authorization','content-type','if-match']
      const headers = {'access-control-request-method':method,'access-control-request-headers':fields.join(', ')}
      await probe('allow-'+method,'profile',headers,res=>{
        requireCheck(res.ok && contains(res,'access-control-allow-methods',method.toLowerCase()),'method')
        for (const field of fields) requireCheck(contains(res,'access-control-allow-headers',field),'headers')
      })
      if (method==='PUT') {
        await probe('deny-origin','profile',{...headers,origin:'https://untrusted.invalid'},()=>{})
      }
    }

    await probe('anonymous-profile','profile',{},(res,body,id)=>{
      const enabled = store==='test' || store==='sql'
      requireCheck(res.status===(enabled ? 401 : 503),'profile-status')
      requireCheck(!enabled || contains(res,'www-authenticate','bearer'),'challenge')
      requireCheck(body?.error?.requestId===id &&
        body.error.code===(enabled ? 'unauthorized' : 'unavailable') && !res.headers.has('etag') &&
        !('learnerId' in body) && !('profile' in body),'error-contract')
    })

    if (mode==='journal') {
      const fields = ['authorization','content-type','x-learner-device-ticket']
      const preflight = {'access-control-request-method':'POST','access-control-request-headers':fields.join(', ')}
      await probe('allow-sync','sync/status',preflight,res=>{
        requireCheck(res.ok && contains(res,'access-control-allow-methods','post'),'method')
        for (const field of fields) requireCheck(contains(res,'access-control-allow-headers',field),'headers')
      })
      await probe('deny-sync-origin','sync/status',{...preflight,origin:'https://untrusted.invalid'},()=>{})
      // An enabled journal challenges before reading SQL or a request body.
      await probe('anonymous-sync','sync/status',{},(res,body)=>{
        requireCheck(res.status===401 && contains(res,'www-authenticate','bearer'),'challenge')
        requireCheck(body?.issue==='expired' && Object.keys(body).length===1,'journal-contract')
      },'POST')
    }

    if (option==='--signed-in') {
      phase = 'stdin'
      const token = readToken().trim()
      requireCheck(/^[A-Za-z0-9._~+/-]+=*$/.test(token),'token')
      await probe('signed-in-profile','profile',{authorization:'Bearer '+token},(res,body)=>{
        requireCheck(res.status===200,'profile-status')
        requireCheck(contains(res,'access-control-expose-headers','etag') &&
          /^"[a-f0-9]{32}"$/.test(res.headers.get('etag')),'etag')
        requireCheck(typeof body?.learnerId==='string' && body.learnerId.length>0 &&
          (body.profile===null || body.profile?.version===1),'profile-contract')
      })
    }
    report.ok = true
  } catch (error) {
    const code = phase==='stdin' ? 'token' : error?.name==='TimeoutError' ? 'timeout' : 'transport'
    report.failure ??= {phase,code}
  }
  return report
}

function containsJson(res) {
  return res.headers.get('content-type')?.split(';')[0].trim().toLowerCase()==='application/json'
}

if (import.meta.main) {
  const report = await smoke(process.argv.slice(2))
  console.log(JSON.stringify(report))
  if (!report.ok) process.exitCode = 1
}
