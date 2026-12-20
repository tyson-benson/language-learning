const test = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')
const os = require('node:os')
const {checkFrontend} = require('../infra/check-frontend.cjs')

const course = 'courses/ja/aobane/'
const hash = '0123456789abcdef'
const script = file=>'<script src="'+file+'"></script>'
const shell = '<script id="learning-shell" src="studio-'+hash+'.js" data-dashboard="dashboard-'+hash+'.js"></script>'

function fixture(t) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(),'frontend-removal-'))
  t.after(()=>fs.rmSync(root,{recursive:true,force:true}))
  const dir = path.join(root,'web'), platform = path.join(root,'platform')
  const put = (file,contents='')=>{
    fs.mkdirSync(path.dirname(path.join(dir,file)),{recursive:true})
    fs.writeFileSync(path.join(dir,file),contents)
  }
  put('index.html',script('catalog.js?v=1')+script('shared/boot.js'))
  put('shared/boot.js','reload.onclick = () => location.reload()')
  put('catalog.js',`const catalog = [{root:'${course}',scripts:['legacy-slots.js','session-index.js','app.js'],styles:['style.css']}]`)
  put(course+'session-index.js',"const sessionRevisions = {'B01-E01-S009':'abc'}")
  put(course+'packages/B01-E01-S009.js')
  put(course+'legacy-slots.js')
  put(course+'app.js',"script.onload = ready; button.addEventListener('click',play)")
  put(course+'style.css','.entry-actions-new { display:flex }')
  return {dir,put,platform}
}

test('reject retired controls, branches and event attributes without banning data migrations or JS callbacks',t=>{
  const {dir,put,platform} = fixture(t)
  checkFrontend(dir)
  for (const [source,reason] of [
    ['if (!studioView?.enabled) showLegacy()',/renderer selection/],
    ['params.get("view")',/retired route/],
    ['location.href="?view=classic"',/retired route/],
    ['function classicPlayer() {}',/retired renderer/],
    ['host.innerHTML = content',/writes HTML/],
    ['const markup = `<button type="button"\n onClick="go()">Go</button>`',/inline HTML handler/]
  ]) {
    put(course+'app.js',source)
    assert.throws(()=>checkFrontend(dir),reason)
  }
  put(course+'app.js')
  for (const selector of ['.station-feature','.entry-actions','.pod-stops']) {
    put(course+'style.css',selector+' { display:none }')
    assert.throws(()=>checkFrontend(dir),/retired selector/)
  }
  put(course+'style.css')
  fs.mkdirSync(platform)
  const template = path.join(platform,'controls.html')
  fs.writeFileSync(template,'<button (click)="go()">Go</button>')
  checkFrontend(dir,{platform})
  fs.writeFileSync(template,'<button (click)="go()">Use classic view</button>')
  assert.throws(()=>checkFrontend(dir,{platform}),/retired view control/)
})

test('inspect the compiled entry, staged identity, media and every recursively copied script or page',t=>{
  const {dir,put} = fixture(t)
  const check = ()=>checkFrontend(dir,{compiled:true})
  const head = script('catalog.js')+script('shared/boot.js')
  assert.throws(check,/compiled Angular entry/)
  put('index.html',head+shell)
  put('studio-'+hash+'.js')
  assert.throws(check,/Missing frontend file.*dashboard/)
  put('dashboard-'+hash+'.js','element.innerHTML = trustedTemplate')
  check()
  for (const file of ['unused.html','shared/old.js',course+'old/style.css',course+'packages/extra.js']) {
    put(file)
    assert.throws(check,/Unreferenced frontend file/)
    fs.unlinkSync(path.join(dir,file))
  }
  put('profile-redirect.html',script('profile-redirect-'+hash+'.js'))
  assert.throws(check,/Unreferenced frontend file/)
  const signIn = shell.replace(' src=', ' data-identity="identity-'+hash+'.js" src=')
  put('profile-redirect-'+hash+'.js')
  put('identity-'+hash+'.js')
  put('media-'+hash+'.js')
  put('index.html',script('media-'+hash+'.js')+head+signIn)
  check()
  put('studio-'+hash+'.js','const frame="classic-frame"')
  assert.throws(check,/retired view control/)
})
