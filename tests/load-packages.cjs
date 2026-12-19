const {readFileSync}=require('node:fs')
const {join}=require('node:path')
const vm=require('node:vm')

// Timing, content and interaction tests run synchronously with every package
// available. The loader's network, retry and navigation paths have separate tests.
module.exports = function preload(context,course) {
  for (const id of vm.runInContext('Object.keys(sessionRevisions)',context)) {
    const file=join(__dirname,'../web',course.root,'packages',id+'.js')
    vm.runInContext(readFileSync(file,'utf8'),context,{filename:file})
  }
  vm.runInContext("const meetRen=audioLessons.get('meet-ren').chapters",context)
}
