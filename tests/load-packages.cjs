const vm = require('node:vm')
const {registerPackages} = require('../tools/course-reader.cjs')

// Browser simulations preload packages unless testing lazy fetch and retry.
module.exports = function preload(context,course) {
  registerPackages(context,course)
  vm.runInContext("const meetRen=audioLessons.get('meet-ren').chapters",context)
}
