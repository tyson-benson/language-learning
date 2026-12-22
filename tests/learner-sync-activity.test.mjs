import test from 'node:test'
import assert from 'node:assert/strict'
import Learning from '../web/shared/platform.js'
import {openActivity} from '../platform/sync/activity.ts'
import {Replica} from '../platform/sync/replica.ts'
import {SyncError, batchLimit} from '../platform/sync/protocol.ts'

const scope = {learnerId:'test:River',language:'ja',courseId:'ja-aobane'}
const sessionId = 'B01-E01-S009'
const review = {type:'review',cardId:'R001',grade:2,stage:1,dueAt:86401000}
const card = {sessionId,cardId:'R001',dueAt:0,stage:0}
function source(device,...actions) {
  const key = 'guest:'+device+':0'
  const guest = {...scope,learnerId:key}
  return {key,baseline:{...guest,completed:[],cards:[card],reviewCount:0},
    events:actions.map((e,i)=>({...guest,version:1,deviceId:device,eventId:device+':'+(i+1),
      sequence:i+1,occurredAt:1000+i,revision:'first',sessionId,...e}))}
}
function memory() {
  return {
    read() { return structuredClone(this.record) },
    async write(revision,value) {
      if (revision!==(this.record?.revision ?? 0)) throw new SyncError('conflict')
      this.record = structuredClone({revision:revision+1,value})
    }
  }
}
function fixture(t) {
  const server = new Replica()
  const store = memory()
  const device = '12-34'
  const open = async (options={},wrap=remote=>remote) => {
    const login = new AbortController()
    const id = options.device ?? device
    t.after(()=>login.abort())
    const transport = wrap(server.connect(scope,id,login.signal),login)
    const client = await openActivity({scope,session:login.signal,generation:server.generation(scope),
      store,device:id,transport,schedule:Learning.nextReview,...options})
    return {client,login}
  }
  return {server,store,device,open}
}

test('copies real activity before delivery, retries a lost receipt across pages and preserves the guest',async t=>{
  const {device,store,open} = fixture(t)
  const input = source(device,review,{type:'practice',activityId:'A001'},
    {type:'help',activityId:'A001',source:'hint'},
    {type:'attempt',activityId:'A001',skillId:'listen',outcome:'supported'},
    {type:'complete'}, {type:'checkpoint',chapterId:'C02',delivery:'practice',offsetMs:750},
    ...Array.from({length:batchLimit},()=>({type:'active',durationMs:1000})))
  const original = structuredClone(input)
  const sent = []
  const {client,login} = await open({},remote=>({...remote,async push(batch) {
    assert.equal(store.record.value.queue.size,input.events.length)
    assert.equal(batch.seed,undefined)
    const ack = await remote.push(batch)
    sent.push(ack.receipts)
    if (sent.length===2) throw new SyncError('offline')
    return ack
  }}))
  await client.setOnline(false)
  await client.copy(input)
  assert.equal(client.status,'queued')
  assert.equal(client.pending,input.events.length)
  assert.equal(sent.length,0)
  await client.setOnline(true)
  assert.equal(client.issue,'offline')
  assert.equal(client.pending,6)
  assert.equal(store.record.value.confirmed.size,batchLimit)
  login.abort()
  assert.throws(()=>client.progress())
  const {client:back} = await open({},remote=>({...remote,async push(batch) {
    const ack = await remote.push(batch)
    sent.push(ack.receipts)
    return ack
  }}))
  assert.equal(back.pending,6)
  await back.sync()
  await Promise.all([back.copy(input),back.sync()])
  assert.equal(sent.length,3)
  assert.deepEqual(sent[1],sent[2])
  assert.equal(back.status,'synced')
  assert.equal(back.pending,0)
  const progress = back.progress()
  assert.equal(progress.reviewCount,1)
  assert.equal(progress.activeMs,batchLimit*1000)
  assert.equal(progress.audio.get(sessionId).offsetMs,750)
  assert.equal(progress.history.length,input.events.length)
  assert.ok(progress.completed.has(sessionId))
  assert.equal(progress.practice.size,0)
  assert.equal(progress.history.filter(e=>e.type==='attempt').length,1)
  assert.deepEqual(input,original)
  const {client:fresh} = await open({device:'5',store:memory()})
  await fresh.sync()
  assert.deepEqual(fresh.progress(),progress)
})

