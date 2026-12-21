import {test} from 'node:test'
import assert from 'node:assert/strict'
import {execFileSync} from 'node:child_process'
import {createHash} from 'node:crypto'
import {mkdir, mkdtemp, readFile, readdir, rm, symlink, writeFile} from 'node:fs/promises'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {brotliCompressSync} from 'node:zlib'
import {fileURLToPath} from 'node:url'
import {courseRevision} from '../tools/course-revision.mjs'
import {readCourse} from '../tools/course-reader.cjs'
import {syncCatalogue} from './sync-catalogue.mjs'
import {archiveCatalogue, packageCatalogues} from './sync-releases.mjs'
import {capture, validateEvent} from '../platform/guest-events.ts'

const catalogue = await syncCatalogue()
const session = id => catalogue.sessions.find(row => row.id === id)
const badge = session('B01-E01-S009')

test('course revision matches the original shell hash of the checked-out bytes', async () => {
  const hash = createHash('sha256')
  for (const source of ['web/courses/ja/aobane/session-index.js', 'web/courses/ja/aobane/course-map.js',
    'courses/ja/aobane/shared/word-recordings.json']) {
    hash.update(await readFile(new URL('../'+source, import.meta.url)))
  }
  assert.equal(await courseRevision(), hash.digest('hex').slice(0,16))
  assert.equal(catalogue.revision, await courseRevision())
})

test('CLI emits the same ID-only catalogue from a different working directory', () => {
  const script = fileURLToPath(new URL('./sync-catalogue.mjs', import.meta.url))
  const output = execFileSync(process.execPath, [script], {cwd:new URL('.', import.meta.url), encoding:'utf8'})
  assert.deepEqual(JSON.parse(output, (_,value) => {
    if (typeof value === 'string') assert.match(value, /^[a-zA-Z0-9._:-]{1,160}$/)
    return value
  }), catalogue)
  const reader = readCourse('ja-aobane')
  assert.deepEqual(catalogue.sessions.map(s => s.id), [...reader.sessions.keys()])
  assert.equal(catalogue.reading.length, reader.chapters.length)
  assert.equal(catalogue.sessions.flatMap(s => s.chapters).length,
    [...reader.audioLessons.values()].flatMap(l => l.chapters).length)
})

test('checkpoints and scored turns retain their actual owners and available deliveries', () => {
  const activity = id => badge.activities.find(a => a.id === id)
  assert.deepEqual(activity('A001'), {id:'A001',skills:['read'],turns:['T001']})
  assert.deepEqual(activity('A008'), {id:'A008',skills:['speak'],turns:['T001','T002']})
  assert.deepEqual(badge.chapters.find(c => c.id==='C02'),
    {id:'C02',cues:['Q001','Q002','Q003','Q004'],deliveries:['natural','clear','practice']})
  assert.ok(badge.chapters.find(c => c.id==='C04').deliveries.includes('guided'))
  assert.deepEqual(session('LB01-E01-S001').chapters[0], {id:'C01',cues:['Q001'],deliveries:['natural']})
  const vowels = session('B01-E01-S002').activities.find(a => a.id==='listen')
  assert.deepEqual(vowels.turns, ['T001','T002','T003','T004','T005'])
})

test('review slots distinguish session cards, story lines and shared example keys', () => {
  assert.deepEqual(badge.cards, ['R001','R002'])
  assert.ok(catalogue.reading.find(r => r.id==='LB01').cards.includes('L001'))
  assert.ok(catalogue.reference.includes('ex-B01-0'))
  assert.ok(catalogue.reference.includes('way:B01-1:1'))
  assert.ok(!catalogue.reference.includes('way:B01-1:0'))
  assert.ok(!catalogue.reference.includes('way:story-LB01:0'))
  for (const cards of [catalogue.reference, ...catalogue.reading.map(r=>r.cards),
    ...catalogue.sessions.map(s=>s.cards)]) assert.equal(cards.length, new Set(cards).size)
})

test('the guest writer and catalogue agree on drill IDs and skills', () => {
  const drills = new Map(catalogue.drills.map(({id,skills}) => [id,skills]))
  assert.equal(drills.size, catalogue.drills.length)
  const events = capture(undefined, {sessions:[],cards:{}}, {id:'12-34',revision:1,sequence:0},
    {language:catalogue.language,id:catalogue.courseId,revision:catalogue.revision}, [
      {type:'drill',slot:'fd:hiragana:あ',skillId:'read',outcome:'independent'},
      {type:'drill',slot:'way:B01-1:0',skillId:'notice',outcome:'miss'},
      {type:'drill',slot:'way:FB02-2:2',skillId:'speak',outcome:'independent'}
    ])
  for (const event of events) {
    assert.equal(event.sessionId, 'reference')
    assert.ok(drills.get(event.activityId).includes(event.skillId))
  }
  assert.ok(catalogue.reference.includes(events[0].activityId))
  assert.deepEqual(drills.get(events[0].activityId), ['read','listen','speak'])
  assert.deepEqual(drills.get(events[1].activityId), ['notice','speak'])
  assert.ok(!drills.has('ex-B01-0'))
})

