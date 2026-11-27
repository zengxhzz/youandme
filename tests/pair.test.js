const test = require('node:test')
const assert = require('node:assert/strict')
const { fixture } = require('./helpers.cjs')

test('only one contender joins and pairing survives reopening', async () => {
  const {call} = fixture()
  const {code} = await call('a','invite',{name:'小满'})
  const results = await Promise.allSettled(['b','c'].map(id => call(id,'join',{code,name:id})))
  assert.equal(results.filter(x => x.status === 'fulfilled').length,1)
  const session = await call('a','session')
  assert.equal(session.members.length,2)
  assert.equal((await call(session.members[1].id,'session')).room,session.room)
  await assert.rejects(call('d','join',{code}),/邀请码/)
  await assert.rejects(call('d','list',{room:session.room}),/配对/)
})

test('unpaired creator can join a different invitation without leaving a reusable code', async () => {
  const {call} = fixture()
  const first = await call('a','invite')
  const second = await call('b','invite')
  await call('a','join',{code:second.code})
  await assert.rejects(call('c','join',{code:first.code}),/邀请码/)
  await assert.rejects(call('','session',{user:'a'}),/登录/)
})