test('keep a nonempty baseline once and reject another or altered evidence before delivery',async t=>{
  const {device,open} = fixture(t)
  const {client} = await open()
  const input = source(device,review)
  input.baseline.reviewCount = 2
  input.baseline.cards = [{...card,stage:2}]
  await client.copy(input)
  await client.copy(input)
  assert.equal(client.progress().reviewCount,3)
  assert.equal([...client.progress().cards.values()][0].stage,3)
  const changed = structuredClone(input)
  changed.events[0].grade = 1
  await assert.rejects(client.copy(changed),{issue:'conflict'})
  const {client:other} = await open({device:'2',store:memory()})
  await other.sync()
  await assert.rejects(other.copy(source('2')),{issue:'conflict'})
  const malformed = source(device,review)
  malformed.events[0].learnerId = 'guest:2:0'
  await assert.rejects(client.copy(malformed),{issue:'invalid'})
  assert.equal(client.pending,0)
  assert.equal(other.pending,0)
})

test('stop before upload on storage failure or stale tab, and fail closed on damaged journals',async t=>{
  const {device,open,store} = fixture(t)
  let sent = 0
  const track = remote=>({...remote,push(batch) { sent++; return remote.push(batch) }})
  const {client:old} = await open({},track)
  const {client} = await open()
  await client.setOnline(false)
  await client.copy(source(device,review))
  await assert.rejects(old.copy(source(device,review)),{issue:'conflict'})
  await assert.rejects(old.sync(),{issue:'conflict'})
  const full = {...memory(),async write() { throw Error('full') }}
  const {client:failed} = await open({store:full},track)
  await assert.rejects(failed.copy(source(device,review)),{issue:'invalid'})
  assert.equal(failed.status,'invalid')
  assert.equal(sent,0)
  await assert.rejects(open({device:'123'}),{issue:'invalid'})
  const good = store.read()
  for (const damage of [
    x=>x.receiptIds.push('missing'), x=>x.scope.language='zh', x=>x.lastSync=-1,
    x=>x.queue.values().next().value.learnerId='other', x=>x.retired=true
  ]) {
    store.record = structuredClone(good)
    damage(store.record.value)
    await assert.rejects(open(),{issue:'invalid'})
  }
})

test('sign-out during commit keeps work retryable and a reset retires both open and offline devices',async t=>{
  const {device,server,open,store} = fixture(t)
  const {client} = await open({},(remote,login)=>({...remote,async push(batch) {
    const ack = await remote.push(batch)
    login.abort()
    return ack
  }}))
  await client.copy(source(device,review))
  assert.equal(client.status,'expired')
  assert.equal(store.record.value.queue.size,1)
  const {client:next} = await open()
  await next.sync()
  assert.equal(next.progress().reviewCount,1)
  const second = memory()
  const {client:offline} = await open({device:'7',store:second})
  await offline.setOnline(false)
  await offline.copy(source('7',review))
  server.reset(scope)
  await next.sync()
  assert.equal(next.status,'deleted')
  assert.equal(store.record.value.confirmed.size,0)
  await assert.rejects(open({device:'7',store:second}),{issue:'deleted'})
  assert.equal(second.record.value.queue.size,0)
  assert.equal(second.record.value.retired,true)
  await assert.rejects(open(),{issue:'deleted'})
})

test('background refresh reports committed progress and retirement only to the active view',async t=>{
  globalThis.window = new EventTarget()
  globalThis.document = new EventTarget()
  t.after(()=>{ delete globalThis.window; delete globalThis.document })
  const {device,server,open,store} = fixture(t)
  const observed = []
  const syncing = []
  const {client,login} = await open({onSyncing() { syncing.push(client.lastSync) },onResume() {
    const {confirmed,retired} = store.read().value
    observed.push([client.status,confirmed.size,!!retired])
  }})
  const peer = await open({device:'77',store:memory()})
  await peer.client.copy(source('77',review))
  peer.login.abort()
  const settle = () => new Promise(resolve=>setImmediate(resolve))
  window.dispatchEvent(new Event('online'))
  await settle()
  assert.deepEqual(observed,[['synced',1,false]])
  assert.deepEqual(syncing,[undefined])
  assert.equal(client.lastSync,store.read().value.lastSync)
  assert.ok(client.lastSync>0)
  server.reset(scope)
  document.dispatchEvent(new Event('visibilitychange'))
  await settle()
  assert.deepEqual(observed.at(-1),['deleted',0,true])
  assert.equal(store.read().value.device,device)
  assert.equal(client.lastSync,undefined)
  window.dispatchEvent(new Event('online'))
  login.abort()
  await settle()
  assert.equal(observed.length,2)
})

