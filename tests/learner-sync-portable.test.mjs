import test from 'node:test'
import assert from 'node:assert/strict'
import Learning from '../web/shared/platform.js'
import {enrol,newProfile} from '../platform/profile/model.ts'
import {exportStudy,maxStudyBytes,readStudy} from '../platform/sync/portable.ts'
import {project} from '../platform/sync/projection.ts'

const schedule = Learning.nextReview
const owner = 'account:private-owner'
const phone = 'phone-private', tablet = 'Tablet-private'
function fixture() {
  const profile = {...newProfile(),displayName:'美咲',timeZone:'Asia/Tokyo'}
  const course = (language,courseId)=>{
    enrol(profile,{language,id:courseId})
    const scope = {learnerId:owner,language,courseId}
    return {scope,events:[]}
  }
  const ja = course('ja','ja-aobane'), zh = course('zh','zh-market')
  profile.enrolments[0].resume = 'S01'
  const card = {sessionId:'S01',cardId:'R01',stage:2,dueAt:500}
  ja.baseline = {...ja.scope,cards:[card],completed:['S00'],reviewCount:4}
  const add = (source,deviceId,sequence,label,action,time=1000)=>source.events.push({
    ...source.scope,sessionId:'S01',version:1,revision:'first',occurredAt:time,
    deviceId,eventId:'private-event-'+label,sequence,...action})
  const grade = grade=>({...card,type:'review',grade})
  // Out-of-order receipts, equal clocks, numeric sequences, and even two
  // distinct records sharing a device sequence must keep their study order.
  add(ja,phone,1,'p',grade(2))
  add(ja,tablet,10,'z',grade(0))
  add(ja,tablet,10,'a',grade(2))
  add(ja,tablet,2,'t',grade(1))
  add(ja,phone,2,'b',{type:'checkpoint',chapterId:'C02',cueId:'Q01',delivery:'clear',offsetMs:450},2000)
  add(ja,phone,3,'c',{type:'active',durationMs:30000},3000)
  add(ja,tablet,11,'d',{type:'save-word',senseId:'station.name'},4000)
  add(zh,phone,4,'e',{type:'practice',activityId:'A01',turnId:'T01'})
  add(zh,tablet,12,'f',{type:'attempt',activityId:'A01',skillId:'listen',outcome:'independent'},2000)
  add(zh,phone,5,'g',{type:'complete'},3000)
  return {profile,sources:[ja,zh]}
}

test('a local two-course preview keeps independent histories, evidence and review tie order without source identities',t=>{
  const {profile,sources} = fixture()
  const before = structuredClone({profile,sources})
  for (const key of ['indexedDB','localStorage','sessionStorage','fetch']) {
    const original = Object.getOwnPropertyDescriptor(globalThis,key)
    Object.defineProperty(globalThis,key,{configurable:true,get(){ throw Error('Unexpected origin access') }})
    t.after(()=>original ? Object.defineProperty(globalThis,key,original) : delete globalThis[key])
  }
  const text = exportStudy(profile,sources)
  for (const secret of [owner,phone,tablet,'private-event-','learnerId','guest:','ticket','receipt','token'])
    assert.equal(text.includes(secret),false)
  const {courses,...header} = JSON.parse(text)
  const preview = readStudy(text,schedule)
  assert.deepEqual(header,{format:'language-learning.study',version:1,exportedAt:preview.exportedAt,profile})
  assert.deepEqual(preview.profile,profile)
  assert.deepEqual(preview.courses.map(c=>[c.language,c.courseId]),[['ja','ja-aobane'],['zh','zh-market']])
  const [ja,zh] = preview.courses.map(c=>c.progress)
  const source = sources[0]
  const expected = project(source.events,source.scope,preview.exportedAt,schedule,source.baseline)
  assert.deepEqual(ja.cards,expected.cards)
  assert.deepEqual(ja.due,expected.due)
  assert.deepEqual(ja.history.slice(0,4).map(e=>e.grade),[1,2,0,2])
  assert.equal(ja.reviewCount,8)
  assert.equal(ja.activeMs,30000)
  assert.deepEqual([...ja.senses],['station.name'])
  assert.equal(ja.audio.get('S01').offsetMs,450)
  assert.deepEqual([...ja.completed],['S00'])
  assert.deepEqual([...zh.completed],['S01'])
  assert.equal(zh.reviewCount,0)
  assert.equal(zh.activeMs,null)
  assert.equal(zh.practice.size,0)
  assert.equal(zh.history[1].outcome,'independent')
  assert.ok([...ja.history,...zh.history].every(e=>e.learnerId==='portable:preview'))
  const reversed = structuredClone(sources)
  reversed[0].events.reverse()
  assert.deepEqual(JSON.parse(exportStudy(profile,reversed)).courses,courses)
  preview.profile.languages.length = 0
  ja.history[0].grade = 0
  assert.deepEqual({profile,sources},before)
  assert.deepEqual(readStudy(text,schedule).profile,profile)
})

