const { readFileSync } = require('node:fs')
const { join } = require('node:path')
const vm = require('node:vm')

// Browser behaviour tests exercise the views as well as the shared content reader.
const read = file => readFileSync(join(__dirname,'../web',file),'utf8')
const course = vm.runInNewContext(read('catalog.js')+';catalog').find(c=>c.id==='ja-aobane')
const context = vm.createContext({icon:()=>''})
for (const file of course.scripts) {
  if (!['app.js','audio.js','arrivals.js','study-times.js'].includes(file))
    vm.runInContext(read(course.root+file),context,{filename:file})
}
require('./load-packages.cjs')(context,course)
module.exports = vm.runInContext(`({...CourseReader, WordGuide, lessonMixes, Foundations, Ways, meetRen, sequenceFor})`,context)