const reader = 'reader-12-34'
const grade = {sessionId,...review}
const bookmark = {sessionId,type:'checkpoint',chapterId:'C02',delivery:'practice',offsetMs:750}

test('record account study offline, reopen, and resume without reusing guest, pending or confirmed IDs',async t=>{
  const {device,open,store} = fixture(t)
  const guest = await open({device,store:memory()})
  await guest.client.copy(source(device,review))
  const {client,login} = await open({device:reader})
  await client.sync()
  await client.setOnline(false)
  const events = [{...bookmark,cueId:undefined},{sessionId,type:'practice',activityId:'A001',turnId:undefined}]
  const first = client.record('first',events)
  events[0].offsetMs = 0
  await Promise.all([first,client.record('second',[grade,{sessionId,type:'active',durationMs:1000}])])
  assert.equal(client.pending,4)
  assert.equal(client.status,'queued')
  const local = client.progress()
  assert.equal(local.reviewCount,2)
  assert.equal(local.activeMs,1000)
  assert.equal(local.audio.get(sessionId).offsetMs,750)
  assert.equal(local.practice.get(sessionId).activityId,'A001')
  assert.equal(local.history[0].eventId,device+':1')
  assert.deepEqual(local.history.slice(1).map(e=>e.revision),['first','first','second','second'])
  assert.equal([...local.cards.values()][0].stage,2)
  login.abort()
  const {client:back,login:logout} = await open({device:reader},remote=>({...remote,
    push:batch=>remote.push(JSON.parse(JSON.stringify(batch)))}))
  assert.deepEqual(back.progress(),local)
  await back.record('second',[{sessionId,type:'complete'}])
  assert.equal(back.status,'synced')
  assert.equal(back.pending,0)
  assert.equal(back.progress().practice.size,0)
  assert.ok(back.progress().completed.has(sessionId))
  assert.deepEqual(store.record.value.receiptIds,[device+':1',...Array.from({length:5},(_,i)=>reader+':'+(i+1))])
  logout.abort()
  const {client:restored} = await open({device:reader,store:memory()})
  await restored.sync()
  await restored.record('second',[grade])
  assert.equal(restored.progress().history.at(-1).eventId,reader+':6')
  assert.equal(restored.progress().reviewCount,3)
  const {client:peer} = await open({device:'reader-other',store:memory()})
  await peer.sync()
  assert.deepEqual(peer.progress(),restored.progress())
})

test('flush new study to storage during a slow upload and retry both after sign-out loses the receipt',async t=>{
  const {store,open} = fixture(t)
  const started = Promise.withResolvers()
  const resume = Promise.withResolvers()
  const {client,login} = await open({device:reader},remote=>({...remote,async push(batch) {
    const saved = store.read().value.queue
    const ack = await remote.push(batch)
    started.resolve({saved,batch})
    await resume.promise
    return ack
  }}))
  const first = client.record('first',[grade])
  const {saved,batch} = await started.promise
  assert.equal(saved.size,1)
  assert.equal(batch.events.length,1)
  assert.equal('learnerId' in batch.events[0],false)
  assert.equal(batch.events[0].eventId,[...saved.keys()][0])
  const second = client.record('second',[bookmark])
  const settled = Promise.allSettled([first,second])
  await client.flush()
  assert.deepEqual([...store.read().value.queue.keys()],[reader+':1',reader+':2'])
  assert.equal(client.pending,2)
  assert.equal(client.progress().audio.get(sessionId).offsetMs,750)
  login.abort()
  resume.resolve()
  await settled
  assert.throws(()=>client.progress())
  await assert.rejects(client.record('third',[grade]),{name:'AbortError'})
  const retry = await open({device:reader})
  await retry.client.sync()
  assert.equal(retry.client.pending,0)
  assert.equal(retry.client.progress().reviewCount,1)
  assert.equal(retry.client.progress().history.length,2)
  assert.deepEqual(store.read().value.receiptIds,[reader+':1',reader+':2'])
})

