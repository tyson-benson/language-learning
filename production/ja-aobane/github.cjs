// From the repository root, pipe one module's JSON issue array into
// node production/ja-aobane/github.cjs [--project NUMBER] [--apply]
// Default preview is offline. Apply needs gh authenticated to github.com with issue
// write access, plus project scope for an existing tyson-benson user project.
// Run one batch at a time. After an interruption rerun the same input. Keep each
// hidden aobane marker intact when editing an issue, even if the issue is closed.
const {readFileSync} = require('node:fs')
const {spawnSync} = require('node:child_process')
const {parseArgs} = require('node:util')

const owner = 'tyson-benson'
const repo = owner+'/language-learning'
const issues = 'repos/'+repo+'/issues'
const markers = body => Array.from((body || '').matchAll(/<!--\s*aobane:([\w-]+)\s*-->/g),m=>m[1])

function gh(args, data) {
  const result = spawnSync('gh',args,{
    input:data && JSON.stringify(data), encoding:'utf8', maxBuffer:32*1024*1024,
    env:{...process.env,GH_HOST:'github.com',GH_PROMPT_DISABLED:'1'}
  })
  if (result.error) throw result.error
  if (result.status !== 0) {
    const error = new Error(result.stderr.trim() || 'GitHub CLI failed')
    error.status = Number(/HTTP (\d{3})/.exec(result.stderr)?.[1])
    throw error
  }
  return result.stdout.trim()
}

function batch(records) {
  if (!Array.isArray(records) || records.length < 2) throw Error('Expected one module with episodes')
  const parents = records.filter(row=>row.parent===null)
  const key = parents[0]?.key
  if (parents.length!==1 || !/^[FSL]?[BIA]\d{2,}$/.test(key)) throw Error('Expected one module key')
  const rows = [parents[0], ...records.filter(row=>row.parent!==null)]
  const seen = new Set()
  for (const row of rows) {
    if (row.parent!==null && (row.parent!==key || !new RegExp('^'+key+'-E[0-9]{2,}$').test(row.key)))
      throw Error('Episode does not belong to '+key)
    if (seen.has(row.key)) throw Error('Duplicate input key '+row.key)
    if (!row.title?.trim() || typeof row.body!=='string' || markers(row.body).join()!==row.key)
      throw Error('Missing title or incorrect issue marker for '+row.key)
    seen.add(row.key)
  }
  return rows
}

function run(records,args,call=gh) {
  const {values:{apply,project}} = parseArgs({args,options:{apply:{type:'boolean'},project:{type:'string'}}})
  if (project!==undefined && !/^[1-9]\d*$/.test(project)) throw Error('Expected a positive project number')
  const rows = batch(records)
  if (!apply) return rows.map(row=>'Preview · '+row.key+' · '+row.title)

  // Read every page, including closed issues. PRs share the issues endpoint.
  const list = call(['api',issues+'?state=all&per_page=100','--paginate','--jq',
    '.[] | select(.pull_request == null) | {id,number,title,body} | @json'])
  const found = new Map()
  for (const line of list.split('\n').filter(Boolean)) {
    const item = JSON.parse(line)
    const keys = markers(item.body)
    for (const {key,title} of rows) {
      if (keys.includes(key)) {
        if (keys.length!==1 || found.has(key)) throw Error('Ambiguous issue marker for '+key)
        found.set(key,item)
      } else if (item.title===title || item.title.startsWith('[JA '+key+']')) {
        throw Error('Check the missing or changed marker on #'+item.number)
      }
    }
  }
  const linked = new Set()
  for (const {key,parent} of rows.slice(1)) {
    const child = found.get(key)
    if (!child) continue
    try {
      const existing = JSON.parse(call(['api',issues+'/'+child.number+'/parent']))
      if (existing.id!==found.get(parent)?.id) throw Error(key+' already belongs to another parent')
      linked.add(key)
    } catch (error) {
      if (error.status!==404) throw error
    }
  }
  const projectArgs = [project,'--owner',owner,'--format','json']
  if (project) call(['project','view',...projectArgs])
  const post = (path,data) => JSON.parse(call(['api',path,'--method','POST','--input','-'],data))
  const report = []
  for (const {key,parent,title,body} of rows) {
    const previous = found.get(key)
    const item = previous || post(issues,{title,body})
    found.set(key,item)
    if (parent && !linked.has(key)) {
      post(issues+'/'+found.get(parent).number+'/sub_issues',{sub_issue_id:item.id,replace_parent:false})
    }
    const url = 'https://github.com/'+repo+'/issues/'+item.number
    // GitHub returns the existing item if it has already been added to this project.
    if (project) call(['project','item-add',...projectArgs,'--url',url])
    report.push(key+' · '+(previous?'Reused':'Created')+' · '+url)
  }
  return report
}

if (require.main===module) {
  try {
    const records = JSON.parse(readFileSync(0,'utf8').replace(/^\uFEFF/,''))
    console.log(run(records,process.argv.slice(2)).join('\n'))
  } catch (error) {
    console.error(error.message)
    process.exitCode = 1
  }
}
module.exports = run
