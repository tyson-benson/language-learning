// Node adapter for the same trusted classic scripts used by ZIP and hosted courses.
// The catalogue selects local files. The ID supplied by the caller never becomes a path.
const {readFileSync} = require('node:fs')
const {join} = require('node:path')
const vm = require('node:vm')

const readWeb = file => readFileSync(join(__dirname,'../web',file),'utf8')

function registerPackages(context,course,read=readWeb) {
  for (const id of vm.runInContext('Object.keys(sessionRevisions)',context)) {
    const filename = course.root+'packages/'+id+'.js'
    vm.runInContext(read(filename),context,{filename})
    // Registration checks the revision. Also catch a file that registers the wrong ID.
    vm.runInContext('SessionPackages.get('+JSON.stringify(id)+')',context)
  }
}

function readCourse(id,read=readWeb) {
  const context = vm.createContext({})
  const catalog = vm.runInContext(read('catalog.js')+'\ncatalog',context,{filename:'catalog.js'})
  const course = catalog.find(c=>c.id===id)
  if (!course?.content?.length) throw Error('No headless course reader for '+id)
  for (const file of course.content) {
    const filename = course.root+file
    vm.runInContext(read(filename),context,{filename})
  }
  registerPackages(context,course,read)
  return vm.runInContext('CourseReader',context)
}

module.exports = {readCourse,registerPackages}
