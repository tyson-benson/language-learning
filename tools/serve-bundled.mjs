import {readFile} from 'node:fs/promises'
import {extname, resolve, sep} from 'node:path'

const types = {'.html':'text/html; charset=UTF-8','.css':'text/css','.js':'text/javascript',
  '.webmanifest':'application/manifest+json','.png':'image/png','.webp':'image/webp','.svg':'image/svg+xml','.woff':'font/woff','.mp3':'audio/mpeg'}
export const origin = 'http://127.0.0.1'

// Serve a local build, including the ranges requested by the media element.
// The cutover rehearsal can change the build behind a single isolated origin.
export function bundledFiles(currentRoot,errors) {
  return {
    url:/^https?:\/\//,
    handle:async route=>{
      const root = currentRoot()
      const request = route.request()
      const url = new URL(request.url())
      const file = resolve(root,url.pathname==='/' ? 'index.html' : '.'+url.pathname)
      if (url.origin!==origin || !file.startsWith(root+sep)) {
        errors.push('Unexpected request to '+url.origin)
        return route.abort()
      }
      const bytes = await readFile(file).catch(()=>null)
      if (!bytes) return route.fulfill({status:404})
      const contentType = types[extname(file)]
      const range = request.headers().range?.match(/^bytes=(\d+)-(\d*)$/)
      const headers = {'cache-control':'no-store','accept-ranges':'bytes'}
      if (!range) return route.fulfill({headers,contentType,body:bytes})
      const first = Number(range[1])
      const last = Math.min(bytes.length-1,Number(range[2] || bytes.length-1))
      if (first>last) return route.fulfill({status:416})
      headers['content-range'] = 'bytes '+first+'-'+last+'/'+bytes.length
      return route.fulfill({status:206,headers,contentType,body:bytes.subarray(first,last+1)})
    }
  }
}
