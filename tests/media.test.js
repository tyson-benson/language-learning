const test=require('node:test')
const assert=require('node:assert/strict')
const fs=require('node:fs')
const os=require('node:os')
const path=require('node:path')
const vm=require('node:vm')
const {execFileSync}=require('node:child_process')
const {buildSite,destination}=require('../infra/build-site.cjs')
const {readRelease,verifyMedia}=require('../infra/verify-media.cjs')
const mediaBase='https://lessonstore.blob.core.windows.net/media'
const site='https://example.azurestaticapps.net'
const root='courses/ja/aobane/'

function fixture(t) {
  const dir=fs.mkdtempSync(path.join(os.tmpdir(),'learning-site-'))
  t.after(()=>fs.rmSync(dir,{recursive:true,force:true}))
  const source=path.join(dir,'web'), out=path.join(dir,'dist')
  function put(file,bytes) {
    const name=path.join(source,file)
    fs.mkdirSync(path.dirname(name),{recursive:true})
    fs.writeFileSync(name,bytes)
  }
  put('index.html','<script src="catalog.js?v=8" defer></script>')
  put('catalog.js','const catalog=[]')
  put(root+'audio/intro-0.mp3','sample clip')
  put(root+'lessons/meet-ren/02-station.mp3','sample chapter')
  put(root+'lessons/meet-ren/ren.webp','sample still')
  put(root+'cafe.webp','theme')
  put(root+'packages/S009.js','sample package')
  return {dir,source,out,put}
}

test('a split release resolves local recordings and stills, leaves the theme in place and keeps stable assets immutable',t=>{
  const {source,out,put}=fixture(t)
  const {files}=buildSite({source,out,mediaBase:mediaBase+'/'})
  assert.equal(files.length,3)
  const output=path.join(out,'site')
  const html=fs.readFileSync(path.join(output,'index.html'),'utf8')
  assert.match(html,/<meta name="learning-media" content="blob">/)
  const config=html.match(/src="(media-[\da-f]+\.js)"/)[1]
  assert.ok(html.indexOf(config)<html.indexOf('catalog.js'))
  const context={}
  vm.runInNewContext(fs.readFileSync(path.join(output,config),'utf8'),context)
  for(const item of files) {
    assert.ok(!fs.existsSync(path.join(output,item.path)))
    assert.deepEqual(fs.readFileSync(path.join(out,'media',item.blob)),fs.readFileSync(path.join(source,item.path)))
    assert.equal(context.LEARNING_MEDIA[item.path],mediaBase+'/'+item.blob)
    assert.ok(item.blob.includes(item.sha256))
  }
  for(const name of ['cafe.webp','packages/S009.js']) assert.ok(fs.existsSync(path.join(output,root,name)))
  assert.ok(!fs.existsSync(path.join(output,'media-manifest.json')))
  put(root+'audio/intro-0.mp3','new cut')
  const next=buildSite({source,out,mediaBase})
  assert.equal(next.files.filter((x,i)=>x.blob!==files[i].blob).length,1)
  assert.ok(!fs.existsSync(path.join(output,config)))
  buildSite({source,out})
  for(const item of files) assert.ok(fs.existsSync(path.join(output,item.path)))
  assert.equal(fs.readFileSync(path.join(output,'index.html'),'utf8'),fs.readFileSync(path.join(source,'index.html'),'utf8'))
  for(const name of ['media','media-manifest.json']) assert.ok(!fs.existsSync(path.join(out,name)))
})

test('reject client credentials, arbitrary destinations, unexpanded LFS and inconsistent manifests',t=>{
  for(const base of ['',mediaBase+'?sig=do-not-embed',mediaBase+'#test',mediaBase+'/nested',mediaBase+'/.',
    'https://user@lessonstore.blob.core.windows.net/media','https://example.org/lessons','http://lessonstore.blob.core.windows.net/media'])
    assert.throws(()=>destination(base),/public Azure Blob/)
  const {source,out,put}=fixture(t)
  assert.throws(()=>buildSite({source,out:source,mediaBase}),/separate/)
  buildSite({source,out,mediaBase})
  const name=path.join(out,'media-manifest.json')
  const manifest=JSON.parse(fs.readFileSync(name,'utf8'))
  manifest.files.pop()
  fs.writeFileSync(name,JSON.stringify(manifest))
  assert.throws(()=>readRelease(site,out),/does not match/)
  manifest.files[0].blob='../other-file'
  fs.writeFileSync(name,JSON.stringify(manifest))
  assert.throws(()=>readRelease(site,out),/Invalid media manifest/)
  put(root+'audio/intro-0.mp3','version https://git-lfs.github.com/spec/v1\n')
  assert.throws(()=>buildSite({source,out,mediaBase}),/Git LFS/)
})

