// Run after npm run build. Compare the full opt-in view with a four-control
// DOM baseline at phone width. Excludes the shared bridge, course and player.
import {readFile} from 'node:fs/promises'
import {createServer} from 'node:http'
import {once} from 'node:events'
import {gzipSync} from 'node:zlib'
import assert from 'node:assert/strict'
import {chromium, webkit} from 'playwright'
import {build} from 'esbuild'

async function bundle(file, globalName) {
  const result = await build({entryPoints:['tools/dashboard-'+file+'.ts'], bundle:true,
    format:'iife', globalName, minify:true, target:'es2022', write:false})
  return result.outputFiles[0].text
}
const index = await readFile('dist/site/index.html','utf8')
const file = index.match(/data-dashboard="(dashboard-[a-f0-9]+\.js)"/)[1]
const scripts = new Map([
  ['/angular', gzipSync(await readFile('dist/site/'+file))],
  ['/reference', gzipSync(await bundle('reference','LearningDashboard'))]
])
const fixture = await bundle('fixture','fixture')
const server = createServer((req,res)=>{
  const script = scripts.get(req.url)
  if (script) return res.writeHead(200, {'Content-Type':'text/javascript','Content-Encoding':'gzip'}).end(script)
  const path = req.url.slice('/run'.length)
  if (!scripts.has(path)) return res.writeHead(404).end()
  res.writeHead(200, {'Content-Type':'text/html; charset=utf-8'}).end(`<!doctype html>
    <meta name="viewport" content="width=device-width"><learning-dashboard></learning-dashboard>
    <script>${fixture}
    const host = document.querySelector('learning-dashboard')
    const script = document.createElement('script')
    script.src = '${path}'
    const start = performance.now()
    window.ready = new Promise((resolve,reject)=>{
      script.onload = () => resolve(LearningDashboard.mount(host, fixture.studio))
      script.onerror = () => reject(Error('Renderer unavailable'))
      document.head.append(script)
    }).then(view=>{
      window.addEventListener('offline', () => view.refresh())
      for (const el of host.querySelectorAll('button, select')) el.getBoundingClientRect()
      return performance.now()-start
    })</script>`)
})
const engine = process.argv[2] ?? 'chromium'
const browser = await ({chromium,webkit})[engine].launch({executablePath:process.env[engine.toUpperCase()+'_PATH']})
try {
  server.listen(0,'127.0.0.1')
  await once(server,'listening')
  const measurements = []
  for (let round=0; round<7; round++) {
    for (const path of round%2 ? [...scripts.keys()].reverse() : scripts.keys()) {
      const page = await browser.newPage({viewport:{width:390,height:844},hasTouch:true})
      page.setDefaultTimeout(5000)
      await page.goto('http://127.0.0.1:'+server.address().port+'/run'+path)
      const ms = await page.evaluate(()=>window.ready)
      assert.ok(Number.isFinite(ms))
      measurements.push({path, ms})
      const resume = page.getByRole('button',{name:'Resume practice',exact:true})
      await resume.press('Enter')
      await page.getByRole('button',{name:/3 due for review/}).press('Space')
      const course = page.getByRole('combobox',{name:'Course'})
      assert.equal(await course.inputValue(),'ja-test')
      await course.selectOption('fr-test')
      assert.deepEqual(await page.evaluate(()=>fixture.actions),['session-1','review','fr-test'])
      await page.context().setOffline(true)
      await page.getByRole('status').filter({hasText:'Offline · Progress saved on this device only'}).waitFor()
      await page.close()
    }
  }
  for (const [path, bytes] of scripts) {
    const ms = measurements.filter(m=>m.path===path).map(m=>m.ms).sort((a,b)=>a-b)
    console.log(engine, path, bytes.length, 'bytes gzip, median script request through layout', ms[3].toFixed(1), 'ms (7 samples)')
  }
} finally {
  server.close()
  await browser.close()
}
