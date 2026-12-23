// Only read assets from this one staging site. Guest, simulated and real
// sign-in builds share the Angular bundles but have different entry points.
import {createHash} from 'node:crypto'
import {readFileSync,readdirSync} from 'node:fs'
import {join} from 'node:path'
import {setTimeout as sleep} from 'node:timers/promises'

const stage = 'https://victorious-pond-040e23300.6.azurestaticapps.net'
const api = 'https://learn-stage-3mlwzpgyj3hei.azurewebsites.net'
const callback = 'profile-redirect.html'
const root = 'dist/site'

function safeCallback(headers) {
  return !headers.has('cross-origin-opener-policy') && !headers.has('refresh') &&
    headers.get('x-content-type-options')?.toLowerCase()==='nosniff' &&
    headers.get('cache-control')?.split(',').some(s=>/^(no-cache|no-store)$/i.test(s.trim()))
}

function localAssets(mode,read,list) {
  const assets = new Map()
  function add(file) {
    const body = read(file)
    if (!body.length) throw Error()
    assets.set(file,body)
    return body.toString('utf8')
  }
  // Read names exclusively from the local build. Never follow URLs from a response.
  function script(tag,attribute,prefix) {
    const matches = [...tag.matchAll(new RegExp('\\s'+attribute+'="([^"]*)"','g'))]
    if (matches.length!==1) throw Error()
    const file = matches[0][1]
    if (!new RegExp('^'+prefix+'-[a-f0-9]{16}\\.js$').test(file)) throw Error()
    const source = add(file)
    const hash = createHash('sha256').update(assets.get(file)).digest('hex').slice(0,16)
    if (file!==prefix+'-'+hash+'.js') throw Error()
    return source
  }
  const index = add('index.html')
  const tags = index.match(/<script id="learning-shell"[^>]*>/g)
  if (tags?.length!==1 || index.includes('name="learning-media"')) throw Error()
  if ((index.match(/\sdata-identity\s*=/gi) ?? []).length!==(mode==='guest'?0:1)) throw Error()
  if (mode!=='demo' && /demo-[^"'\s>]*\.js/i.test(index)) throw Error()
  const [tag] = tags
  script(tag,'src','studio')
  script(tag,'data-dashboard','dashboard')
  script(tag,'data-learner','learner')
  script(tag,'data-verification','verification')
  const journal = mode==='journal'
  if (journal!==tag.includes('data-account-page="account-study.html"')) throw Error()
  if (mode==='identity' || journal) {
    // The opt-in build injects both bare origins into PROFILE_AUTH.
    const settings = 'webOrigin:"'+stage+'",apiOrigin:"'+api+'"'
    const identity = script(tag,'data-identity','identity')
    if (!identity.includes(settings) || identity.includes('/journal.sync')!==journal) throw Error()
    if (journal) {
      const study = add('account-study.html')
      if (!study.includes('data-account-study') || /data-(identity|account-page)=/.test(study)) throw Error()
      const boots = study.match(/<script\b[^>]* src="account-boot-[^"]+"[^>]*>/g)
      if (boots?.length!==1) throw Error()
      script(boots[0],'src','account-boot')
      script(tag,'data-travel','travel')
      script(tag,'data-worker','travel-worker')
      const pack = JSON.parse(add('travel.json'))
      if (pack.version!==2 || !Array.isArray(pack.lessons) || !pack.lessons.length ||
          pack.revision!==createHash('sha256').update(JSON.stringify([pack.lessons,pack.assets])).digest('hex') ||
          !assets.has(pack.worker) || !pack.worker.startsWith('travel-worker-') ||
          pack.assets.some(item=>/profile-redirect|\.auth\/|\/api\//i.test(item.url))) throw Error()
      for (const [path,bytes] of assets) {
        if (path==='travel.json' || path===pack.worker) continue
        const file = pack.assets.find(item=>item.path===path)
        if (!file || file.url!==path || file.group!=='shared' ||
            file.sha256!==createHash('sha256').update(bytes).digest('hex')) throw Error()
      }
    }
    const page = add(callback)
    const scripts = page.match(/<script\b[^>]*>/gi)
    if (scripts?.length!==1 || !page.includes('<meta name="referrer" content="no-referrer">') ||
        /http-equiv|<base\b/i.test(page)) throw Error()
    script(scripts[0],'src','profile-redirect')
    const config = JSON.parse(read('staticwebapp.config.json'))
    const headers = new Headers(config.globalHeaders)
    for (const route of config.routes ?? []) {
      if (route.route==='/'+callback)
        for (const [key,value] of Object.entries(route.headers ?? {})) headers.set(key,value)
    }
    if (!safeCallback(headers)) throw Error()
  } else {
    if (/profile-redirect|identity-[^"'\s>]*\.js/i.test(index)) throw Error()
    if (mode==='demo') {
      const demo = script(tag,'data-identity','demo')
      const origin = '"'+stage+'"'
      if (!demo.includes(origin) || /https?:\/\//i.test(demo.replaceAll(origin,''))) throw Error()
      for (const bytes of assets.values()) {
        if (/\.azurewebsites\.net\b|\.ciamlogin\.com\b|login\.microsoftonline\.com\b|msal|profile-redirect/i.test(bytes.toString('utf8')))
          throw Error()
      }
    } else if (/data-identity/i.test(index)) throw Error()
    assets.set(callback,null) // Azure must also have removed the previous callback.
  }
  if (list().some(file=>/^(demo-|identity-|profile-redirect|account-study[.]html|account-boot-|msal[.-])/i.test(file) && !assets.get(file))) throw Error()
  return assets
}

async function verify(file,expected,request) {
  try {
    const path = file==='index.html' ? '/' : '/'+file
    const res = await request(stage+path,{method:'GET',credentials:'omit',redirect:'error',
      cache:'no-store',referrerPolicy:'no-referrer',signal:AbortSignal.timeout(10000)})
    const type = res.headers.get('content-type')?.split(';')[0].trim().toLowerCase()
    let code
    if (res.redirected || res.status>=300 && res.status<400) code = 'redirect'
    else if (res.status!==(expected ? 200 : 404)) code = 'status'
    else if (expected && (file.endsWith('.html') ? type!=='text/html' :
      file.endsWith('.json') ? type!=='application/json' : !['text/javascript','application/javascript'].includes(type))) code = 'content-type'
    else if (expected && file===callback && !safeCallback(res.headers)) code = 'callback-headers'
    if (code || !expected) await res.body?.cancel()
    else if (!expected.equals(Buffer.from(await res.arrayBuffer()))) code = 'content'
    if (code) return {file,code,status:res.status}
  } catch {
    // Keep response bodies, headers and transport diagnostics out of CI logs.
    return {file,code:'transport'}
  }
}

export async function checkSite(args,{request=fetch,pause=sleep,
  read=file=>readFileSync(join(root,file)),list=()=>readdirSync(root)}={}) {
  const [mode,option] = args
  if (!['guest','demo','identity','journal'].includes(mode) || !(args.length===1 || (args.length===2 && option==='--local')))
    return {ok:false,failure:{code:'arguments'}}
  let assets
  try { assets = localAssets(mode,read,list) }
  catch { return {ok:false,mode,failure:{code:'local-build'}} }
  if (option==='--local') return {ok:true,mode,local:true}
  // A deployment can propagate one asset at a time. Require a complete pass
  // in the same attempt, including the rollback check for the old callback.
  for (let attempts=1;attempts<=10;attempts++) {
    const checks = await Promise.all(Array.from(assets,([file,expected])=>verify(file,expected,request)))
    const failure = checks.find(Boolean)
    if (!failure) return {ok:true,mode,stage,attempts,checks:checks.length}
    if (attempts===10) return {ok:false,mode,stage,attempts,failure}
    await pause(6000)
  }
}

if (import.meta.main) {
  const result = await checkSite(process.argv.slice(2))
  console.log(JSON.stringify(result))
  if (!result.ok) process.exitCode = 1
}
