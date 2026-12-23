import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import test from 'node:test'
import {checkSite} from './check-site.mjs'

const stage = 'https://victorious-pond-040e23300.6.azurestaticapps.net'
const api = 'https://learn-stage-3mlwzpgyj3hei.azurewebsites.net'
const callback = 'profile-redirect.html'
function fixture(mode='guest',alter=()=>{},host=stage,backend=api,demoSource='') {
  const files = {}, requests = [], delays = []
  const standard = {'cache-control':'no-cache','x-content-type-options':'nosniff'}
  function script(name,source=name) {
    const hash = createHash('sha256').update(source).digest('hex').slice(0,16)
    const file = name+'-'+hash+'.js'
    files[file] = Buffer.from(source)
    return file
  }
  const tag = '<script id="learning-shell" src="'+script('studio')+'" data-dashboard="'+script('dashboard')+
    '" data-learner="'+script('learner')+'" data-verification="'+script('verification')+'"'
  let auth = '',worker
  if (mode==='demo') {
    auth = ' data-identity="'+script('demo','location.origin==="'+host+'";'+demoSource)+'"'
  } else if (mode==='identity' || mode==='journal') {
    const scope = mode==='journal' ? ',journalScope:"api://profile/journal.sync"' : ''
    if (scope) {
      const boot = script('account-boot')
      worker = script('travel-worker')
      files['account-study.html'] = Buffer.from('<script src="'+boot+'"></script>'+tag+' data-account-study></script>')
    }
    auth = ' data-identity="'+script('identity','{webOrigin:"'+host+'",apiOrigin:"'+backend+'"'+scope+'}')+'"'
    if (scope) auth+=' data-account-page="account-study.html" data-travel="'+script('travel')+'" data-worker="'+worker+'"'
    files[callback] = Buffer.from('<meta name="referrer" content="no-referrer"><script src="'+
      script('profile-redirect')+'"></script>')
  }
  files['index.html'] = Buffer.from(tag+auth+' defer></script>')
  if (worker) {
    const assets = Object.keys(files).filter(path=>path!==worker && !path.startsWith('profile-redirect'))
      .map(path=>({path,url:path,group:'shared',sha256:createHash('sha256').update(files[path]).digest('hex')}))
    const lessons = [{id:'two-beats',title:'Two beats',path:'lessons/two-beats/'}]
    const revision = createHash('sha256').update(JSON.stringify([lessons,assets])).digest('hex')
    files['travel.json'] = Buffer.from(JSON.stringify({version:2,assets,worker,lessons,revision}))
  }
  files['staticwebapp.config.json'] = Buffer.from(JSON.stringify({globalHeaders:standard}))
  const options = {
    list:()=>Object.keys(files), read:file=>files[file], pause:async ms=>{delays.push(ms)},
    async request(url,init) {
      requests.push({url,...init})
      const file = new URL(url).pathname.slice(1) || 'index.html'
      const type = file.endsWith('.html')?'text/html; charset=utf-8':file==='travel.json'?'application/json':'application/javascript'
      const response = {status:files[file]?200:404,body:files[file],headers:{...standard,'content-type':type}}
      alter(file,response,delays.length+1)
      return new Response(response.body,response)
    }
  }
  return {files,requests,delays,options}
}

test('local checks verify each build mode without making a request',async()=>{
  for (const mode of ['guest','demo','identity','journal']) {
    const {options,requests} = fixture(mode)
    assert.deepEqual(await checkSite([mode,'--local'],options),{ok:true,mode,local:true})
    assert.equal(requests.length,0)
  }
})

test('checks exact bytes on the fixed stage and requires a missing callback in guest and demo',async()=>{
  for (const mode of ['guest','demo','identity','journal']) {
    const {options,requests,files} = fixture(mode)
    const checks = {guest:6,demo:7,identity:8,journal:13}[mode]
    assert.deepEqual(await checkSite([mode],options),{ok:true,mode,stage,attempts:1,checks})
    assert.equal(requests.length,checks)
    assert.deepEqual(requests.map(r=>r.url).sort(),
      [stage+'/',stage+'/'+callback,...Object.keys(files).filter(f=>f.endsWith('.js') || f==='account-study.html' || f==='travel.json').map(f=>stage+'/'+f)].sort())
    for (const call of requests) {
      assert.equal(call.redirect,'error')
      assert.equal(call.credentials,'omit')
      assert.equal(call.cache,'no-store')
      assert.equal(call.method,'GET')
      assert.ok(call.signal instanceof AbortSignal)
    }
  }
})

