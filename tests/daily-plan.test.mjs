import assert from 'node:assert/strict'
import {test} from 'node:test'
import {dailyPlan, fitPlan} from '../platform/plan/model.ts'

const now = Date.parse('2026-12-22T00:10:00Z')
const hour = 3_600_000
const scope = {learnerId:'guest', courseId:'ja-aobane', language:'ja'}

const envelope = {...scope,version:1,deviceId:'mobile',sessionId:'session0',revision:'v1'}
function fixture(language = 'ja') {
  const settings = {dailyMinutes:15,languageMinutes:15,timeZone:'Australia/Sydney'}
  const sessions = ['Meet Ren','Give your name','Two beats'].map((title,i) => ({
    id:'session' + i, trackId:'core', title, level:'Beginner', episode:'A voice at the station',
    started:false, done:false, time:i ? '5 min' : '7 min',
    audio:i ? undefined : {title:'Meet Ren', duration:'4:00', position:'', finished:false}
  }))
  const reviews = {due:0, total:0}
  const studio = {
    reader:{course:{id:scope.courseId, language}, tracks:[{id:'core'}], sessions:() => sessions},
    progress:{preferences:() => settings, currentTrack:() => 'core', lastSession:() => undefined},
    reviews:{summary:() => reviews}, sync:{status:() => 'local'}
  }
  const plan = (events, at = now) => dailyPlan(studio,at,events && {baseline:{...scope,completed:[],cards:[],reviewCount:0}, events})
  return {sessions,settings,reviews,plan,studio}
}

test('a new learner can listen then practise within the five-minute option without an online history', () => {
  const {plan,sessions} = fixture()
  const {items, remaining} = plan()
  assert.equal(remaining,15)
  assert.deepEqual(items.slice(0,2).map(step => [step.kind,step.minutes]), [['audio',4],['practice',3]])
  const short = fitPlan(items,5)
  assert.equal(short.planned,5)
  assert.match(short.steps[1].reason,/Pause after 1 min/)
  assert.equal(fitPlan(items,0).steps.length,0)
  sessions[0].audio.position = 'Chapter 2 · 0:14'
  assert.equal(plan().items[0].action, 'Resume audio')
  sessions[0].audio.finished = true
  sessions[0].audio.position = ''
  assert.equal(plan().items[0].kind,'practice')
  sessions[0].started = true
  assert.equal(plan().items[0].action,'Resume practice')
  sessions[0].started = false
  sessions[0].done = true
  assert.equal(plan().items[0].session,'session1')
})

test('even after a missed week, the due queue leaves time for the next story step', () => {
  const {plan,reviews} = fixture()
  reviews.total = reviews.due = 500
  const {items} = plan([],now + 7 * 24 * hour)
  assert.equal(items[0].kind,'review')
  assert.equal(items[0].minutes,3)
  for (let budget=1;budget<=120;budget++) {
    const {planned,steps} = fitPlan(items,budget)
    assert.ok(planned <= budget && planned > 0)
    assert.equal(planned,steps.reduce((sum,s) => sum + s.minutes,0))
    assert.ok(steps.length <= 4)
    if (budget > 1) assert.equal(steps[1].session,'session0')
  }
  assert.equal(reviews.due,500)
})

test('two active languages share a limited daily goal, including the last odd minute', () => {
  const japanese = fixture()
  const french = fixture('fr')
  for (const {settings} of [japanese, french]) {
    settings.languageGoals = [{language:'ja',dailyMinutes:15},{language:'fr',dailyMinutes:15}]
  }
  assert.equal(japanese.plan().goal + french.plan().goal,15)
  assert.equal(japanese.plan().goal + japanese.plan([],now + 24 * hour).goal,15)
  japanese.settings.dailyMinutes = 1
  assert.equal(japanese.plan().goal + japanese.plan([],now + 24 * hour).goal,1)
  japanese.settings.dailyMinutes = 60
  assert.equal(japanese.plan().goal,15)
})

