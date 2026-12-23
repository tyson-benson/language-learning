// Reproduce tap-to-playing and transfer costs without cloud credentials.
import {chromium, webkit} from 'playwright'
import assert from 'node:assert/strict'
import {once} from 'node:events'
import {readFile} from 'node:fs/promises'
import {createServer} from 'node:http'
import {extname, resolve, sep} from 'node:path'

const name = process.argv[2] ?? 'chromium'
const engine = {chromium,webkit}[name]
const repeats = Number(process.env.SAMPLES ?? 20)
assert.ok([chromium,webkit].includes(engine) && Number.isSafeInteger(repeats) && repeats > 0)
const root = resolve('dist/site')
const html = await readFile(resolve(root,'index.html'),'utf8')
assert.match(html,/id="learning-shell"/,'Run npm run build first')
assert.doesNotMatch(html,/name="learning-media" content="blob"/,'Use npm run build for the bundled timing check')
const types = {'.css':'text/css','.html':'text/html; charset=utf-8','.mp3':'audio/mpeg',
  '.js':'text/javascript','.woff':'font/woff','.svg':'image/svg+xml','.webmanifest':'application/manifest+json','.png':'image/png','.webp':'image/webp'}
const delay = 100
let requests = []
const server = createServer(async (req,res)=>{
  const transfers = requests
  const path = new URL(req.url,'http://localhost').pathname
  const file = resolve(root,path==='/' ? 'index.html' : '.'+path)
  if (!file.startsWith(root+sep)) return res.writeHead(403).end()
  const data = await readFile(file).catch(()=>null)
  if (!data) return res.writeHead(404).end()
  const range = req.headers.range?.match(/^bytes=(\d+)-(\d*)$/)
  const start = Number(range?.[1] || 0)
  const end = Math.min(data.length-1, Number(range?.[2] || Infinity))
  if (start>end) return res.writeHead(416).end()
  const bytes = data.subarray(start,end+1)
  const reply = ()=>{
    if (res.destroyed) return
    const headers = {'Content-Type':types[extname(file)] || 'application/octet-stream',
      'Cache-Control':'no-store','Content-Length':bytes.length,'Accept-Ranges':'bytes'}
    if (range) headers['Content-Range']='bytes '+start+'-'+end+'/'+data.length
    if (file.endsWith('.mp3')) transfers.push(bytes.length)
    res.writeHead(range?206:200,headers).end(bytes)
  }
  if (file.endsWith('.mp3') || path.includes('/packages/')) setTimeout(reply,delay)
  else reply()
})

const mobile = name==='webkit'
const routes = {
  podcast:'',
  exercise:'?lesson=B01-01',
  slow:'?lesson=badge-mix-up'
}
async function sample(browser,task,warm) {
  const page = await browser.newPage(mobile ?
    {viewport:{width:390,height:844},isMobile:true,hasTouch:true} : {viewport:{width:1220,height:930}})
  try {
    page.setDefaultTimeout(8000)
    await page.addInitScript(warm=>{
      if (!warm) Object.defineProperty(navigator,'connection',{value:{saveData:true}})
      const play = HTMLMediaElement.prototype.play
      let started
      document.addEventListener('click',()=>{
        started = performance.now()
        window.sample = null
      },true)
      HTMLMediaElement.prototype.play=function(){
        const click = started
        this.addEventListener('playing',()=>{
          if (click !== undefined && click === started && !window.sample)
            window.sample = {ms:Math.round(performance.now()-click),cached:this.src.startsWith('blob:')}
        },{once:true})
        return play.call(this)
      }
    },warm)
    requests = []
    await page.goto('http://127.0.0.1:'+server.address().port+'/'+routes[task])
    const activate = control=>mobile ? control.tap() : control.click()
    const player = page.locator('studio-player')
    let button
    if (task==='podcast') {
      button = page.locator('studio-learn .recording').filter({hasText:'The badge mix-up'})
      await button.focus()
    } else if (task==='exercise') {
      button = page.locator('studio-arrival [data-session="B01-01"] [data-ar="hear"][data-line="0"]')
    } else {
      await player.locator('#pod-title').waitFor()
      await page.waitForTimeout(delay*2)
      await activate(player.locator('[data-chapter="1"]'))
      await page.waitForFunction(()=>window.sample)
      button = player.locator('[data-take="practice"]')
    }
    await button.waitFor()
    // Fixed think time applies to both policies. Measure only after the click.
    await page.waitForTimeout(delay*4)
    await activate(button)
    await page.waitForFunction(()=>window.sample)
    const {ms,cached} = await page.evaluate(()=>window.sample)
    assert.equal(cached,warm,task+' did not use the expected source')
    await page.waitForTimeout(delay*2)
    const result = {ms, requests:requests.length, bytes:requests.reduce((a,b)=>a+b,0)}
    if (task!=='exercise') assert.equal(await player.locator('h1').innerText(),'The badge mix-up')
    if (task==='slow') {
      assert.equal(await button.getAttribute('aria-pressed'),'true')
      await activate(player.locator('details.pod-transcript summary'))
      const cue = player.locator('[data-cue="3"]')
      await activate(cue)
      await player.locator('[data-cue="3"][aria-current="true"]').waitFor()
      await page.waitForFunction(()=>Number(document.querySelector('#pod-seek').value)>9)
    }
    return result
  } finally { await page.close() }
}

server.listen(0,'127.0.0.1')
await once(server,'listening')
let browser
try {
  browser = await engine.launch({executablePath:process.env[name.toUpperCase()+'_PATH']})
  console.log('Angular bundled',name,browser.version(),mobile?'mobile viewport':'desktop',repeats,'samples per case')
  for (const task of Object.keys(routes)) {
    const results = {cold:[],warm:[]}
    for (let i=0;i<repeats;i++) {
      for (const policy of ['cold','warm']) results[policy].push(await sample(browser,task,policy==='warm'))
    }
    for (const [policy,rows] of Object.entries(results)) {
      const percentile = (key,p=.5)=>rows.map(r=>r[key]).sort((a,b)=>a-b)[Math.ceil(rows.length*p)-1]
      console.log(task,policy,{medianMs:percentile('ms'),p95Ms:percentile('ms',.95),
        requests:percentile('requests'),bytes:percentile('bytes')})
    }
  }
} finally {
  await browser?.close()
  server.close()
}
