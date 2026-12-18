// One-time Aobane import. Restricted to the approved repository and a dedicated
// ops branch. Reruns inventory open and closed issues and preserve human edits.
const {appendFileSync} = require('node:fs')
const {setTimeout:sleep} = require('node:timers/promises')
const {build,wave} = require('./production/ja-aobane/plan.cjs')
const repo = 'tyson-benson/language-learning'
const path = 'https://api.github.com/repos/'+repo+'/issues'
const pace = 9500
const log = line=>console.log(new Date().toISOString(),line)

async function publish(records,request,progress=log) {
  const byKey = new Map(records.map(row=>[row.key,row]))
  const found = new Map()
  const created = new Set()
  const list = async()=>{
    const seen = new Map()
    for (let page=1;;page++) {
      const items = await request('?state=all&sort=created&direction=asc&per_page=100&page='+page)
      for (const item of items) {
        if (item.pull_request) continue
        const key = /<!-- aobane:([A-Z0-9-]+) -->/.exec(item.body||'')?.[1]
        const titleKey = /^\[JA ([A-Z0-9-]+)\]/.exec(item.title)?.[1]
        if (byKey.has(titleKey) && titleKey!==key) throw Error('Check marker on #'+item.number)
        if (!byKey.has(key)) continue
        if (seen.has(key)) throw Error('Ambiguous duplicate '+key)
        seen.set(key,{number:item.number,id:item.id})
      }
      if (items.length<100) break
    }
    return seen
  }
  for (const [key,value] of await list()) found.set(key,value)
  progress('Preflight found '+found.size+' of '+records.length+' issues.')
  const checkParent = async (item,parent)=>{
    const actual = await request('/'+item.number+'/parent',undefined,true)
    if (actual && actual.id!==parent.id) throw Error('Conflicting parent on #'+item.number)
    if (!actual) {
      await request('/'+parent.number+'/sub_issues',{sub_issue_id:item.id,replace_parent:false})
      const linked = await request('/'+item.number+'/parent')
      if (linked.id!==parent.id) throw Error('Parent link failed on #'+item.number)
    }
  }
  for (const row of records) {
    const parent = row.parent && found.get(row.parent)
    if (row.parent && !parent) throw Error('Parent missing for '+row.key)
    let item = found.get(row.key)
    if (!item) {
      const payload = {title:row.title,body:row.body}
      if (parent) {
        payload.parent_issue_id = parent.id
        payload.body = payload.body.replace('Parent module **','Parent module #'+parent.number+' · **')
      }
      item = await request('',payload)
      if (!item.id || !item.number || item.title!==row.title || item.body!==payload.body)
        throw Error('Check response for '+row.key)
      found.set(row.key,{number:item.number,id:item.id})
      created.add(row.key)
    }
    // Existing children may have been created by a different client. Validate
    // every link without overwriting any unrelated parent or human changes.
    if (parent) await checkParent(item,parent)
    progress(row.key+' #'+item.number+' · '+found.size+'/'+records.length+' inventoried')
  }
  const final = await list()
  if (final.size!==records.length) throw Error('Final issue inventory incomplete')
  for (const [key,item] of found) if (final.get(key)?.id!==item.id) throw Error('Check final issue '+key)
  return {created:created.size,verified:final.size,children:records.filter(r=>r.parent).length}
}

let nextWrite = 0
async function api(url,payload,missingOK=false) {
  for (let attempt=0;attempt<8;attempt++) {
    if (payload) {
      await sleep(Math.max(0,nextWrite-Date.now()))
      nextWrite = Date.now()+pace
    }
    const response = await fetch(path+url,{
      method:payload?'POST':'GET',redirect:'error',signal:AbortSignal.timeout(60000),
      headers:{Authorization:'Bearer '+process.env.GH_TOKEN,Accept:'application/vnd.github+json',
        'Content-Type':'application/json','X-GitHub-Api-Version':'2026-03-10','User-Agent':'Aobane-production-import'},
      body:payload?JSON.stringify(payload):undefined
    })
    if (missingOK && response.status===404) return null
    if (response.ok) return response.json()
    const msg = (await response.json().catch(()=>({}))).message||''
    const retry = response.headers.get('retry-after')
    const limited = response.status===429 || (response.status===403 && (retry||/rate limit|abuse/i.test(msg)))
    // A write with an ambiguous outcome is never posted a second time.
    // On a failed job use Re-run failed jobs, which performs a fresh inventory.
    if (!limited && (payload || response.status<500))
      throw Error('GitHub '+response.status+' '+url+' '+msg.slice(0,180))
    const reset = response.headers.get('x-ratelimit-remaining')==='0'
      ? +response.headers.get('x-ratelimit-reset')*1000-Date.now()+5000 : 0
    const wait = Math.max(reset,Number(retry)*1000,Math.min(600000,(limited?65000:2500)*2**attempt))
    log('GitHub '+response.status+' · retry in '+Math.ceil(wait/1000)+' seconds')
    await sleep(wait)
  }
  throw Error('GitHub retry budget exhausted')
}

if (require.main===module) {
  if (!process.env.GH_TOKEN || process.env.GITHUB_REPOSITORY!==repo ||
      process.env.GITHUB_REF!=='refs/heads/ops/aobane-1272') throw Error('Import is restricted to the approved ops branch')
  const plan = build()
  const rows = [...plan.modules.keys()].flatMap(k=>wave(plan,k))
  if (rows.length!==1272||plan.modules.size!==212||new Set(rows.map(r=>r.key)).size!==1272)
    throw Error('Expected the approved set of 212 modules and 1,060 episodes')
  publish(rows,api).then(result=>{
    const note = 'Verified '+result.verified+' Aobane issues and '+result.children+' episode links. Created '+result.created+' issues in this run.'
    appendFileSync(process.env.GITHUB_STEP_SUMMARY,note+'\n')
    log(note)
  }).catch(error=>{console.error(error.message);process.exitCode=1})
}
module.exports=publish
