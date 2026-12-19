// Run after checking word cuts against a new or replaced performance.
// The test suite checks these fingerprints without needing FFmpeg in CI.
const { readFileSync, writeFileSync } = require('node:fs')
const { join } = require('node:path')
const { createHash } = require('node:crypto')
const { execFileSync } = require('node:child_process')
const { GuideData } = require('../tools/course-reader.cjs').readCourse('ja-aobane')

const files = new Set()
for (const { audio, pronunciations } of GuideData.lines.values()) {
  files.add(audio.file.split('?')[0])
  for (const [file] of Object.values(pronunciations || {})) files.add(file.split('?')[0])
}
const rows = [...files].sort().map(file=>{
  const path = join(__dirname,'../web/courses/ja/aobane',file)
  const hash = createHash('sha256').update(readFileSync(path)).digest('hex').slice(0,12)
  const pcm = execFileSync('ffmpeg',['-v','error','-i',path,'-ac','1','-ar','16000','-f','s16le','-'],
    {maxBuffer:32*1024*1024})
  const ms = Math.round(pcm.length / 32)
  return '  '+JSON.stringify(file)+': '+JSON.stringify({hash,ms})
})
writeFileSync(join(__dirname,'../courses/ja/aobane/shared/word-recordings.json'),'{\n'+rows.join(',\n')+'\n}\n')