test('reject an invalid account batch atomically and never send a stale or failed local write',async t=>{
  const {store,open} = fixture(t)
  let sent = 0
  const track = remote=>({...remote,push(batch) { sent++; return remote.push(batch) }})
  const {client:guest} = await open({},track)
  await assert.rejects(guest.record('first',[grade]),{issue:'invalid'})
  const {client} = await open({device:reader},track)
  for (const extra of [{learnerId:'other'},{sequence:2},{grade:3},{note:'private'},
    {type:'save-word',sessionId,senseId:'S1'}]) {
    const invalid = extra.type ? extra : {...grade,...extra}
    await assert.rejects(client.record('first',[grade,invalid]),{issue:'invalid'})
  }
  await assert.rejects(client.record('',[grade]),{issue:'invalid'})
  assert.equal(client.pending,0)
  assert.equal(client.progress().history.length,0)
  assert.equal(store.read(),undefined)
  const {client:stale} = await open({device:reader},track)
  await client.setOnline(false)
  await client.record('first',[grade])
  assert.deepEqual([...store.read().value.queue.keys()],[reader+':1'])
  await assert.rejects(stale.record('first',[bookmark]),{issue:'conflict'})
  await assert.rejects(stale.flush(),{issue:'conflict'})
  await assert.rejects(stale.sync(),{issue:'conflict'})
  const full = {...memory(),async write() { throw Error('full') }}
  const {client:failed} = await open({device:reader,store:full},track)
  const attempt = failed.record('first',[grade])
  await assert.rejects(failed.flush(),{issue:'invalid'})
  await assert.rejects(attempt,{issue:'invalid'})
  assert.equal(sent,0)
})

test('an earlier acknowledgement cannot send or discard a second batch awaiting its local commit',async t=>{
  const {store,open} = fixture(t)
  const sent = []
  const delivered = Promise.withResolvers()
  const acknowledge = Promise.withResolvers()
  const writing = Promise.withResolvers()
  const commit = Promise.withResolvers()
  const persist = store.write.bind(store)
  store.write = async (revision,value)=>{
    if (revision===1) {
      writing.resolve(value)
      await commit.promise
    }
    await persist(revision,value)
  }
  const {client} = await open({device:reader},remote=>({...remote,async push(batch) {
    sent.push(batch.events.map(e=>e.eventId))
    const result = await remote.push(batch)
    delivered.resolve()
    await acknowledge.promise
    return result
  }}))
  const first = client.record('first',[grade])
  await delivered.promise
  const second = client.record('second',[bookmark])
  const draft = await writing.promise
  acknowledge.resolve()
  await new Promise(resolve=>setImmediate(resolve))
  assert.deepEqual(sent,[[reader+':1']])
  assert.equal(store.read().value.queue.size,1)
  assert.equal(draft.confirmed.size,0)
  assert.equal(draft.receiptIds.length,0)
  assert.equal(draft.queue.size,2)
  commit.resolve()
  await Promise.all([first,second])
  assert.equal(client.status,'synced')
  assert.deepEqual(sent,[[reader+':1'],[reader+':2']])
  assert.deepEqual(store.read().value.receiptIds,[reader+':1',reader+':2'])
  assert.equal(store.read().value.queue.size,0)
})

test('only a synced open session can expose a detached copy of the baseline and confirmed journal',async t=>{
  const {open} = fixture(t)
  const {client,login} = await open()
  assert.throws(()=>client.studySource())
  await client.sync()
  assert.deepEqual(client.studySource().events,[])
  const imported = source('12-34',review)
  imported.baseline.reviewCount = 2
  await client.setOnline(false)
  await client.copy(imported)
  assert.throws(()=>client.studySource())
  await client.setOnline(true)
  const file = client.studySource()
  assert.deepEqual(file.scope,scope)
  assert.deepEqual(file.baseline,{...scope,completed:[],cards:[card],reviewCount:2})
  assert.equal(file.events.length,1)
  file.events[0].grade = 0
  file.baseline.cards.length = 0
  assert.equal(client.studySource().events[0].grade,2)
  assert.deepEqual(client.studySource().baseline.cards,[card])
  login.abort()
  assert.throws(()=>client.studySource())
})