test('anonymous checks require matching content, origin, type and seekable MP3s before release',async t=>{
  const {source,out}=fixture(t)
  buildSite({source,out,mediaBase})
  const release=readRelease(site+'/',out)
  const request=mode=>async (url,init)=>{
    assert.equal(init.headers.Origin,site)
    assert.equal(init.redirect,'error')
    const file=release.files.find(x=>url===mediaBase+'/'+x.blob)
    const body=fs.readFileSync(path.join(out,'media',file.blob))
    const headers={'access-control-allow-origin':mode==='cors'?'https://invalid.example':site,'content-type':mode==='type'?'text/html':file.type}
    if (mode==='tampered') body[0]++
    if (init.headers.Range && mode!=='no-range') {
      assert.equal(init.headers.Range,'bytes=0-0')
      assert.equal(file.type,'audio/mpeg')
      headers['content-range']='bytes 0-0/'+(mode==='wrong-size'?1:file.bytes)
      return new Response(body.subarray(0,1),{headers,status:206})
    }
    return new Response(body,{headers})
  }
  assert.equal(await verifyMedia(release,request()),3)
  for(const [mode,reason] of [['cors',/CORS/],['type',/content type/],['tampered',/SHA-256/],
    ['no-range',/range request/],['wrong-size',/Content-Range/]]) {
    await assert.rejects(verifyMedia(release,request(mode)),reason)
  }
})

test('the publisher stages only absent revisions and always verifies the public response',{skip:process.platform==='win32'},t=>{
  const {dir,source,out}=fixture(t)
  const {files}=buildSite({source,out,mediaBase})
  const infra=path.join(dir,'infra')
  fs.mkdirSync(infra)
  for(const name of ['publish-media.sh','build-site.cjs','verify-media.cjs'])
    fs.copyFileSync(path.join(__dirname,'../infra',name),path.join(infra,name))
  const fake=path.join(dir,'az')
  fs.writeFileSync(fake,`#!/usr/bin/env node
const fs=require('node:fs')
const args=process.argv.slice(2)
const opt=k=>args[args.indexOf('--'+k)+1]
if(opt('auth-mode')!=='login'||opt('account-name')!=='lessonstore') process.exit(2)
if(args[2]==='list') console.log(process.env.PREVIOUS)
else if(args[2]==='upload-batch'&&opt('overwrite')==='false'&&opt('destination')==='media'){
 const list=fs.readdirSync(opt('source'),{recursive:true,withFileTypes:true})
 const path=require('node:path')
 for(const f of list) if(f.isFile()) fs.appendFileSync('uploaded',path.relative(opt('source'),path.join(f.parentPath,f.name))+' '+opt('content-type')+'\\n')
}else process.exit(3)
`,{mode:0o755})
  const mock=path.join(dir,'mock-fetch.cjs')
  fs.writeFileSync(mock,`global.fetch=async(url,{headers})=>{
    const blob=url.slice('${mediaBase}/'.length)
    const body=require('node:fs').readFileSync('dist/media/'+blob)
    return new Response(headers.Range?body.subarray(0,1):body,{
      status:headers.Range?206:200,
      headers:{'access-control-allow-origin':'${site}','content-type':blob.endsWith('.mp3')?'audio/mpeg':'image/webp','content-range':'bytes 0-0/'+body.length}
    })
  }`)
  const run=prior=>execFileSync('bash',['infra/publish-media.sh',site],{cwd:dir,encoding:'utf8',
    env:{...process.env,PATH:dir+':'+process.env.PATH,NODE_OPTIONS:'--require ./mock-fetch.cjs',PREVIOUS:JSON.stringify(prior.map(x=>x.blob))}})
  assert.match(run(files.slice(0,1)),/Verified 3 public/)
  const uploaded=()=>fs.readFileSync(path.join(dir,'uploaded'),'utf8').trim().split('\n').sort()
  const expected=files.slice(1).map(x=>x.blob+' '+x.type).sort()
  assert.deepEqual(uploaded(),expected)
  assert.match(run(files),/0 new files/)
  assert.deepEqual(uploaded(),expected)
})
