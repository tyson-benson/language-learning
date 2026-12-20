// Node adapter for the same trusted classic scripts used by ZIP and hosted courses.
// The catalogue selects local files. The ID supplied by the caller never becomes a path.
const {readFileSync} = require('node:fs')
const {join} = require('node:path')
const vm = require('node:vm')

const readWeb = file => readFileSync(join(__dirname,'../web',file),'utf8')

function registerPackages(context,course,read=readWeb,{lazy=false}={}) {
  const ids = vm.runInContext('typeof sessionRevisions==="undefined" ? [] : Object.keys(sessionRevisions)',context)
  const files = new Map(ids.map(id=>{
    if (!/^[A-Z]+\d{2,}-E\d{2,}-S\d{3,}$/.test(id)) throw Error('Invalid package ID '+id)
    return [id,course.root+'packages/'+id+'.js']
  }))
  const registry = files.size && vm.runInContext('SessionPackages',context)
  function loadPackage(id) {
    const filename = files.get(id)
    if (!filename) throw Error('Unknown lesson package '+id)
    if (!registry.has(id)) vm.runInContext(read(filename),context,{filename})
    // Registration checks the revision. Also catch a file that registers the wrong ID.
    return registry.get(id)
  }
  if (!lazy) for (const id of files.keys()) loadPackage(id)
  return loadPackage
}

function readCourse(id,read=readWeb,{lazy=false}={}) {
  const context = vm.createContext({})
  const catalog = vm.runInContext(read('catalog.js')+'\ncatalog',context,{filename:'catalog.js'})
  const course = catalog.find(c=>c.id===id)
  if (!course?.content?.length) throw Error('No headless course reader for '+id)
  for (const file of course.content) {
    const filename = course.root+file
    vm.runInContext(read(filename),context,{filename})
  }
  const loadPackage = registerPackages(context,course,read,{lazy})
  const reader = vm.runInContext('CourseReader',context)
  return lazy ? Object.assign(reader,{loadPackage}) : reader
}

module.exports = {readCourse,registerPackages}