test('practice time follows the profile day and counts a replayed event once, even after an offline merge', () => {
  const {plan,settings} = fixture()
  const activity = {...envelope, type:'active', durationMs:125000, occurredAt:now - hour, sequence:5, eventId:'a'}
  const events = [activity, {...activity,courseId:'other',eventId:'b'}, {...activity,learnerId:'other',eventId:'c'},
    {...activity,language:'fr',eventId:'d'}, {...envelope,type:'listen',chapterId:'ch1',delivery:'natural',replay:true,occurredAt:now,sequence:6,eventId:'e'}, activity]
  assert.equal(plan(events).remaining,13)
  assert.deepEqual(plan(events),plan([activity]))
  settings.timeZone = 'UTC'
  assert.equal(plan(events).remaining,15)
  assert.equal(plan([{...activity,occurredAt:now,durationMs:16 * 60000}]).remaining,0)
})

test('recent unresolved evidence suggests targeted practice until answered independently or completed today', () => {
  const {plan,sessions} = fixture()
  sessions[0].done = true
  const attempt = {...envelope, type:'attempt', activityId:'a', skillId:'listen',
    outcome:'supported', eventId:'e1', sequence:1, occurredAt:now - 36 * hour}
  const retry = {...attempt,eventId:'e2',sequence:2,occurredAt:now,outcome:'independent'}
  const focus = events => plan(events).items.find(step => step.session === 'session0')
  assert.match(focus([attempt]).reason,/listening/)
  assert.equal(focus([retry,attempt,attempt]),undefined)
  assert.equal(focus([attempt,{...envelope,eventId:'e3',sequence:3,occurredAt:now,type:'complete'}]),undefined)
  assert.equal(focus([{...attempt, occurredAt:now - 31 * 24 * hour}]),undefined)
  assert.equal(focus([{...attempt, outcome:'ungraded'}]),undefined)
})

test('revision scenes follow recent gaps in completed stories and disappear after later independent recall',()=>{
  for (const [sessionId,scene] of [['B01-E03-S001','bus'],['SB02-E03-S001','lodge']]) {
    const {plan,sessions} = fixture()
    sessions[0].id = sessionId
    const miss = {...envelope, sessionId, type:'attempt', activityId:'a', skillId:'listen',
      outcome:'miss', eventId:'weak', sequence:1, occurredAt:now-48*hour}
    const revision = events => plan(events).items.find(step=>step.revision)?.revision.id
    assert.equal(revision([miss]),undefined)
    sessions[0].done = true
    assert.equal(revision([]),undefined)
    assert.equal(revision([miss]),scene)
    assert.equal(revision([{...miss,occurredAt:now - 31*24*hour}]),undefined)
    assert.equal(revision([miss,{...miss,eventId:'later',sequence:2,occurredAt:now,outcome:'independent'}]),undefined)
  }
})

