import {test} from 'node:test'
import assert from 'node:assert/strict'
import {courseLink, useDashboard} from '../platform/navigation.ts'
import {checkedProfile, enrol, guestLanguage, guestProfileKey, languageSettings, newProfile}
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

test('switching uses only catalogue IDs and discards previous deep links', () => {
  const search = '?view=dashboard&lesson=meet-ren&course=ja-aobane&reference=topics'
  assert.equal(courseLink(catalog,'zh-market',search),'?course=zh-market&view=dashboard')
  assert.equal(courseLink(catalog,'ja-harbour','?view=classic'),'?course=ja-harbour&view=classic')
  assert.equal(courseLink(catalog,'ja-harbour','?lesson=old&view=unknown'),'?course=ja-harbour')
  assert.throws(() => courseLink(catalog,'https://example.com',''))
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

test('hosted links open Angular by default and extracted files keep the classic start', () => {
  for (const protocol of ['http:', 'https:', 'file:']) {
    for (const search of ['', '?lesson=meet-ren', '?view=unknown']) {
      assert.equal(useDashboard(search,protocol),protocol !== 'file:')
    }
    assert.equal(useDashboard('?view=classic&reference=desu',protocol),false)
    assert.equal(useDashboard('?view=dashboard&lesson=FB02',protocol),true)
  }
})
