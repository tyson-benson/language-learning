const test = require('node:test')
const assert = require('node:assert/strict')
const {createBusCheck} = require('../web/courses/ja/aobane/badge-desk.js')

function setup(random = 0, deck = {}) {
  const audio = [], links = []
  const check = createBusCheck({
    changed(){},
    play(clip,ended){ audio.push({clip,ended}) },
    practise(id){ links.push(id) },
    guesthouse(){
      return {label:'Resume · Whose booking?',open:()=>links.push('B02-E01-S001')}
    }
  },()=>random,deck)
  const screen = check.screen
  function press(label) {
    const action = screen().actions.find(a=>a.label===label)
    assert.ok(action,'Expected action '+label+' on '+screen().title)
    action.run()
  }
  function sign(correct = true) {
    const {card:[name,kana],actions} = screen()
    assert.match(kana,/^[ぁ-ん]+$/)
    assert.equal(actions.length,2)
    const right = actions.findIndex(a=>a.label===name+'行き')
    assert.notEqual(right,-1)
    for (const a of actions) assert.doesNotMatch(a.label,/青羽|桜台|星川/)
    actions[correct ? right : 1-right].run()
    return right
  }
  function hear(clip) {
    press('I asked · Hear the reply')
    assert.equal(audio.at(-1).clip,clip)
    assert.equal(screen().transcript,undefined)
    assert.doesNotMatch(JSON.stringify(screen()),/ですか|My bus|はい|いいえ/)
    audio.at(-1).ended()
    assert.equal(screen().transcript,undefined)
  }
  function respond(here,board = here) {
    press(here ? 'My bus is here.' : 'My bus is over there.')
    press(board ? 'Thank the driver and board.' : 'Stay off and check at the other door.')
  }
  function scores() { return screen().results.map(r=>Object.fromEntries(r.scores)) }
  return {check,screen,press,sign,hear,respond,scores,audio,links}
}

test('two new signs, correction, a repeat and a second driver before boarding, then confirmation',()=>{
  const {check,screen,press,sign,hear,respond,scores,audio,links} = setup()
  assert.equal(screen(),undefined)
  check.begin()
  const [first] = screen().card
  assert.equal(sign(),0)
  hear('bus-redirect')
  press('Hear it again')
  assert.equal(audio.at(-1).clip,'bus-redirect')
  audio.at(-1).ended()
  respond(false)
  assert.equal(screen().card[0],first)
  hear('bus-yes')
  respond(true)
  const [second] = screen().card
  assert.notEqual(first,second)
  assert.equal(sign(),1)
  hear('bus-yes')
  respond(true)
  for (const name of [first,second]) {
    assert.equal(screen().card[0],name)
    assert.ok(screen().prompt.includes(name+'行きですか。'))
    press('Yes, on my own')
  }
  const success = {Display:'First try',Question:'On my own',Reply:'First try',Action:'First try'}
  assert.deepEqual(scores(),[{...success,Reply:'With repeat'},success])
  assert.deepEqual(screen().actions.map(a=>a.label),['Try fresh cards','Resume · Whose booking?'])
  press('Resume · Whose booking?')
  assert.deepEqual(links,['B02-E01-S001'])
})

test('reversed outcomes retain separate mistakes, transcript support and targeted practice',()=>{
  const {check,screen,press,sign,hear,respond,scores,links} = setup(.9)
  check.begin()
  assert.equal(sign(false),1)
  press('I asked · Read instead')
  assert.equal(screen().transcript,'bus-yes')
  respond(true)
  assert.equal(sign(),0)
  hear('bus-redirect')
  respond(true,false)
  hear('bus-yes')
  respond(true,false)
  press('With help or still practising')
  press('Yes, on my own')
  assert.deepEqual(scores(),[
    {Display:'Review',Question:'Review',Reply:'Transcript',Action:'First try'},
    {Display:'First try',Question:'On my own',Reply:'Review',Action:'Review'}
  ])
  for (const a of screen().actions.filter(a=>a.style==='link')) a.run()
  assert.deepEqual(links,['B01-E02-S001','B01-E03-S001','B01-E04-S001'])
})

test('boarding after a correction is flagged and fresh draws survive a return from practice',()=>{
  const deck = {}
  const {check,screen,sign,hear,respond,press,scores} = setup(0,deck)
  check.begin()
  sign()
  hear('bus-redirect')
  respond(false,true)
  sign()
  hear('bus-yes')
  respond(true)
  press('Yes, on my own')
  press('Yes, on my own')
  assert.equal(scores()[0].Action,'Review')
  assert.deepEqual(screen().actions.filter(a=>a.style==='link').map(a=>a.label),['Practise a correction · E04'])
  const drawn = screen().results.map(r=>r.name)
  press('Try fresh cards')
  for (let i=0;i<4;i++) {
    const active = i ? setup(0,deck).check : check
    if (i) active.begin()
    const next = active.screen().actions.map(a=>a.label)
    assert.ok(next.every(name=>!drawn.slice(-2).includes(name)))
    drawn.push(active.screen().card[0]+'行き')
    active.close()
  }
  assert.equal(new Set(drawn.slice(0,5)).size,5)
})

test('late audio completion cannot replace the transcript or reopen a closed check',()=>{
  const {check,press,screen,sign,audio} = setup()
  check.begin()
  sign()
  press('I asked · Hear the reply')
  press('I asked · Read instead')
  audio[0].ended()
  assert.equal(screen().transcript,'bus-redirect')
  press('Hear it again')
  check.close()
  audio[1].ended()
  assert.equal(screen(),undefined)
})