test('a signed-in plan uses the same weak skill, measured pace and remaining time after an offline merge',()=>{
  const {studio,sessions,settings} = fixture()
  studio.progress.accountKey = 'private'
  studio.sync.status = () => 'account'
  sessions[0].id = 'B01-E03-S001'
  sessions[0].done = true
  settings.dailyMinutes = settings.languageMinutes = 9
  const baseline = {...scope,learnerId:'learner',completed:[],cards:[],reviewCount:0}
  const past = {...envelope,learnerId:baseline.learnerId,sessionId:sessions[0].id,occurredAt:now-48*hour}
  const events = [
    {...past,sequence:1,eventId:'first',type:'attempt',activityId:'a',skillId:'listen',outcome:'miss'},
    {...past,sequence:2,eventId:'finish',type:'complete'},
    {...past,sequence:3,eventId:'elapsed',type:'active',durationMs:59000},
    {...past,sequence:4,eventId:'new',type:'active',durationMs:59000,occurredAt:now-hour},
    {...past,sequence:5,eventId:'more',type:'active',durationMs:21000,occurredAt:now-hour+21000},
    {...past,sequence:6,eventId:'elsewhere',type:'active',durationMs:60000,deviceId:'other'},
    {...past,sequence:7,eventId:'foreign',type:'active',durationMs:60000,learnerId:'someone'}
  ]
  const plan = dailyPlan(studio,now,{baseline,events})
  assert.equal(plan.remaining,8)
  assert.equal(plan.items[0].session,sessions[0].id)
  assert.equal(plan.items[0].minutes,2)
  assert.match(plan.items[0].reason,/listening.*recent pace/)
  assert.equal(plan.items[0].revision,undefined)
  assert.deepEqual(plan,dailyPlan(studio,now,{baseline,events:[...events,...events].reverse()}))
  assert.equal(fitPlan(plan.items,5).planned,5)
  settings.timeZone = 'UTC'
  assert.equal(dailyPlan(studio,now,{baseline,events}).remaining,9)
  assert.equal(dailyPlan(studio,now).items[0].session,'session1')
})

test('an account plan respects the daily review limit across tracks, unique ratings and timezone changes',()=>{
  const {studio,reviews,settings} = fixture()
  studio.sync.status = () => 'account'
  reviews.total = reviews.due = 25
  const baseline = {...scope,learnerId:'learner',completed:[],cards:[],reviewCount:80}
  const rated = {...envelope,learnerId:'learner',sessionId:'other-track',occurredAt:now-hour,
    sequence:1,eventId:'rating',type:'review',stage:1,dueAt:now+24*hour,cardId:'R1',grade:2}
  const events = [rated,rated,{...rated,eventId:'other',learnerId:'someone'}]
  const first = limit => dailyPlan(studio,now,{baseline,events},limit).items[0]
  assert.equal(first(1).kind,'audio')
  assert.equal(first(5).minutes,1)
  assert.match(first(5).reason,/4 of 25/)
  assert.equal(first(0).minutes,3)
  settings.timeZone = 'UTC'
  assert.equal(first(1).kind,'review')
  assert.equal(reviews.due,25)
})

test('both limits include activity in other enrolled courses, across time zones and an offline retry',()=>{
  const {settings,studio} = fixture()
  settings.dailyMinutes = 10
  settings.languageGoals = [{language:'ja',dailyMinutes:15},{language:'zh',dailyMinutes:15}]
  studio.progress.accountKey = 'test'
  function journal(language,courseId,minutes,learnerId='account') {
    const owner = {language,courseId,learnerId}
    const active = {...envelope,...owner,type:'active',durationMs:minutes*60000,occurredAt:now-hour,sequence:1,eventId:'a'}
    return {baseline:{...owner,completed:[],cards:[],reviewCount:0},events:[active,active]}
  }
  const main = journal('ja','ja-aobane',0.5)
  const extra = journal('ja','ja-harbour',0.5)
  const zh = journal('zh','zh-lantern',7)
  const otherCourses = [extra,zh,journal('zh','other',10,'somebody')]
  const plan = () => dailyPlan(studio,now,{...main,otherCourses})
  assert.equal(plan().active,1)
  assert.equal(plan().goal,5)
  assert.equal(plan().sharedActive,8)
  assert.equal(plan().remaining,2)
  assert.equal(fitPlan(plan().items,plan().remaining).planned,2)
  const before = plan()
  for (const source of [main,...otherCourses]) source.events.pop()
  otherCourses.reverse()
  assert.deepEqual(plan(),before)
  otherCourses.push(journal('zh','zh-river',2))
  assert.equal(plan().remaining,0)
  settings.timeZone = 'UTC'
  assert.equal(plan().remaining,5)
  assert.equal(plan().sharedActive,0)
  assert.equal(dailyPlan(studio,now+7*24*hour,{...main,otherCourses}).remaining,5)
})
