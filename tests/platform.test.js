const test = require('node:test')
const assert = require('node:assert/strict')
const {select,progress,nextReview,player} = require('../web/shared/platform')
test('the URL selects only a course registered in the catalogue', () => {
  const list = [{id:'ja-aobane'},{id:'fr-studio'}, {id:'zh-hans-city'}]
  assert.equal(select(list,'fr-studio'),list[1])
  assert.equal(select(list,'../../other'),list[0])
  assert.throws(()=>select([list[0],list[0]]))
})
test('progress is isolated per course, including courses in the same language', () => {
  const data = new Map([['previous','{"reviews":3}']])
  const store = () => ({getItem:k=>data.get(k),setItem:(k,v)=>data.set(k,v)})
  const first = progress({id:'ja-aobane',legacyKey:'previous'},store)
  assert.equal(first.load(()=>({})).reviews,3)
  first.save({reviews:5})
  assert.equal(first.load(()=>({})).reviews,5)
  for(const id of ['ja-kansai','zh-city','fr-valley'])
    assert.equal(progress({id},store).load(()=>({reviews:0})).reviews,0)
  const blocked = progress({id:'fr'},()=>{throw Error('no storage')})
  assert.equal(blocked.save({}),false)
  assert.deepEqual(blocked.load(()=>({})),{})
})
test('review intervals and difficulty', () => {
  assert.deepEqual(nextReview(4,0,0),{at:600000,stage:0})
  assert.deepEqual(nextReview(4,1,0),{at:86400000,stage:3})
  assert.deepEqual(nextReview(5,2,0),{at:60*86400000,stage:5})
})
test('switching lines cancels stale callbacks and retains pitch', () => {
  const audio={pause(){},play(){},hasAttribute(){return false}}
  let ends=0,failures=0
  const p=player(i=>i,()=>failures++,audio)
  p.play('first',false,()=>ends++)
  const stale=audio.onended
  p.play('second',true,()=>ends++)
  stale()
  assert.equal(ends,0)
  assert.equal(audio.playbackRate,.78)
  assert.equal(audio.preservesPitch,true)
  audio.onended()
  assert.equal(ends,1)
  p.play(null,false)
  assert.equal(failures,1)
})

test('a dictionary pause keeps the exercise clock and only the active line can finish',()=>{
  const audio = {currentTime:0,pause(){},play(){},hasAttribute(){return false}}
  const times = []
  let ends = 0
  const p = player(id=>id,()=>assert.fail('unexpected playback failure'),audio)
  p.play('first',true,()=>ends++,t=>times.push(t))
  const end = audio.onended
  p.pause()
  assert.equal(p.active,true)
  assert.equal(p.playing,false)
  audio.currentTime = .85
  p.resume()
  assert.equal(p.playing,true)
  assert.equal(audio.playbackRate,.78)
  end()
  end()
  p.resume()
  assert.equal(p.active,false)
  assert.equal(p.playing,false)
  assert.deepEqual(times,[0,.85,null])
  assert.equal(ends,1)
})
