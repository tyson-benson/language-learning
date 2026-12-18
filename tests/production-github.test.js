const test = require('node:test')
const assert = require('node:assert/strict')
const run = require('../production/ja-aobane/github.cjs')
const records = ['B01','B01-E01','B01-E02'].map((key,i)=>({
  key, parent:i?'B01':null, title:'[JA '+key+'] 青羽', body:'<!-- aobane:'+key+' -->\n- [ ] Review'
}))

test('one module previews offline and rejects ambiguous or mixed batches before any API call',()=>{
  const offline = ()=>assert.fail('Unexpected GitHub access')
  assert.equal(run(records,[],offline).length,3)
  assert.throws(()=>run(records,['--project','-1'],offline))
  assert.throws(()=>run([...records,records[1]],['--apply'],offline),/Duplicate/)
  assert.throws(()=>run([records[0],{...records[1],parent:'I01'}],['--apply'],offline),/belong/)
  assert.throws(()=>run([records[0],{...records[1],body:'no id'}],['--apply'],offline),/marker/)
})

test('an interrupted publish resumes with closed issues, edited checklists and existing native links intact',()=>{
  const path = 'repos/tyson-benson/language-learning/issues'
  const original = {number:8,id:108,title:'Renamed',state:'closed',body:records[1].body.replace('[ ]','[x]')}
  const all = [original]
  const links = new Set(), items = new Set()
  let interrupted = false
  function gh(args,payload) {
    const [command,target] = args
    if (command==='project') {
      assert.deepEqual(args.slice(2,5),['12','--owner','tyson-benson'])
      if (target==='item-add') items.add(args.at(-1))
      else assert.equal(target,'view')
      return '{}'
    }
    assert.equal(command,'api')
    if (target===path+'?state=all&per_page=100') {
      assert.ok(args.includes('--paginate'))
      assert.ok(args.at(-1).includes('pull_request'))
      return all.map(i=>JSON.stringify(i)).join('\n')
    }
    if (target.endsWith('/parent')) {
      const child = all.find(i=>target===path+'/'+i.number+'/parent')
      if (links.has(child.id)) return JSON.stringify(all[1])
      throw Object.assign(new Error('No parent'),{status:404})
    }
    assert.deepEqual(args.slice(2),['--method','POST','--input','-'])
    if (target===path) {
      all.push({...payload,number:all.length+8,id:all.length+108})
      return JSON.stringify(all.at(-1))
    }
    assert.equal(target,path+'/9/sub_issues')
    assert.equal(payload.replace_parent,false)
    assert.ok(!links.has(payload.sub_issue_id))
    if (payload.sub_issue_id===110 && !interrupted) {
      interrupted = true
      throw Error('Timeout')
    }
    links.add(payload.sub_issue_id)
    return '{}'
  }
  const apply = ()=>run(records,['--apply','--project','12'],gh)
  assert.throws(apply,/Timeout/)
  assert.ok(apply().every(line=>line.includes('Reused')))
  assert.equal(apply().length,3)
  assert.equal(all.length,3)
  assert.deepEqual([...links],[108,110])
  assert.ok(items.has('https://github.com/tyson-benson/language-learning/issues/8'))
  assert.equal(items.size,3)
  assert.equal(all[0].state,'closed')
  assert.match(all[0].body,/\[x\]/)
})

test('ambiguous markers, another parent and failed reads all stop before creating anything',()=>{
  const existing = {...records[1],id:401,number:20}
  function publish(items,parent) {
    return run(records,['--apply'],args=>{
      assert.equal(args[0],'api')
      assert.ok(!args.includes('POST'))
      if (args[1].endsWith('/parent')) return parent()
      return items.map(i=>JSON.stringify(i)).join('\n')
    })
  }
  assert.throws(()=>publish([existing,{...existing,id:402,number:21}]),/Ambiguous/)
  assert.throws(()=>publish([{...existing,body:'missing'}]),/marker/)
  assert.throws(()=>publish([existing],()=>'{"id":100}'),/another parent/)
  assert.throws(()=>publish([existing],()=>{throw Error('Access denied')}),/Access denied/)
})
