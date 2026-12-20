// Staging only. GET and CORS preflight, never a profile update.
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'

const [api, site, mode, option] = process.argv.slice(2)
assert(/^https:\/\/learn-stage-[a-z0-9]{13}(?:-[a-z0-9]+)?(?:\.[a-z0-9-]+)?\.azurewebsites\.net$/.test(api),
  'Use the staging.bicep apiOrigin output')
assert(/^https:\/\/[a-z0-9-]+(?:\.[a-z0-9-]+)?\.azurestaticapps\.net$/.test(site),
  'Use the staging.bicep siteOrigin output')
assert(mode === 'disabled' || mode === 'test', 'Specify disabled or test')
assert(!option || (mode === 'test' && option === '--signed-in'), 'Only test mode accepts --signed-in')

const contains = (res, name, field) =>
  res.headers.get(name)?.toLowerCase().split(/,\s*/).includes(field)

async function check(path, status, headers = {}) {
  const start = performance.now()
  const res = await fetch(api + '/api/v1/' + path, {
    headers: {origin:site, ...headers}, redirect:'error', signal:AbortSignal.timeout(30000)
  })
  const id = res.headers.get('x-request-id')
  assert(/^[a-f0-9]{32}$/.test(id), 'Missing correlation ID')
  console.log('GET', path, res.status, Math.round(performance.now() - start) + 'ms', id)
  assert.equal(res.status, status)
  assert.equal(res.headers.get('access-control-allow-origin'), site)
  assert(contains(res, 'cache-control', 'no-store'))
  assert(contains(res, 'access-control-expose-headers', 'x-request-id'))
  const body = await res.json()
  if (status !== 200) {
    assert(body.error?.requestId === id)
    assert(body.error.code === (status === 401 ? 'unauthorized' : 'unavailable'))
  }
  return {res, body}
}

for (let i = 0; i < 2; i++) {
  const {body} = await check('health', 200)
  assert(body.version === 1 && body.status === 'ok' && body.profiles === mode, 'Unexpected API mode')
}
for (const origin of [site, 'https://untrusted.invalid']) {
  const headers = ['authorization', 'content-type', 'if-match']
  const res = await fetch(api + '/api/v1/profile', {
    method:'OPTIONS', redirect:'error', signal:AbortSignal.timeout(30000),
    headers:{origin, 'access-control-request-method':'PUT', 'access-control-request-headers':headers.join(', ')}
  })
  if (origin === site) {
    assert(res.ok)
    assert.equal(res.headers.get('access-control-allow-origin'), site)
    assert(contains(res, 'access-control-allow-methods', 'put'))
    for (const field of headers) assert(contains(res, 'access-control-allow-headers', field))
  } else {
    assert(!res.headers.has('access-control-allow-origin'), 'Other origin was allowed')
  }
}
await check('profile', mode === 'test' ? 401 : 503)
if (option === '--signed-in') {
  const token = readFileSync(0, 'utf8').trim()
  assert(token && !/\s/.test(token), 'Pipe a staging access token on stdin')
  const {res, body} = await check('profile', 200, {authorization:'Bearer ' + token})
  assert(contains(res, 'access-control-expose-headers', 'etag'))
  assert(/^"[a-f0-9]{32}"$/.test(res.headers.get('etag')))
  assert(typeof body.learnerId === 'string' && (body.profile === null || body.profile?.version === 1))
}
