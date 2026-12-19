const test = require('node:test')
const assert = require('node:assert/strict')
const {existsSync,mkdtempSync,readFileSync,rmSync} = require('node:fs')
const {tmpdir} = require('node:os')
const {join} = require('node:path')
const vm = require('node:vm')
const {mediaURL} = require('../web/shared/platform')
const {buildSite} = require('../infra/build-site.cjs')

const root = 'courses/ja/aobane/'
const badge = root+'lessons/badge-mix-up/'
const shared = root+'lessons/meet-ren/'
const cdn = 'https://media.example/ja/'
const manifest = {
  [root+'audio/intro-16.mp3']:cdn+'haru.1.mp3',
  [badge+'02-station.mp3']:cdn+'station.2.mp3',
  [badge+'02-station-clear.mp3']:cdn+'clear.3.mp3',
  [shared+'08-replay-practice.mp3']:cdn+'word.4.mp3',
  [shared+'ren.webp']:cdn+'ren.5.webp',
  [badge+'clue.webp']:cdn+'clue.6.webp'
}

function browser(globals={}) {
  const context = vm.createContext({
    LEARNING_MEDIA:manifest, course:{root}, clearTimeout, setTimeout, ...globals
  })
  context.window = context
  const run = js=>vm.runInContext(js,context)
  const load = file=>run(readFileSync(join(__dirname,'../web',file),'utf8'))
  load('shared/platform.js')
  return {load,run}
}

test('media lookup preserves offline references and unmapped course art',()=>{
  const art = badge+'../meet-ren/ren.webp'
  const local = badge+'02-station.mp3?v=previous'
  assert.equal(mediaURL(art),art)
  assert.equal(mediaURL(local),local)
  assert.equal(mediaURL(art,manifest),cdn+'ren.5.webp')
  assert.equal(mediaURL(local,manifest),cdn+'station.2.mp3')
  assert.equal(mediaURL('/'+root+'./audio/intro-16.mp3',manifest),cdn+'haru.1.mp3')
  for (const file of [root+'cafe.webp',root+'style.css','constructor',
    'https://another.example/'+art,'blob:local','file:///'+local]) {
    assert.equal(mediaURL(file,manifest),file)
  }
  assert.throws(()=>mediaURL('../'+art,manifest),/leaves the site root/)
  for (const file of ['courses/fr/town/audio/intro-16.mp3',badge+'missing.webp',shared+'missing.mp3?v=1'])
    assert.throws(()=>mediaURL(file,manifest),/Missing media URL/)
})

test('changing the dialogue delivery loads its own blob and preserves the cue clock',()=>{
  const {run} = browser()
  const audio = {pause(){},load(){},removeAttribute(){}}
  const tracks = [{file:'02-station.mp3',audioRevision:'original',duration:11,
    cues:[{at:1.78,take:'natural'},{at:3.69,take:'natural'}]}]
  const deck = run('Learning').playlist(tracks,badge,()=>{},{index:0,position:3.81},audio)
  assert.equal(audio.src,cdn+'station.2.mp3')
  deck.replaceTracks([{file:'02-station-clear.mp3',audioRevision:'new',duration:12,
    cues:[{at:1.78,take:'clear'},{at:3.847,take:'clear'}]}])
  assert.equal(audio.src,cdn+'clear.3.mp3')
  assert.equal(audio.currentTime,3.847)
  deck.close()
})

test('standalone and review playback resolve the same recording on the media host',()=>{
  const audio = {pause(){},play(){},hasAttribute(){return false}}
  const {load,run} = browser({
    Audio:class {constructor(){return audio}},
    recordings:{'intro-16':{}}, db:{slow:false}, recorder:null, document:{getElementById:()=>null}, lessonDeck:{}
  })
  load(root+'audio.js')
  run("playCard({clip:'intro-16'})")
  assert.equal(audio.src,cdn+'haru.1.mp3')
})

test('slideshow preloads the next image across lesson folders and keeps root artwork local',()=>{
  const images = []
  const {load,run} = browser({Image:class {constructor(){images.push(this)}}})
  load(root+'podcast.js')
  const deck = run('lessonSlideshow')
  const resolve = run('Learning.mediaURL')
  const track = {slides:[{at:0,file:'clue.webp'},{at:1,file:'../meet-ren/ren.webp'}]}
  deck({},[track],badge,resolve)({index:0,position:0})
  deck({},[{slides:[{at:0,file:'cafe.webp'}]}],root,resolve)({index:0,position:0})
  assert.deepEqual(images.map(image=>image.src),[cdn+'clue.6.webp',cdn+'ren.5.webp',root+'cafe.webp'])
})

test('the dictionary fetches the immutable pronunciation source without a stale query',async()=>{
  const sample = {audio:{file:'lessons/meet-ren/08-replay-practice.mp3?v=local',offset:1,cuts:[[12,160]]}}
  let requested
  const control = {setAttribute(){},addEventListener(){},removeAttribute(){},closest(){return this},querySelectorAll(){return []}}
  const {load,run} = browser({
    GuideData:{lines:new Map([['example',sample]])}, db:{}, location:{protocol:'https:'},
    $:()=>control, addEventListener(){}, AudioContext:class {resume(){} close(){}},
    async fetch(url){requested=url;return {ok:false}}
  })
  load(root+'word-guide.js')
  const guide = run('WordGuide').mount({...control,querySelector:()=>control},{pause(){}})
  guide.click({...control,dataset:{sample:'example'}})
  await Promise.resolve()
  guide.close()
  assert.equal(requested,cdn+'word.4.mp3')
})

test('the published index covers course recordings, all mixes, slides and isolated words',t=>{
  const {audioLessons,recordings,GuideData}=require('./audio-data')
  const out=mkdtempSync(join(tmpdir(),'media-routing-'))
  t.after(()=>rmSync(out,{recursive:true,force:true}))
  const {base}=buildSite({source:join(__dirname,'../web'),out,
    mediaBase:'https://samplemedia.blob.core.windows.net/lessons'})
  const html=readFileSync(join(out,'site/index.html'),'utf8')
  const [tag,file]=html.match(/<script src="(media-[a-f0-9]+\.js)"/)
  assert.ok(html.indexOf(tag)<html.indexOf('<script src="catalog.js'))
  const runtime=browser({LEARNING_MEDIA:undefined})
  runtime.run(readFileSync(join(out,'site',file),'utf8'))
  const resolve=runtime.run('Learning.mediaURL')
  function remote(path) {
    const url=resolve(root+path)
    assert.ok(url.startsWith(base+'/'),path)
    assert.ok(existsSync(join(out,'media',url.slice(base.length+1))),url)
  }
  for (const id of Object.keys(recordings)) remote('audio/'+id+'.mp3')
  for (const lesson of audioLessons.values()) for (const c of lesson.chapters) {
    for (const mix of [c,...Object.values(c.versions||{})]) remote(lesson.path+mix.file+'?v='+mix.audioRevision)
    for (const shot of c.slides) {
      const path=(lesson.artPath??lesson.path)+shot.file
      if (path.includes('/')) remote(path)
      else assert.ok(existsSync(join(out,'site',resolve(root+path))),path)
    }
  }
  for (const line of GuideData.lines.values()) {
    remote(line.audio.file)
    for (const [file] of Object.values(line.pronunciations||{})) remote(file)
  }
})
