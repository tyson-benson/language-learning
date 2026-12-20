const test = require('node:test')
const assert = require('node:assert/strict')
const {readFileSync} = require('node:fs')
const {join} = require('node:path')
const vm = require('node:vm')

const script = readFileSync(join(__dirname, '../web/courses/ja/aobane/podcast.js'), 'utf8')
const tracks = [
  {slides: [{at:0, file:'gate.webp', alt:'Emi arrives'}, {at:3, file:'map.webp', alt:'Ren waves'}]},
  {slides: [{at:0, file:'desk.webp', alt:'Emi and Ren at the desk'}]},
  {}
]

function setup() {
  const requests = []
  class Image {
    constructor() { requests.push(this) }
    finish(ok = true) {
      this.complete = true
      this.naturalWidth = ok ? 1280 : 0
      if (ok) this.onload?.()
      else this.onerror?.()
    }
  }
  const stage = {
    replaceChildren(...frames) {
      this.frames = frames
      this.lastElementChild = frames.at(-1)
    }
  }
  const slideshow = vm.runInNewContext(script + ';lessonSlides', {Image})
  const show = slideshow(tracks, 'art/', path=>path, (...images)=>stage.replaceChildren(...images))
  return {show, requests, stage}
}

test('stills follow the media position across paused seeks, speed changes and repeats', () => {
  const {show, requests, stage} = setup()
  show({index:0, position:1.8, playing:false})
  assert.deepEqual(requests.map(r => r.src), ['art/gate.webp', 'art/map.webp'])
  requests[0].finish()
  requests[1].finish()
  show({index:0, position:2.99, rate:0.5, playing:true})
  assert.equal(stage.lastElementChild.alt, 'Emi arrives')
  show({index:0, position:3, playing:false})
  assert.equal(stage.lastElementChild, requests[1])
  assert.equal(stage.lastElementChild.alt, 'Ren waves')
  assert.equal(requests[0].alt, '')
  assert.equal(requests[2].src, 'art/desk.webp')
  show({index:0, position:0, repeat:'chapter'})
  requests[3].finish()
  assert.deepEqual(stage.frames.map(r => r.alt), ['', 'Emi arrives'])
})

test('late images cannot replace another chapter and missing images leave the fallback visible', () => {
  const {show, requests, stage} = setup()
  show({index:0, position:1})
  show({index:1, position:0})
  requests[2].finish()
  requests[0].finish()
  assert.equal(stage.lastElementChild.alt, 'Emi and Ren at the desk')
  show({index:0, position:4})
  requests[3].finish(false)
  assert.equal(stage.frames.length, 0)
  show({index:1, position:0})
  requests[4].finish()
  assert.equal(stage.lastElementChild.alt, 'Emi and Ren at the desk')
  show({index:2, position:0})
  assert.equal(stage.frames.length, 0)
})