test('a selected enrolled course can have no study yet or a device clock ahead of the export',()=>{
  const {profile,sources} = fixture()
  const zh = sources[1]
  zh.events = []
  const empty = readStudy(exportStudy(profile,[zh]),schedule)
  assert.equal(empty.courses.length,1)
  assert.equal(empty.courses[0].progress.history.length,0)
  const ja = sources[0]
  ja.events.at(-1).occurredAt = Date.now()+14*60000
  const future = readStudy(exportStudy(profile,[ja]),schedule)
  assert.ok(future.courses[0].progress.history.at(-1).occurredAt>future.exportedAt)
})

test('export rejects mixed owners, duplicate identities, unapproved data and unsupported versions without mutation',()=>{
  for (const change of [
    p=>p.accessToken='secret', (p,s)=>s.length=0, (p,s)=>s[0].scope.ticket='private',
    (p,s)=>s[0].baseline.learnerId='foreign', (p,s)=>s[0].baseline.cards[0].audio='private',
    (p,s)=>s[0].baseline.completed.push('S00'), (p,s)=>s[0].events[0].learnerId='foreign',
    (p,s)=>s[0].events[0].courseId='zh-market', (p,s)=>s[0].events[0].version=2,
    (p,s)=>s[1].events[0].recording='private', (p,s)=>s[1].events[0].eventId=s[0].events[0].eventId,
    (p,s)=>s[0].events.push(s[0].events[0]), (p,s)=>s[0].events[0].occurredAt=Date.now()+3600000,
    (p,s)=>{ s[1].scope.learnerId='other'; s[1].events.forEach(e=>e.learnerId='other') },
    (p,s)=>s[1]=s[0], p=>p.enrolments.pop()
  ]) {
    const input = fixture()
    change(input.profile,input.sources)
    const original = structuredClone(input)
    assert.throws(()=>exportStudy(input.profile,input.sources),String(change))
    assert.deepEqual(input,original)
  }
})

test('preview fails closed on malformed or oversized files, hidden fields, alias collisions and chronology changes',()=>{
  const {profile,sources} = fixture()
  const text = exportStudy(profile,sources)
  for (const change of [
    f=>f.version=2, f=>f.format='language-learning.profile', f=>f.exportedAt=-1,
    f=>f.exportedAt=Number.MAX_SAFE_INTEGER, f=>f.profile.version='1', f=>f.token='private',
    f=>f.profile.languages[0].auth='private', f=>f.profile.enrolments[0].learnerId=owner,
    f=>f.profile.enrolments[0].language='zh', f=>f.courses=[], f=>f.courses[1]=f.courses[0],
    (f,c)=>c.receipts=[], (f,c)=>c.baseline.key='guest:123:0', (f,c)=>c.baseline.cards[0].rawAudio='private',
    (f,c)=>c.baseline.cards.push(c.baseline.cards[0]), (f,c)=>c.baseline.reviewCount=Number.MAX_SAFE_INTEGER,
    (f,c,e)=>e.version=2, (f,c,e)=>e.language='ja', (f,c,e)=>e.ticket='private',
    (f,c,e)=>e.learnerId=owner, (f,c,e)=>e.deviceId=phone, (f,c,e)=>e.eventId=c.events[1].eventId,
    (f,c,e)=>e.eventId=f.courses[1].events[0].eventId, (f,c,e)=>e.grade=-1,
    (f,c,e)=>e.occurredAt=5000, (f,c,e)=>e.occurredAt=0.5, (f,c,e)=>e.sequence=100,
    (f,c)=>c.events.at(-1).occurredAt=Date.now()+3600000
  ]) {
    const file = JSON.parse(text)
    change(file,file.courses[0],file.courses[0].events[0])
    assert.throws(()=>readStudy(JSON.stringify(file),schedule),String(change))
  }
  for (const bad of ['null','[]','{',text.slice(0,-1),text.padEnd(maxStudyBytes),text.padEnd(maxStudyBytes+1)])
    assert.throws(()=>readStudy(bad,schedule))
  assert.deepEqual(readStudy(text,schedule).profile,profile)
})
