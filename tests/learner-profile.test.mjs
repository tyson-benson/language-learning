import {test} from 'node:test'
import assert from 'node:assert/strict'
import {courseLink} from '../platform/navigation.ts'
import {checkedProfile, enrol, guestLanguage, guestProfileKey, languageSettings, newProfile, resumeLink}
  from '../platform/profile/model.ts'
import {accountProfiles, guestProfiles, ProfileError, SessionError} from '../platform/profile/store.ts'

const catalog = [
  {id:'ja-aobane', language:'ja', languageName:'Japanese', title:'Aobane'},
  {id:'ja-harbour', language:'ja', languageName:'Japanese', title:'Harbour'},
  {id:'zh-market', language:'zh', languageName:'Chinese', title:'Market'}
]

function device() {
  const disk = new Map([['language-learning.ja-aobane.v1','course data']])
  return {disk, getItem:key => disk.get(key) ?? null, setItem:(key, value) => disk.set(key, value)}
}

test('one guest profile keeps per-language preferences and independent course positions', async t => {
  const storage = device()
  const store = guestProfiles(storage)
  const profile = await store.load()
  assert.equal(storage.disk.has(guestProfileKey), false)
  profile.displayName = 'Learner'
  profile.timeZone = 'Australia/Sydney'
  profile.dailyMinutes = 45
  for (const course of catalog) enrol(profile, course)
  const japanese = languageSettings(profile, 'ja')
  japanese.level = 'intermediate'
  japanese.dailyMinutes = 30
  japanese.speechSpeed = 'slow'
  languageSettings(profile, 'zh').dailyMinutes = 15
  assert.equal(profile.languages.length, 2)
  assert.equal(profile.languages[1].level, 'beginner')
  const positions = ['B01-E01-S001', 'harbour-03', 'market-02']
  profile.enrolments.forEach((entry,i) => { entry.resume = positions[i] })
  enrol(profile, catalog[0])
  await store.save(profile)
  const reopened = await guestProfiles(storage).load()
  assert.deepEqual(reopened, profile)
  assert.deepEqual(reopened.enrolments.map(e => e.resume), positions)
  assert.equal(storage.disk.get('language-learning.ja-aobane.v1'), 'course data')
  const old = Object.getOwnPropertyDescriptor(globalThis, 'localStorage')
  t.after(() => old ? Object.defineProperty(globalThis,'localStorage',old) : delete globalThis.localStorage)
  Object.defineProperty(globalThis,'localStorage',{value:storage, configurable:true})
  assert.deepEqual(guestLanguage('ja'), japanese)
  assert.equal(guestLanguage('fr'), undefined)
  storage.disk.set(guestProfileKey, '{')
  assert.equal(guestLanguage('ja'), undefined)
})

test('resume links require a position from this course and language and never include identity', () => {
  const sessions = ['B01-E01-S009','harbour:03','market-02']
  const courses = catalog.map((course, i) => ({
    ...course, resumeSessions:[{id:sessions[i],title:'A lesson'}]
  }))
  const profile = newProfile()
  for (const course of courses) enrol(profile, course)
  profile.enrolments.forEach((entry, i) => {
    entry.resume = sessions[i]
    const course = courses[i]
    assert.equal(resumeLink(course, entry), '?course=' + course.id + '&lesson=' + encodeURIComponent(sessions[i]))
    assert.equal(resumeLink(course, {...entry, language:'fr'}), undefined)
    assert.equal(resumeLink(course, {...entry, course:'another'}), undefined)
    assert.equal(resumeLink(course, {...entry, resume:sessions[(i+1)%3]}), undefined)
    assert.equal(resumeLink(course, {...entry, resume:null}), undefined)
    assert.equal(resumeLink(catalog[i], entry), undefined)
    assert.equal(resumeLink({...course,resumeSessions:[]}, entry), undefined)
  })
  assert.deepEqual(checkedProfile(profile).enrolments.map(item => item.resume), sessions)
})

test('switching uses only catalogue IDs and discards previous deep links', () => {
  assert.equal(courseLink(catalog,'zh-market'),'?course=zh-market')
  assert.equal(courseLink(catalog,'ja-harbour'),'?course=ja-harbour')
  assert.throws(() => courseLink(catalog,'https://example.com'))
})

test('malformed or unsupported profiles and unexpected fields fail validation', () => {
  const base = newProfile()
  enrol(base, catalog[0])
  const language = base.languages[0], enrolment = base.enrolments[0]
  for (const invalid of [
    {version:2}, {token:'secret'}, {timeZone:'not/a/zone'}, {dailyMinutes:0}, {dailyMinutes:1441},
    {dailyMinutes:1.5}, {displayName:'x'.repeat(61)}, {displayName:'name\n'}, {languages:[]},
    {languages:[language, language]}, {languages:[{...language, speechSpeed:'unknown'}]},
    {languages:[{...language, dailyMinutes:0}]}, {enrolments:[enrolment,enrolment]},
    {enrolments:[{...enrolment, resume:'a?b'}]}, {enrolments:[{...enrolment, course:'bad/path'}]}
  ]) assert.throws(() => checkedProfile({...base,...invalid}))
})

