// Produce either an offline-capable site or a static shell with immutable Blob URLs.
// Build from expanded files. Only dist/site is ever sent to Static Web Apps.
const fs = require('node:fs')
const path = require('node:path')
const {createHash} = require('node:crypto')
const {parseArgs} = require('node:util')

const sha256 = data => createHash('sha256').update(data).digest('hex')
const mime = {'.mp3':'audio/mpeg', '.webp':'image/webp'}

function destination(base) {
  // A public endpoint only. A connection string, SAS or signed query must never enter the site.
  const match = /^https:\/\/([a-z0-9]{3,24})\.blob\.core\.windows\.net\/([a-z0-9](?:[a-z0-9-]{1,61})[a-z0-9])\/?$/.exec(base)
  if (!match || match[2].includes('--')) throw Error('Expected a public Azure Blob HTTPS container URL without credentials or query')
  return {account:match[1], container:match[2], base:base.replace(/\/$/,'')}
}

function mediaPath(file, hash) {
  const ext = path.posix.extname(file)
  // Theme backgrounds referenced by CSS remain local, including in the offline build.
  if (ext!=='.mp3' && !(ext==='.webp' && /^courses\/[^/]+\/[^/]+\/.+\//.test(file))) return
  if (!/^courses\/(?:[A-Za-z0-9_-][A-Za-z0-9_.-]*\/){2,}[A-Za-z0-9_-][A-Za-z0-9_.-]*$/.test(file))
    throw Error('Unexpected media path '+file)
  return file.slice(0,-ext.length)+'.'+hash+ext
}

function mediaIndex(base, files) {
  const urls = Object.fromEntries(files.map(f=>[f.path, base+'/'+f.blob]))
  const content = 'globalThis.LEARNING_MEDIA = Object.freeze('+JSON.stringify(urls)+')\n'
  return {name:'media-'+sha256(content).slice(0,16)+'.js',content}
}

// The production folder also holds editorial notes and may contain unreleased
// artwork. Only mount sheets referenced by the learner-facing profile data.
function castSheets(source) {
  const root = 'courses/ja/aobane/'
  const project = path.resolve(source,'..')
  const profiles = path.join(project,root,'shared/cast-profiles.json')
  if (!fs.existsSync(profiles)) return []
  const names = new Set()
  return JSON.parse(fs.readFileSync(profiles,'utf8')).map(({sheet})=>{
    if (typeof sheet!=='string' || !/^[a-z][a-z0-9-]*$/.test(sheet) || names.has(sheet))
      throw Error('Invalid or duplicate cast sheet '+sheet)
    names.add(sheet)
    const file = root+'cast/'+sheet+'.webp'
    const from = path.join(project,'production/ja-aobane/cast',sheet+'.webp')
    if (fs.existsSync(path.join(source,file))) throw Error('Duplicate cast asset '+file)
    if (!fs.lstatSync(from).isFile()) throw Error('Unexpected cast source '+from)
    return {file,from}
  })
}

function buildSite({source='web', out='dist', mediaBase}={}) {
  const base = mediaBase===undefined ? null : destination(mediaBase).base
  const site = path.join(out,'site'), media = path.join(out,'media')
  const manifest = path.join(out,'media-manifest.json')
  if (!fs.existsSync(path.join(source,'index.html'))) throw Error('Missing site entry point')
  for (const [a,b] of [[source,out],[out,source]]) {
    const relative=path.relative(a,b)
    if (!path.isAbsolute(relative) && !relative.startsWith('..'+path.sep) && relative!=='..')
      throw Error('Keep site sources and build outputs separate')
  }
  for (const name of [site,media,manifest]) fs.rmSync(name,{recursive:true,force:true})

  const files = []
  function publish(file, from) {
    const data = fs.readFileSync(from)
    if (data.subarray(0,42).toString().startsWith('version https://git-lfs.github.com/spec/'))
      throw Error('Expand Git LFS before building '+file)
    const hash = base && sha256(data)
    const blob = base && mediaPath(file,hash)
    const target = blob ? path.join(media,blob) : path.join(site,file)
    if (blob) {
      if (!data.length) throw Error('Empty media '+file)
      files.push({path:file,blob,sha256:hash,bytes:data.length,type:mime[path.posix.extname(file)]})
    }
    fs.mkdirSync(path.dirname(target),{recursive:true})
    fs.writeFileSync(target,data)
  }
  function copy(directory) {
    for (const entry of fs.readdirSync(path.join(source,directory),{withFileTypes:true})) {
      const file = path.posix.join(directory,entry.name)
      if (entry.isDirectory()) { copy(file); continue }
      if (!entry.isFile()) throw Error('Unexpected site entry '+file)
      publish(file,path.join(source,file))
    }
  }
  copy('')
  for (const {file,from} of castSheets(source)) publish(file,from)
  if (base) {
    if (!files.length) throw Error('No media for split publication')
    const index = path.join(site,'index.html')
    const html = fs.readFileSync(index,'utf8')
    const marker = '<script src="catalog.js'
    if (html.split(marker).length!==2) throw Error('Missing or repeated catalogue script')
    const {name,content}=mediaIndex(base,files)
    fs.writeFileSync(path.join(site,name),content)
    fs.writeFileSync(index,html.replace(marker,'<meta name="learning-media" content="blob">\n  <script src="'+name+'" defer></script>\n  '+marker))
    fs.writeFileSync(manifest,JSON.stringify({base,files},null,2)+'\n')
  }
  return {base,files}
}

if (require.main===module) {
  const {values} = parseArgs({options:{'media-base':{type:'string'}}})
  const {checkFrontend} = require('./check-frontend.cjs')
  checkFrontend('web',{platform:'platform'})
  const {base,files} = buildSite({mediaBase:values['media-base']})
  require('node:child_process').execFileSync(process.execPath,['tools/build-shell.mjs'],{stdio:'inherit'})
  checkFrontend('dist/site',{compiled:true})
  console.log(base ? 'Built dist/site with '+files.length+' immutable media URLs' : 'Built self-contained dist/site')
}

module.exports={buildSite,destination,mediaPath,mediaIndex,mime,sha256}