test('every published exercise, card and audio cue fits the guest event contract', () => {
  let sequence = 0
  function check(sessionId, evidence) {
    validateEvent({version:1, learnerId:'guest:12-34:0', deviceId:'12-34', eventId:'12-34:'+(++sequence),
      sequence, occurredAt:1000, language:catalogue.language, courseId:catalogue.courseId,
      revision:catalogue.revision, sessionId, ...evidence})
  }
  for (const session of catalogue.sessions) {
    check(session.id,{type:'complete'})
    for (const {id:activityId,skills,turns} of session.activities) {
      for (const skillId of skills) for (const turnId of turns.length ? turns : [null])
        check(session.id,{type:'attempt',activityId,skillId,outcome:'supported',...(turnId ? {turnId} : {})})
    }
    for (const {id:chapterId,deliveries,cues} of session.chapters) {
      for (const delivery of deliveries) for (const cueId of cues)
        check(session.id,{type:'checkpoint',chapterId,delivery,cueId,offsetMs:500})
    }
  }
  const reference = {id:'reference',cards:catalogue.reference}
  for (const {id,cards} of [...catalogue.sessions,...catalogue.reading,reference]) {
    for (const cardId of cards) check(id,{type:'review',cardId,grade:2,stage:2,dueAt:3000})
  }
  for (const {id:activityId,skills} of catalogue.drills) {
    for (const skillId of skills) check('reference',{type:'attempt',activityId,skillId,outcome:'independent'})
  }
})

const filename = data => 'ja-aobane-'+data.revision+'.json'
const bytes = data => Buffer.from(JSON.stringify(data)+'\n')
const approval = data => createHash('sha256').update(bytes(data)).digest('hex')+'  '+filename(data)+'\n'

async function fixture(t) {
  const root = await mkdtemp(join(tmpdir(),'sync-releases-'))
  t.after(()=>rm(root,{recursive:true,force:true}))
  const directory = join(root,'releases')
  await mkdir(directory)
  const pins = join(directory,'approved.txt')
  await writeFile(pins,approval(catalogue))
  return {root,directory,pins,output:join(root,'out')}
}

test('the packaging command emits only the pinned catalogues with the original CLI bytes',async t=>{
  const {root,output} = await fixture(t)
  const script = fileURLToPath(new URL('./sync-catalogue.mjs',import.meta.url))
  execFileSync(process.execPath,[script,'--package','out'],{cwd:root})
  const approved = await readFile(new URL('./sync-releases/approved.txt',import.meta.url),'utf8')
  const names = approved.trimEnd().split(/\r?\n/).map(line=>line.split('  ')[1])
  assert.deepEqual((await readdir(output)).sort(),names.sort())
  assert.deepEqual(await readFile(join(output,filename(catalogue))),bytes(catalogue))
  assert.throws(()=>execFileSync(process.execPath,[script,'--package'],{cwd:root,stdio:'pipe'}))
})

test('an archive keeps prior offline IDs and publication cannot replace an approved revision',async t=>{
  const {directory,pins,output} = await fixture(t)
  const next = {...catalogue,revision:'1234567890abcdef',reference:catalogue.reference.slice(1)}
  await assert.rejects(archiveCatalogue({...next,revision:catalogue.revision},directory),/Unapproved/)
  await assert.rejects(packageCatalogues(next,output,directory),/last approved/)
  await archiveCatalogue(catalogue,directory)
  await archiveCatalogue(catalogue,directory)
  await writeFile(pins,approval(catalogue)+approval(next))
  await packageCatalogues(next,output,directory)
  assert.deepEqual(await readFile(join(output,filename(catalogue))),bytes(catalogue))
  assert.deepEqual(await readFile(join(output,filename(next))),bytes(next))
  await assert.rejects(packageCatalogues(next,output,directory),/empty catalogue output/)
  assert.deepEqual(await readFile(join(output,filename(next))),bytes(next))
})

test('missing, altered, mislabelled and stray archives stop the entire build before any output',async t=>{
  const {directory,pins,output} = await fixture(t)
  const prior = {...catalogue,revision:'0123456789abcdef'}
  const archive = join(directory,filename(prior)+'.br')
  await writeFile(pins,approval(prior)+approval(catalogue))
  await assert.rejects(packageCatalogues(catalogue,output,directory),/Missing approved/)
  await writeFile(archive,brotliCompressSync(bytes(catalogue)))
  await assert.rejects(packageCatalogues(catalogue,output,directory),/Unapproved/)
  await writeFile(pins,approval(catalogue).replace(catalogue.revision,prior.revision)+approval(catalogue))
  await assert.rejects(packageCatalogues(catalogue,output,directory),/identity/)
  await writeFile(pins,approval(prior)+approval(catalogue))
  await writeFile(archive,Buffer.concat([brotliCompressSync(bytes(prior)),Buffer.of(1)]))
  await assert.rejects(packageCatalogues(catalogue,output,directory),/Trailing data/)
  await writeFile(pins,approval(catalogue))
  await assert.rejects(packageCatalogues(catalogue,output,directory),/Unexpected catalogue archive/)
  await assert.rejects(readdir(output),{code:'ENOENT'})
})

test('only unique lowercase pins, regular archives and an empty real output directory are allowed',async t=>{
  const {directory,pins,output} = await fixture(t)
  const current = approval(catalogue)
  for (const invalid of [current+current,current.toUpperCase(),current.replace('ja-aobane','../ja-aobane'),
    current.replace('.json','.json.br'),current.slice(1),'']) {
    await writeFile(pins,invalid)
    await assert.rejects(packageCatalogues(catalogue,output,directory),/Invalid or repeated/)
  }
  await writeFile(pins,current)
  const other = output+'-external'
  await mkdir(other)
  await symlink(other,output,'junction')
  await assert.rejects(packageCatalogues(catalogue,output,directory),/empty catalogue output/)
  assert.deepEqual(await readdir(other),[])
  await mkdir(join(directory,filename(catalogue)+'.br'))
  await assert.rejects(packageCatalogues(catalogue,output,directory),/regular release files/)
})
