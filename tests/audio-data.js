const { readFileSync } = require('node:fs')
const { join } = require('node:path')
const vm = require('node:vm')

// Follow the catalogue exactly, skipping browser entry points and the media device.
const read = file => readFileSync(join(__dirname,'../web',file),'utf8')
const course = vm.runInNewContext(read('catalog.js')+';catalog').find(c=>c.id==='ja-aobane')
const context = vm.createContext({icon:()=>''})
for (const file of course.scripts) {
  // The timing generator reads these inputs before its output exists.
  if (!['app.js','audio.js','arrivals.js','study-times.js'].includes(file))
    vm.runInContext(read(course.root+file),context,{filename:file})
}
require('./load-packages.cjs')(context,course)
module.exports = vm.runInContext(`({WordGuide,GuideData,lessonMixes,audioLessons,recordings,
  lessonAudio,scenes,arrivals,cast,Foundations,Ways,tracks,meetRen,sequenceFor,
  levels,courseMap,foundationTopics})`,context)
