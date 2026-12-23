import test from 'node:test'
import assert from 'node:assert/strict'
import {travelProfile} from '../platform/identity/travel.ts'
import {readerTransport} from '../platform/sync/travel.ts'
import {SyncError} from '../platform/sync/protocol.ts'
import {enrol, newProfile} from '../platform/profile/model.ts'

const course = {language:'ja',id:'ja-aobane'}
const partition = {version:1,language:'ja',courseId:course.id,generation:7}
const selection = 'private-selection'
const key = 'aobane.study.offline.v1'
function setup() {
  const data = new Map()
  const storage = {getItem:k=>data.get(k)??null, setItem:(k,v)=>data.set(k,v),removeItem:k=>data.delete(k)}
  const profile = newProfile()
  profile.displayName = 'Private name'
  enrol(profile,course)
  enrol(profile,{id:'zh-lantern',language:'zh'})
  const state = {connected:true,owner:'one',profile,reads:0}
  const login = (remembered=selection)=>{
    const controller = new AbortController()
    const identity = {
      apiOrigin:'https://api.example.test',remembered,session:controller.signal,
      async token(){ return 'example-token' },async expire(){ controller.abort() }
    }
    const travel = travelProfile(identity,storage,(id,profile)=>{ state.local={id,profile} },async ()=>{
      state.reads++
      if (!state.connected) throw new TypeError('Network unavailable')
      return Response.json({learnerId:state.owner,profile:state.profile},{headers:{ETag:'"one"'}})
    })
    identity.history = {verified: travel.save}
    return {travel,identity}
  }
  return {login,state,data}
}

test('only a previously verified private device can reopen a minimal read-only enrolment',async()=>{
  const {login,state,data} = setup()
  const first = login()
  await first.travel.profiles().load()
  const stored = data.get(key)
  assert.doesNotMatch(stored,/Private name|displayName|zh-lantern|example-token/)
  state.connected = false
  const {travel} = login()
  const local = travel.profiles()
  const profile = await local.load()
  assert.equal(state.local.id,'one')
  assert.equal(local.offline,true)
  assert.equal(profile.displayName,'')
  assert.deepEqual(profile.enrolments,[{course:course.id,language:'ja',resume:null}])
  await assert.rejects(async()=>local.save(profile),/online/)
  await assert.rejects(login('different-selection').travel.profiles().load(),/Connect/)
  data.set(key,'{}')
  await assert.rejects(login().travel.profiles().load(),/Connect/)
})

test('cold reconnect verifies the same learner and enrolment before proving the saved generation',async()=>{
  for(const change of ['none','owner','enrolment','sign-out']){
    const {login,state} = setup()
    await login().travel.profiles().load()
    state.connected = false
    const {travel,identity} = login()
    await travel.profiles().load()
    const calls = []
    const connection = {
      learnerId:'one',
      async register(value,active){calls.push(['register',value,active])},
      async push(value){calls.push(['push',value])},
      async pull(value){calls.push(['pull',value])}
    }
    const transport = readerTransport(connection,partition,travel.verify,identity.session)
    await assert.rejects(transport.push({}),e=>e instanceof SyncError && e.issue==='offline')
    assert.deepEqual(calls,[])
    state.connected = true
    if(change==='owner') state.owner = 'other'
    if(change==='enrolment') state.profile.enrolments = []
    if(change==='sign-out') await identity.expire()
    if(change!=='none') {
      await assert.rejects(transport.push({}),e=>e.issue==='expired')
      await assert.rejects(transport.pull({}),e=>e.issue==='expired')
      assert.deepEqual(calls,[])
    } else {
      await transport.push({after:4})
      await transport.pull({after:4})
      assert.deepEqual(calls,[['register',partition,true],['push',{after:4}],['pull',{after:4}]])
      assert.equal(travel.local(),false)
    }
  }
})