test('rejects wrong modes, foreign targets and stale or tampered local bundles before network access',async()=>{
  for (const args of [[],['guest','--live'],['identity',stage],['production'],['guest','--local','extra']]) {
    const {requests,options} = fixture()
    assert.equal((await checkSite(args,options)).failure.code,'arguments')
    assert.equal(requests.length,0)
  }
  for (const [mode,build,alter] of [
    ['journal',fixture('identity')],['identity',fixture('journal')],
    ['journal',fixture('journal'),files=>{delete files['account-study.html']}],
    ['journal',fixture('journal'),files=>{delete files['travel.json']}],
    ['journal',fixture('journal'),files=>{
      const pack = JSON.parse(files['travel.json'])
      pack.lessons[0].id = 'replaced'
      files['travel.json'] = Buffer.from(JSON.stringify(pack))
    }],
    ['journal',fixture('journal'),files=>{
      const pack = JSON.parse(files['travel.json'])
      pack.assets.push({path:callback,url:callback})
      pack.revision = createHash('sha256').update(JSON.stringify([pack.lessons,pack.assets])).digest('hex')
      files['travel.json'] = Buffer.from(JSON.stringify(pack))
    }],
    ['journal',fixture('journal'),files=>{files[Object.keys(files).find(f=>f.startsWith('account-boot-'))]=Buffer.from('stale')}],
    ['guest',fixture('identity')],['identity',fixture('guest')],
    ['demo',fixture('identity')],['demo',fixture('guest')],
    ['guest',fixture('demo')],['identity',fixture('demo')],
    ['demo',fixture('demo',undefined,stage+'.invalid')],
    ['demo',fixture('demo'),files=>{files[callback]=Buffer.from('old callback')}],
    ['demo',fixture('demo'),files=>{files[Object.keys(files).find(f=>f.startsWith('demo-'))]=Buffer.from('wrong hash')}],
    ['demo',fixture('demo'),files=>{files['index.html']=Buffer.from(files['index.html']+'<script data-identity="extra"></script>')}],
    ['identity',fixture('identity',undefined,stage+'.invalid')],
    ['identity',fixture('identity',undefined,stage,api+'.invalid')],
    ['guest',fixture(),files=>{files[callback]=Buffer.from('old callback')}],
    ['identity',fixture('identity'),files=>{files[callback]=Buffer.from('<script src="https://other.invalid"></script>')}],
    ['guest',fixture(),files=>{files[Object.keys(files).find(f=>f.startsWith('learner-'))]=Buffer.from('wrong hash')}],
    ['identity',fixture('identity'),files=>{files['staticwebapp.config.json']=Buffer.from('{}')}]
  ]) {
    alter?.(build.files)
    assert.equal((await checkSite([mode],build.options)).failure.code,'local-build')
    assert.equal(build.requests.length,0)
  }
})

test('all modes reject leftover demo files and demo excludes real sign-in artifacts and endpoints',async()=>{
  for (const [mode,file] of [
    ['guest','demo-stale.js'],['identity','demo-stale.js'],['demo','demo-stale.js'],
    ['demo','identity-stale.js'],['demo','profile-redirect-old.js'],['demo','msal-browser.js']
  ]) {
    const {files,options,requests} = fixture(mode)
    files[file] = Buffer.from('stale')
    assert.equal((await checkSite([mode],options)).failure.code,'local-build')
    assert.equal(requests.length,0)
  }
  for (const source of [api,'https://api.example.org','https://other.azurewebsites.net','https://tenant.ciamlogin.com',
    'https://login.microsoftonline.com','@azure/msal-browser','profile-redirect.html']) {
    const {options,requests} = fixture('demo',undefined,stage,api,source)
    assert.equal((await checkSite(['demo'],options)).failure.code,'local-build')
    assert.equal(requests.length,0)
  }
})

test('demo publishing verifies the remote simulation script against local bytes',async()=>{
  const {options} = fixture('demo',(file,res)=>{if (file.startsWith('demo-')) res.body='stale'})
  const result = await checkSite(['demo'],options)
  assert.equal(result.failure.code,'content')
  assert.match(result.failure.file,/^demo-[0-9a-f]{16}\.js$/)
})

test('retries a mixed release and requires all files to agree on one attempt',async()=>{
  const {options,requests,delays} = fixture('identity',(file,res,n)=>{
    if (n===1 && file==='index.html') res.body='old'
    if (n===2 && file.startsWith('identity-')) res.status=404
    if (n===3 && file.startsWith('learner-')) res.body='stale'
    if (n===4 && file.startsWith('profile-redirect-')) res.status=503
  })
  const result = await checkSite(['identity'],options)
  assert.equal(result.ok,true)
  assert.equal(result.attempts,5)
  assert.deepEqual(delays,[6000,6000,6000,6000])
  assert.equal(requests.length,8*5)
})

test('stale callbacks, wrong MIME, redirects and unsafe popup headers fail with bounded, redacted diagnostics',async()=>{
  for (const [mode,code,change] of [
    ['guest','status',res=>{res.status=200;res.body='sensitive'}],
    ['demo','status',res=>{res.status=200;res.body='sensitive'}],
    ['identity','content',res=>{res.body='sensitive'}],
    ['identity','redirect',res=>{res.status=302;res.headers.location='https://sensitive.invalid'}],
    ['identity','content-type',res=>{res.headers['content-type']='application/octet-stream'}],
    ['identity','callback-headers',res=>{res.headers['cross-origin-opener-policy']='same-origin'}],
    ['identity','callback-headers',res=>{res.headers['cache-control']='public, max-age=3600'}],
    ['identity','callback-headers',res=>{delete res.headers['x-content-type-options']}],
    ['identity','transport',()=>{throw Error('sensitive')}]
  ]) {
    const {options,delays} = fixture(mode,(file,res)=>{if (file===callback) change(res)})
    const result = await checkSite([mode],options)
    assert.equal(result.ok,false)
    assert.equal(result.attempts,10)
    assert.equal(delays.length,9)
    assert.equal(result.failure.code,code)
    assert.equal(result.failure.file,callback)
    assert.doesNotMatch(JSON.stringify(result),/sensitive/)
  }
})
