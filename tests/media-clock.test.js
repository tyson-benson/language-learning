const test = require('node:test')
const assert = require('node:assert/strict')
const {playlist} = require('../web/shared/platform')

function setup(t, observe) {
  let now = 0
  t.mock.method(performance,'now',()=>now)
  const tracks = ['one.mp3','two.mp3'].map(file=>({file,duration:4,cues:[{at:0},{at:2}]}))
  const spans = []
  const audio = {
    paused:true, readyState:4, volume:1,
    set src(file) { this.currentTime = 0; this.ended = false },
    play() { this.paused = false },
    pause() { this.paused = true },
    removeAttribute() {}, load() {}
  }
  const deck = playlist(tracks,'',()=>{},{},audio,null,tracks,
    observe ?? ((...span)=>spans.push(span)))
  t.after(()=>deck.close())
  function tick(time, elapsedMs = 250, event = 'ontimeupdate') {
    now += elapsedMs
    audio.currentTime = time
    audio[event]()
  }
  return {deck,audio,tick,tracks,spans}
}

test('a play request, pause, mute and stalled clock contribute no listening',t=>{
  const {deck,audio,tick,tracks:[track],spans} = setup(t)
  deck.play()
  tick(.25)
  tick(.5)
  assert.deepEqual(spans,[])
  audio.onplaying()
  tick(.75)
  tick(.75,5000)
  audio.onwaiting()
  tick(.8,5000)
  tick(.85)
  assert.deepEqual(spans,[[track,.5,.75]])
  audio.onplaying()
  tick(1)
  deck.pause()
  tick(1.25)
  deck.play()
  audio.onplaying()
  audio.muted = true
  tick(1.5)
  audio.muted = false
  tick(1.75)
  audio.volume = 0
  tick(2)
  audio.volume = 1
  audio.onvolumechange()
  tick(2.25)
  tick(2.5)
  assert.deepEqual(spans,[[track,.5,.75],[track,.85,1],[track,2.25,2.5]])
})

test('seeks, scrubs and implausible clock jumps never bridge skipped audio',t=>{
  const {deck,audio,tick,tracks:[track],spans} = setup(t)
  deck.seek(.5,false)
  audio.onseeked()
  deck.play()
  audio.onplaying()
  tick(.75,180) // quantized clock
  tick(.73,10) // small backwards correction
  tick(1)
  deck.seek(1.25)
  tick(1.25,300,'onseeked')
  tick(1.5)
  audio.onseeking()
  tick(1.75)
  tick(1.75,0,'onseeked')
  tick(3.25,10)
  tick(3.5)
  assert.deepEqual(spans,[[track,.5,.75],[track,.75,1],[track,1.25,1.5],[track,3.25,3.5]])
})

test('a line loop clips overshoot and can start a fresh pass without a second playing event',t=>{
  const {deck,audio,tick,tracks:[track],spans} = setup(t)
  deck.play()
  audio.onplaying()
  deck.changeRepeat('line')
  tick(1.75,1750)
  tick(2.06,310)
  assert.equal(audio.currentTime,0)
  audio.onseeked()
  tick(.25)
  assert.deepEqual(spans,[[track,0,1.75],[track,1.75,2],[track,0,.25]])
})

test('a final native clock reading counts once on its own mix, even across chapter changes',t=>{
  const {deck,audio,tick,tracks,spans} = setup(t)
  deck.play()
  audio.onplaying()
  const stale = audio.onended
  tick(3.75,3750)
  audio.paused = audio.ended = true
  tick(4,250,'onended')
  stale()
  audio.onplaying()
  tick(.25)
  const alternate = {...tracks[1],file:'slow.mp3'}
  deck.replaceTracks([tracks[0],alternate])
  audio.onseeked()
  audio.onplaying()
  tick(.5)
  audio.paused = audio.ended = true
  tick(4,3500)
  audio.onended()
  assert.equal(spans[2][0],tracks[1])
  assert.equal(spans[3][0],alternate)
  assert.deepEqual(spans,[[tracks[0],0,3.75],[tracks[0],3.75,4],[tracks[1],0,.25],
    [alternate,.25,.5],[alternate,.5,4]])
})

test('observer errors cannot stop a lesson',t=>{
  const {deck,audio,tick} = setup(t,()=>{ throw Error('Unavailable') })
  deck.play()
  audio.onplaying()
  tick(.25)
  assert.ok(deck.playing)
})
