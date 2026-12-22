// Verify anonymous delivery from the learner's origin. Failure blocks the site swap.
const fs = require('node:fs')
const path = require('node:path')
const {destination,mediaPath,mediaIndex,mime,sha256} = require('./build-site.cjs')

function readRelease(siteOrigin, out='dist') {
  if (!/^https:\/\/[a-z0-9.-]+\/?$/i.test(siteOrigin)) throw Error('Supply the HTTPS site origin, without a path or credentials')
  const origin = new URL(siteOrigin).origin
  const {base,files} = JSON.parse(fs.readFileSync(path.join(out,'media-manifest.json'),'utf8'))
  const target = destination(base)
  if (!Array.isArray(files) || !files.length) throw Error('Empty media manifest')
  const seen = new Set()
  for (const f of files) {
    if (!/^[a-f0-9]{64}$/.test(f.sha256) || !f.blob || f.blob!==mediaPath(f.path,f.sha256) ||
        f.type!==mime[path.posix.extname(f.path)] || !Number.isSafeInteger(f.bytes) || f.bytes<1 ||
        seen.has(f.path)) throw Error('Invalid media manifest entry for '+f.path)
    seen.add(f.path)
  }
  // Check that the public shell and the private upload manifest describe the same build.
  const {name,content}=mediaIndex(target.base,files)
  const html=fs.readFileSync(path.join(out,'site','index.html'),'utf8')
  if (!html.includes('<script src="'+name+'" defer></script>') ||
      fs.readFileSync(path.join(out,'site',name),'utf8')!==content)
    throw Error('Media manifest does not match the built site')
  return {...target,files,origin}
}

async function verifyMedia({base,files,origin}, request=fetch) {
  async function verify(f) {
    const url=base+'/'+f.blob
    const fail = reason=>{ throw Error(f.path+' failed '+reason) }
    async function load(range) {
      const headers = {Origin:origin}
      if (range) headers.Range='bytes=0-0'
      const response=await request(url,{headers,redirect:'error',signal:AbortSignal.timeout(60000)})
      if (response.status!==(range ? 206 : 200)) fail('HTTP '+response.status+(range ? ' for a range request' : ''))
      if (response.headers.get('access-control-allow-origin')!==origin) fail('CORS for '+origin)
      if (response.headers.get('content-type')?.split(';')[0]!==f.type) fail('content type')
      // A long-lived cache is safe only because the URL carries the file digest.
      // Check existing blobs as well as those uploaded by this run.
      if (!range) {
        const cache=(response.headers.get('cache-control') ?? '').toLowerCase().split(',').map(x=>x.trim()).sort()
        if (cache.join(',')!=='immutable,max-age=31536000,public') fail('Cache-Control')
      }
      if (range && response.headers.get('content-range')!=='bytes 0-0/'+f.bytes) fail('Content-Range')
      const bytes=Buffer.from(await response.arrayBuffer())
      if (bytes.length!==(range ? 1 : f.bytes)) fail('byte count')
      return bytes
    }
    const bytes=await load(false)
    if (sha256(bytes)!==f.sha256) fail('SHA-256')
    if (f.type==='audio/mpeg' && (await load(true))[0]!==bytes[0]) fail('seek probe')
  }
  // Bound parallel requests and memory use for a full release verification.
  for (let i=0;i<files.length;i+=6) await Promise.all(files.slice(i,i+6).map(verify))
  return files.length
}

if (require.main===module) {
  const release=readRelease(process.argv[2])
  verifyMedia(release).then(count=>console.log('Verified '+count+' public media files including cache policy for '+release.origin))
}

module.exports={readRelease,verifyMedia}
