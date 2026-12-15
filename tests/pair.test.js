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

test('either partner can close a room, old data stays private even after pairing again',async()=>{
  for(const actor of ['a','b']){
    const {call,pair}=fixture()
    const room=await pair()
    await call('a','assetRegister',{id:'photo',file:'private'})
    const post=await call('a','post',{request:'old',photos:['photo']})
    await pair('c','d')
    await assert.rejects(call('c','unpair',{room}),/关系已变化/)
    await assert.rejects(call('a','unpair'),/关系已变化/)
    assert.equal((await call('b','list')).rows.length,1)
    await call(actor,'unpair',{room})
    for(const id of ['a','b']){
      assert.equal((await call(id,'session')).room,'')
      await assert.rejects(call(id,'list'),/配对/)
      await assert.rejects(call(id,'assetInfo',{id:'photo'}),/配对/)
      await assert.rejects(call(id,'post',{request:'next',text:'no'}),/配对/)
    }
    const next=await pair()
    assert.notEqual(next,room)
    await assert.rejects(call(actor,'unpair',{room}),/关系已变化/)
    await assert.rejects(call(actor,'assetRegister',{id:'photo',expectedRoom:room}),/关系已变化/)
    await assert.rejects(call(actor,'assetInfo',{id:'photo'}),/无权/)
    await assert.rejects(call(actor,'reply',{id:post.id,text:'hi',request:'reply'}),/无权/)
    assert.deepEqual((await call(actor,'list')).rows,[])
  }
})

test('simultaneous confirmations close the room only once',async()=>{
  const {call,pair}=fixture()
  const room=await pair()
  const results=await Promise.allSettled(['a','b'].map(id=>call(id,'unpair',{room})))
  assert.equal(results.filter(x=>x.status==='fulfilled').length,1)
  for(const id of ['a','b'])assert.equal((await call(id,'session')).paired,false)
})

test('settings asks before closing, cancel leaves pairing intact, partner refresh returns to welcome',async()=>{
  const {call,pair}=fixture()
  await pair()
  let page,dialog,launches=[]
  global.Page=p=>{page={...p,visible:true,generation:1,setData(v){Object.assign(this.data,v)}}}
  global.wx={showModal:o=>{dialog=o},reLaunch:o=>launches.push(o.url)}
  const api=require('../miniprogram/shared/api')
  api.call=(action,p)=>call('b',action,p)
  require('../miniprogram/pages/settings/index')
  await page.refresh()
  page.unpair()
  assert.equal(dialog.confirmText,'解除关系')
  dialog.success({confirm:false});dialog.complete()
  assert.equal((await call('a','session')).paired,true)
  assert.deepEqual(launches,[])
  page.unpair()
  await dialog.success({confirm:true})
  assert.equal((await call('b','session')).paired,false)
  api.call=(action,p)=>call('a',action,p)
  page.visible=true
  assert.equal(await page.refresh(),'stop')
  assert.deepEqual(launches,['/pages/welcome/index','/pages/welcome/index'])
})
