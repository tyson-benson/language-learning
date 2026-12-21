import {test} from 'node:test'
import assert from 'node:assert/strict'
import {enrol, newProfile} from '../platform/profile/model.ts'
import {exportProfile, maxProfileBytes, previewProfile, sameProfile} from '../platform/profile/portable.ts'

const catalog = [
  {id:'ja-aobane',language:'ja',title:'Aobane',resumeSessions:[{id:'S001'},{id:'S002'}]},
  {id:'ja-harbour',language:'ja',title:'Harbour',resumeSessions:[{id:'H001'}]},
  {id:'zh-market',language:'zh',title:'Market',resumeSessions:[{id:'S001'}]}
]
function saved() {
  const profile = {...newProfile(),displayName:'美咲',timeZone:'Australia/Sydney',dailyMinutes:45}
  for (const course of catalog) enrol(profile,course)
  Object.assign(profile.languages[0],{level:'intermediate',readingAid:'romaji',dailyMinutes:30})
  Object.assign(profile.languages[1],{speechSpeed:'slow',dailyMinutes:15})
  profile.enrolments.forEach((e,i) => { e.resume = catalog[i].resumeSessions[0].id })
  return profile
}

test('portable profiles round-trip preferences and independent course positions without account metadata', () => {
  const profile = saved()
  const text = exportProfile(profile)
  const file = JSON.parse(text)
  assert.deepEqual(file,{format:'language-learning.profile',version:1,exportedAt:file.exportedAt,profile})
  assert.ok(Number.isSafeInteger(file.exportedAt))
  const current = {...newProfile(),timeZone:'UTC'}
  const view = previewProfile(text,current,catalog)
  assert.deepEqual(view.profile,profile)
  assert.equal(view.exportedAt,file.exportedAt)
  assert.equal(view.same,false)
  assert.deepEqual(view.unknown,[])
  assert.deepEqual(view.changes,['Display name','Time zone','Daily goal','Language preferences · 2 added',
    'Enrolments · 3 added','Resume positions · 3 added'])
  assert.deepEqual(current.enrolments,[])
  assert.throws(() => exportProfile({...profile,learnerId:'private'}))
  assert.throws(() => exportProfile({...profile,token:'private'}))
  assert.throws(() => exportProfile({...profile,audio:'private'}))
})

test('importing again ignores key and list order and identifies replacements and removals', () => {
  const current = saved()
  const file = saved()
  file.languages.reverse()
  file.enrolments.reverse()
  const reverse = o => Object.fromEntries(Object.entries(o).reverse())
  file.languages = file.languages.map(reverse)
  file.enrolments = file.enrolments.map(reverse)
  const view = previewProfile(exportProfile(reverse(file)),current,catalog)
  assert.equal(view.same,true)
  assert.deepEqual(view.changes,[])
  assert.equal(sameProfile(current,view.profile),true)
  file.enrolments.shift()
  file.languages.shift()
  file.languages[0].speechSpeed = 'slow'
  file.enrolments[1].resume = 'S002'
  assert.equal(sameProfile(current,file),false)
  assert.deepEqual(previewProfile(exportProfile(file),current,catalog).changes,[
    'Language preferences · 1 changed, 1 removed','Enrolments · 1 removed','Resume positions · 1 changed, 1 removed'
  ])
})

test('preview checks course, language and bookmark together even when session IDs overlap', () => {
  const profile = saved()
  profile.enrolments[1].resume = 'S001'
  const text = exportProfile(profile)
  const partial = [catalog[0],catalog[1]]
  assert.deepEqual(previewProfile(text,newProfile(),partial).unknown,['Harbour · S001','Course · zh-market'])
  assert.deepEqual(previewProfile(text,newProfile(),[catalog[0],catalog[1],{...catalog[2],resumeSessions:undefined}]).unknown,
    ['Harbour · S001','Market · S001'])
  profile.enrolments[0].language = 'zh'
  assert.throws(() => previewProfile(exportProfile(profile),newProfile(),catalog))
})

test('malformed, oversized or incompatible files fail without changing the current profile', () => {
  const current = saved()
  const file = JSON.parse(exportProfile(current))
  const profile = file.profile
  const invalid = [
    null, [], {}, profile, {...file,format:'language-learning.progress'}, {...file,version:2},
    {...file,exportedAt:-1}, {...file,exportedAt:Number.MAX_SAFE_INTEGER}, {...file,exportedAt:1.1},
    {...file,accessToken:'private'}, {...file,profile:{...profile,learnerId:'private'}},
    {...file,profile:{...profile,version:2}}, {...file,profile:{...profile,dailyMinutes:0}},
    {...file,profile:{...profile,languages:[...profile.languages,profile.languages[0]]}},
    {...file,profile:{...profile,enrolments:[{...profile.enrolments[0],resume:'https://example.test'}]}},
    {...file,profile:{...profile,languages:[{...profile.languages[0],recording:'private'}]}}
  ]
  const text = JSON.stringify(file)
  const boundary = text + ' '.repeat(maxProfileBytes - Buffer.byteLength(text))
  assert.equal(previewProfile(boundary,current,catalog).same,true)
  assert.ok(boundary.length + 1 < maxProfileBytes)
  for (const raw of ['{',boundary + ' ',...invalid.map(x => JSON.stringify(x))]) {
    assert.throws(() => previewProfile(raw,current,catalog))
    assert.deepEqual(current,profile)
  }
})
