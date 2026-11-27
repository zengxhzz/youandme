const test=require('node:test'),assert=require('node:assert/strict')
const {fixture}=require('./helpers.cjs')
test('an expired invitation can be renewed and a throttled account can recover',async()=>{
  const {call,advance}=fixture()
  const old=await call('a','invite')
  advance(86400001)
  await assert.rejects(call('b','join',{code:old.code}),/邀请码/)
  const fresh=await call('a','invite')
  assert.notEqual(old.code,fresh.code)
  for(let i=0;i<7;i++) await assert.rejects(call('b','join',{code:'000000'}),/邀请码/)
  await assert.rejects(call('b','join',{code:fresh.code}),/频繁/)
  advance(600001);await call('b','join',{code:fresh.code})
  assert.equal((await call('b','session')).paired,true)
})
test('member listings page through more than forty records without disclosing another pair',async()=>{
  const {call,pair}=fixture();await pair();await pair('c','d')
  await call('c','post',{text:'private',request:'mine'})
  for(let i=0;i<41;i++)await call('a','post',{text:'ours',request:'request'+i})
  const first=await call('b','list'), second=await call('b','list',{cursor:first.cursor})
  const rows=first.rows.concat(second.rows)
  assert.equal(first.rows.length,40);assert.equal(second.cursor,'')
  assert.equal(new Set(rows.map(r=>r.id)).size,41)
  assert.ok(rows.every(r=>r.text==='ours'))
})
test('leaving the actual planet page cancels animation and clears the active touch',()=>{
  let def,cancelled=0
  global.Page=v=>{def=v}
  require('../miniprogram/pages/planet/index')
  const p={...def,cancel:()=>cancelled++,touch:{},visible:true}
  p.onHide();assert.equal(cancelled,1);assert.equal(p.touch,null);assert.equal(p.visible,false)
  p.onUnload();assert.equal(cancelled,1)
})
