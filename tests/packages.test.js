const test = require('node:test')
const assert = require('node:assert/strict')
const {readFileSync} = require('node:fs')
const vm = require('node:vm')

const source = readFileSync(require.resolve('../web/courses/ja/aobane/packages.js'),'utf8')
const id = 'B01-E01-S009'

function setup() {
  const scripts = [], screens = [], timers = new Set(), data = new Map()
  const main = {set innerHTML(value){ assert.fail('Classic UI rendered during Angular load') }}
  const app = {
    course:{root:'courses/ja/aobane/'},main,nonce:0,
    SessionPackages:{revision:()=>'fixture',has:key=>data.has(key),get:key=>data.get(key)},
    document:{createElement:()=>({}),head:{append:script=>scripts.push(script)}},
    setTimeout(fn,ms){ assert.equal(ms,15000); timers.add(fn); return fn },
    clearTimeout(fn){ timers.delete(fn) },
    cleanup(){ app.nonce++ },
    go(name){ app.cleanup(); screens.push(name) },
    studioView:{
      showLoading(host,label){
        assert.equal(host,main)
        screens.push(label)
        return true
      },
      showFailure(host,message,retry,back,button){
        assert.equal(host,main)
        assert.match(message,/lesson could not load/)
        assert.equal(button,'retry-session')
        screens.push({retry,back})
        return true
      }
    }
  }
  vm.runInNewContext(source,app)
  const open = ()=>app.loadSession(id,()=>screens.push('lesson'))
  return {app,open,scripts,screens,timers,data}
}

test('a stalled lesson hint releases the shared request and only the retry opens the player',async()=>{
  const {app,open,scripts,screens,timers,data}=setup()
  const hint=app.SessionPackages.load(id)
  const pending=open()
  assert.equal(scripts.length,1)
  assert.deepEqual(screens,['Loading lesson…'])
  const late=scripts[0].onload
  const [timeout]=timers
  timeout()
  await assert.rejects(hint,/timed out/)
  await pending
  assert.equal(timers.size,0)
  const failure=screens.at(-1)
  const retry=failure.retry()
  assert.equal(scripts.length,2)
  failure.retry()
  failure.back()
  data.set(id,{})
  late()
  assert.equal(screens.at(-1),'Loading lesson…')
  scripts[1].onload()
  await retry
  assert.deepEqual(screens,['Loading lesson…',failure,'Loading lesson…','lesson'])
  assert.equal(timers.size,0)
})

test('leaving a failed or pending lesson prevents stale controls and errors from navigating',async()=>{
  const {app,open,scripts,screens,timers}=setup()
  const pending=open()
  scripts[0].onload() // Script loaded but failed to register the expected package.
  await pending
  const failure=screens.at(-1)
  failure.back()
  failure.retry()
  assert.equal(screens.at(-1),'learn')
  assert.equal(scripts.length,1)
  const next=open()
  app.go('progress')
  scripts[1].onerror()
  await next
  assert.equal(screens.at(-1),'progress')
  assert.equal(timers.size,0)
})
