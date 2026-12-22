// Both the source tree and the publication tree are independent checks. An
// unreferenced script is still public when the site is copied recursively.
const fs = require('node:fs')
const path = require('node:path')
const vm = require('node:vm')

const retired = [
  ['retired view control', /\b(?:classic-frame|dashboard-open|useClassic|useDashboard|switchView|startClassic|Use classic view)\b/i],
  ['retired selector', /\.(?:station-feature|entry-actions|pod-stops)(?![\w-])/],
  ['retired route', /\bview=(?:classic|dashboard)\b|\.(?:get|set|has)\(\s*['"]view['"]/],
  ['retired renderer', /\bclassic(?:Card|Dialog|Feedback|Player|Reader|Script)\b|\bclassic\s*\(/],
  ['renderer selection', /\b(?:LearningShell|studioView|shell)\??\.enabled\b/],
  ['inline HTML handler', /<[a-z][\w:-]*\b[^<>]*?\son[a-z]+\s*=/i]
]

function inspect(dir, assets) {
  for (const entry of fs.readdirSync(dir,{recursive:true,withFileTypes:true})) {
    if (!entry.isFile() || !/\.(?:[cm]?js|ts|css|x?html?)$/i.test(entry.name)) continue
    const name = path.join(entry.parentPath,entry.name)
    const file = path.relative(dir,name).split(path.sep).join('/')
    if (assets && !assets.delete(file)) throw Error('Unreferenced frontend file '+name)
    const text = fs.readFileSync(name,'utf8')
    for (const [reason,pattern] of retired) {
      const index = text.search(pattern)
      if (index>=0) throw Error(name+':'+text.slice(0,index).split('\n').length+' '+reason)
    }
    // Check the authored course adapters, not the Angular runtime's DOM implementation.
    if (file.startsWith('courses/') && file.endsWith('.js') &&
        /\.(?:innerHTML|outerHTML)\s*\+?=(?!=)|\.insertAdjacentHTML\s*\(/.test(text))
      throw Error('Course adapter writes HTML in '+name)
  }
  if (assets?.size) throw Error('Missing frontend file in '+dir+' '+[...assets].join(', '))
}

function checkFrontend(dir,{platform,compiled=false}={}) {
  const read = file=>fs.readFileSync(path.join(dir,file),'utf8')
  const html = read('index.html')
  const assets = new Set(['index.html'])
  function includeScripts(document) {
    for (const match of document.matchAll(/<script\b[^>]*>/gi)) {
      for (const [,file] of match[0].matchAll(/\s(?:src|data-[\w-]+)=["']([^"'?]+\.js)(?:\?[^"']*)?["']/g)) {
        if (file!=='catalog.js' && !file.startsWith('shared/') &&
            !(compiled && /^[a-z-]+-[a-f0-9]{16}\.js$/.test(file)))
          throw Error('Unexpected frontend entry script '+file)
        assets.add(file)
      }
    }
  }
  includeScripts(html)
  if (compiled) {
    const shells = html.match(/<script\b[^>]*\bid="learning-shell"[^>]*>/g) || []
    if (shells.length!==1 || !/\bsrc="studio-[a-f0-9]{16}\.js"/.test(shells[0]) ||
        !/\bdata-dashboard="dashboard-[a-f0-9]{16}\.js"/.test(shells[0]))
      throw Error('Expected one compiled Angular entry in '+dir)
    // Only staging identity builds include the OAuth response document.
    if (shells[0].includes('data-identity=') && !/\bdata-identity="demo-[a-f0-9]{16}\.js"/.test(shells[0])) {
      assets.add('profile-redirect.html')
      includeScripts(read('profile-redirect.html'))
      if (shells[0].includes('data-account-page="account-study.html"')) {
        const account = read('account-study.html')
        if (account.includes('data-identity=') || !account.includes('id="learning-shell" data-account-study') ||
            !/src="account-boot-[a-f0-9]{16}\.js"/.test(account)) throw Error('Unsafe account entry point')
        assets.add('account-study.html')
        includeScripts(account)
      }
    }
  }
  // The same trusted metadata as the course reader, including lazy lesson packages.
  const catalog = vm.runInNewContext(read('catalog.js')+'\ncatalog')
  for (const course of catalog) {
    for (const file of [...course.scripts,...course.styles]) assets.add(course.root+file)
    if (!course.scripts.includes('session-index.js')) continue
    const ids = vm.runInNewContext(read(course.root+'session-index.js')+'\nObject.keys(sessionRevisions)')
    for (const id of ids) assets.add(course.root+'packages/'+id+'.js')
  }
  inspect(dir,assets)
  if (platform) inspect(platform)
}

module.exports = {checkFrontend}