test('multiple editors cannot silently overwrite a change or overwrite an unreadable save', async () => {
  const storage = device()
  const first = guestProfiles(storage), second = guestProfiles(storage)
  const a = await first.load(), b = await second.load()
  a.displayName = 'Changed'
  await first.save(a)
  await assert.rejects(second.save(b), ProfileError)
  assert.deepEqual(await second.load(), a)
  storage.disk.set(guestProfileKey, '{bad')
  await assert.rejects(first.load())
  await assert.rejects(first.save(a))
  assert.equal(storage.getItem(guestProfileKey), '{bad')
})

test('a failed write is never acknowledged or retried against a different record', async () => {
  const storage = device()
  const store = guestProfiles(storage)
  const profile = await store.load()
  storage.setItem = () => { throw Error('quota') }
  await assert.rejects(store.save(profile))
  storage.setItem = () => {}
  await assert.rejects(store.save(profile))
  assert.equal(storage.getItem(guestProfileKey), null)
  storage.getItem = () => { throw Error('denied') }
  await assert.rejects(store.load())
})

function identity(token = 'learner-a', controller = new AbortController()) {
  return {apiOrigin:'https://api.example', session:controller.signal, token:async () => token,
    expire:async () => controller.abort()}
}

function fixture() {
  const requests = []
  const profiles = new Map()
  async function send(url, request) {
    requests.push(request)
    assert.equal(String(url), 'https://api.example/api/v1/profile')
    assert.equal(request.credentials, 'omit')
    assert.equal(request.redirect, 'error')
    assert.equal(request.cache, 'no-store')
    const learnerId = request.headers.get('Authorization').slice(7)
    const state = profiles.get(learnerId) ?? {profile:null, revision:0}
    const tag = () => '"' + learnerId + '-' + state.revision + '"'
    if (request.method === 'PUT') {
      if (request.headers.get('If-Match') !== tag()) return new Response(null,{status:412})
      state.profile = JSON.parse(request.body)
      state.revision++
      profiles.set(learnerId, state)
    }
    return Response.json({learnerId, profile:state.profile}, {headers:{ETag:tag()}})
  }
  return {requests, send}
}

test('two signed-in accounts never mix guest data or each other’s settings and reject stale writes', async () => {
  const {send,requests} = fixture()
  const storage = device(), guest = guestProfiles(storage)
  const local = await guest.load()
  local.displayName = 'Device only'
  await guest.save(local)
  const a = accountProfiles(identity(),send)
  const b = accountProfiles(identity('learner-b'),send)
  const stale = accountProfiles(identity(),send)
  const first = await a.load(), conflict = await stale.load()
  assert.equal(first.displayName,'')
  assert.ok(requests.every(request => request.method === 'GET' && !request.body))
  first.displayName = 'First'
  await a.save(first)
  assert.deepEqual(JSON.parse(requests.at(-1).body),first)
  await assert.rejects(stale.save(conflict), ProfileError)
  const second = await b.load()
  assert.equal(second.displayName,'')
  second.displayName = 'Second'
  await b.save(second)
  assert.deepEqual(await a.load(),first)
  assert.deepEqual(await b.load(),second)
  assert.deepEqual(await guest.load(),local)
})

const settle = () => new Promise(resolve => setImmediate(resolve))

test('a cold first read retries with the same identity and only saves on request', async t => {
  t.mock.timers.enable({apis:['setTimeout']})
  const {send,requests} = fixture()
  let reads = 0, retries = 0
  const store = accountProfiles(identity(), async (url,request) => {
    assert.equal(request.headers.get('Authorization'),'Bearer learner-a')
    if (request.method === 'GET') {
      assert.equal(request.body,undefined)
      if (++reads === 1) return new Response(null,{status:503})
      if (reads === 2) throw new DOMException('Timed out','TimeoutError')
    }
    return send(url,request)
  })
  const loading = store.load(() => retries++)
  await settle()
  assert.equal(retries,1)
  t.mock.timers.tick(2999)
  await settle()
  assert.equal(reads,1)
  t.mock.timers.tick(1)
  await settle()
  assert.equal(retries,2)
  t.mock.timers.tick(7000)
  const draft = await loading
  assert.equal(reads,3)
  assert.deepEqual(requests.map(r => r.method),['GET'])
  await store.save(draft)
  assert.equal(requests[1].headers.get('If-Match'),'"learner-a-0"')
})

test('the initial read survives a 99-second database resume without another sign-in or a write', async t => {
  t.mock.timers.enable({apis:['setTimeout','Date'],now:0})
  const {send} = fixture()
  const attempts = []
  const account = identity()
  const token = t.mock.method(account,'token')
  const store = accountProfiles(account,async (url,request) => {
    assert.equal(request.method,'GET')
    attempts.push(Date.now())
    if (Date.now() < 99_000) return new Response(null,{status:503})
    return send(url,request)
  })
  const loading = store.load()
  for (let i = 0; i < 110; i++) {
    await settle()
    t.mock.timers.tick(1000)
  }
  assert.equal((await loading).version,1)
  assert.equal(token.mock.callCount(),1)
  assert.equal(attempts.at(-1),110_000)
})

test('a persistent profile outage stops and only a manual retry starts another read', async t => {
  t.mock.timers.enable({apis:['setTimeout']})
  const {send} = fixture()
  let reads = 0
  const id = '0123456789abcdef0123456789abcdef'
  const store = accountProfiles(identity(),async (url,request) => {
    if (++reads > 12) return send(url,request)
    return new Response(null,{status:503,headers:{'X-Request-Id':id}})
  })
  const failed = assert.rejects(store.load(),{name:'Error',message:'Could not load your account. Request ID '+id})
  for (const delay of [3000,7000,10000,...Array(8).fill(15000)]) {
    await settle()
    t.mock.timers.tick(delay)
  }
  await failed
  assert.equal(reads,12)
  assert.equal((await store.load()).version,1)
  assert.equal(reads,13)
})

test('slow connections stop at the overall deadline and do not expose untrusted error details', async t => {
  t.mock.timers.enable({apis:['setTimeout','Date'],now:0})
  t.mock.method(AbortSignal,'timeout',ms => {
    const controller = new AbortController()
    setTimeout(() => controller.abort(new DOMException('Timed out','TimeoutError')),ms)
    return controller.signal
  })
  let reads = 0
  const store = accountProfiles(identity(),async () => {
    reads++
    await new Promise(resolve => setTimeout(resolve,8000))
    return new Response('private',{status:503,headers:{'X-Request-Id':'untrusted'}})
  })
  const failed = assert.rejects(store.load(),{message:'Could not load your account.'})
  for (let i = 0; i < 150; i++) {
    await settle()
    t.mock.timers.tick(1000)
  }
  await failed
  assert.equal(reads,8)
})

test('ending the session cancels a pending wake-up without another read', async t => {
  t.mock.timers.enable({apis:['setTimeout']})
  const account = identity()
  let reads = 0
  const store = accountProfiles(account,async () => {
    reads++
    return new Response(null,{status:503})
  })
  const loading = store.load()
  await settle()
  await account.expire()
  await assert.rejects(loading,SessionError)
  t.mock.timers.tick(150_000)
  assert.equal(reads,1)
})

test('failed saves and subsequent reads are never replayed automatically', async () => {
  const {send} = fixture()
  const methods = []
  const store = accountProfiles(identity(), async (url,request) => {
    methods.push(request.method)
    if (methods.length === 1) return send(url,request)
    return new Response(null,{status:503})
  })
  const draft = await store.load()
  draft.displayName = 'Unsaved'
  await assert.rejects(store.save(draft),/Profile request failed/)
  await assert.rejects(store.load(),/Profile request failed/)
  assert.deepEqual(methods,['GET','PUT','GET'])
  assert.equal(draft.displayName,'Unsaved')
})

test('a temporary network failure leaves the same account draft available for retry', async () => {
  const {send} = fixture()
  const signedIn = identity()
  let offline = false
  const store = accountProfiles(signedIn, async (...args) => {
    if (offline) throw new TypeError('offline')
    return send(...args)
  })
  const draft = await store.load()
  draft.displayName = 'Unsaved'
  offline = true
  await assert.rejects(store.save(draft), /offline/)
  assert.equal(signedIn.session.aborted,false)
  offline = false
  await store.save(draft)
  assert.deepEqual(await store.load(),draft)
})

test('expiry, account switches and unsafe endpoints fail closed', async () => {
  const {send,requests} = fixture()
  assert.throws(() => accountProfiles({...identity(),apiOrigin:'http://api.example'},send))
  await assert.rejects(accountProfiles(identity(null),send).load(), SessionError)
  assert.equal(requests.length,0)
  for (const status of [401,403]) {
    const signedIn = identity()
    const denied = accountProfiles(signedIn,async () => new Response(null,{status}))
    await assert.rejects(denied.load(),SessionError)
    assert.equal(signedIn.session.aborted,true)
  }
  const session = new AbortController()
  const from = identity('first',session)
  const store = accountProfiles(from, send)
  const profile = await store.load()
  from.token = async () => 'second'
  await assert.rejects(store.load(),SessionError)
  assert.equal(session.signal.aborted,true)
  await assert.rejects(store.save(profile),SessionError)
  assert.ok(requests.every(request => !request.body))
  const late = new AbortController()
  const delayed = accountProfiles(identity('first',late),async (...args) => {
    late.abort()
    return send(...args)
  })
  await assert.rejects(delayed.load(), SessionError)
})

test('new course links drop obsolete renderer selection and preserve encoded IDs', () => {
  const custom = {...catalog[0],id:'course&view=classic'}
  assert.equal(courseLink([custom],custom.id),'?course=course%26view%3Dclassic')
})
