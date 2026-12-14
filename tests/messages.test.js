const test=require('node:test'),assert=require('node:assert/strict')
const {fixture}=require('./helpers.cjs')
const {inbox}=require('../miniprogram/shared/messages')
const {makeService}=require('../uniCloud-alipay/cloudfunctions/youandme/domain')
const commands=require('../uniCloud-alipay/cloudfunctions/youandme/commands')
const {createNotifications}=require('../uniCloud-alipay/cloudfunctions/youandme/notifications')
const {identity}=require('../uniCloud-alipay/cloudfunctions/youandme/identity')
const {memoryStore}=require('../miniprogram/demo/store')

test('only partner events count, seen watermark never hides newer events',async()=>{
  const {call,pair}=fixture();await pair()
  const {id}=await call('a','post',{text:'hi',request:'post'})
  const first=await call('b','session')
  await call('b','reply',{id,text:'hello',request:'answer'})
  await call('a','wishFrom',{id,request:'from'})
  await call('a','wish',{mode:'note',title:'go',request:'note'})
  await call('b','readMessages',{version:first.version})
  await call('b','readMessages',{version:1})
  const rows=(await call('a','list')).rows
  const a=inbox(await call('a','session'),rows),b=inbox(await call('b','session'),rows)
  assert.equal(a.unread,1);assert.equal(a.items[0].target,id)
  assert.equal(b.unread,2);assert.deepEqual(b.items.map(i=>i.kind),['wish','wish','post'])
  await assert.rejects(call('b','readMessages',{version:999}),/版本/)
  await assert.rejects(call('c','readMessages',{version:1}),/配对/)
})

test('subscriptions verify the recipient, omit private content, send once and isolate failures',async()=>{
  let docs={},n=0,fail=false
  const store=memoryStore(()=>docs,d=>{docs=d})
  const key=async()=>Buffer.alloc(32,2)
  const auth=identity(key,async code=>code)
  const receiver=await auth.verify('Bearer '+(await auth.login('bob1')).token)
  const sent=[]
  const http={request:async(url,{data})=>{
    if(url.includes('jscode2session'))return {status:200,data:{openid:data.js_code}}
    if(url.includes('stable_token'))return {status:200,data:{access_token:'fake',expires_in:7200}}
    sent.push(data)
    if(fail)throw Error('timeout')
    return {status:200,data:{errcode:0}}
  }}
  const id='test_template',t={id,field:'thing1',time:'time2'}
  const notices=createNotifications(store,key,http,{WECHAT_APP_SECRET:'test',YAM_SUBSCRIPTIONS:JSON.stringify({post:t,reply:t,wish:t})})
  const call=makeService(store,{id:()=>String(++n),now:Date.now,code:()=>'123456'},commands,notices.send)
  await call('a','invite')
  const {room}=await call(receiver,'join',{code:'123456'})
  const sub=code=>notices.subscribe(receiver,room,{code,accepted:[id]})
  await assert.rejects(sub('eve1'),/身份/)
  await sub('bob1')
  const post=()=>call('a','post',{text:'private message',request:'one'})
  const [p,q]=await Promise.all([post(),post()])
  assert.equal(p.id,q.id)
  await call('a','reply',{id:p.id,text:'reply',request:'two'})
  assert.equal(sent.length,1)
  assert.equal(sent[0].touser,'bob1')
  assert.ok(!JSON.stringify(sent).includes('private message'))
  await sub('bob1');fail=true
  await call('a','wish',{title:'private',mode:'note',request:'three'})
  assert.equal(sent.length,2)
  assert.equal((await call(receiver,'list')).rows.length,3)
  assert.ok(!JSON.stringify(await call('a','session')).includes('bob1'))
})

test('a declined template is never submitted to the server',async()=>{
  let def
  global.Page=p=>{def=p}
  require('../miniprogram/pages/messages/index')
  let logins=0
  global.wx={requestSubscribeMessage:({success})=>success({demo:'reject'}),login:()=>logins++}
  const page={...def,data:{...def.data,ids:['demo']},setData(d){Object.assign(this.data,d)}}
  await page.subscribe()
  assert.match(page.data.error,/未授权/)
  assert.equal(logins,0)
})

test('calendar templates use two approved fields, share daily consent and keep plans independent',async()=>{
  const sent=[]
  const http={request:async(url,{data})=>{
    if(url.includes('stable_token'))return {status:200,data:{access_token:'test',expires_in:7200}}
    sent.push(data)
    return {status:200,data:{errcode:0}}
  }}
  const service=createNotifications(null,null,http,{})
  const {post,reply,wish}=service.ids
  assert.ok(post && wish && post!==wish)
  assert.equal(post,reply)
  for(const kind of ['post','reply','wish']){
    await service.send({kind,template:service.ids[kind],openid:'recipient',now:Date.now()})
  }
  assert.deepEqual(sent.map(s=>Object.keys(s.data)),[['thing2','thing4'],['thing2','thing4'],['thing1','thing5']])
  assert.equal(sent[2].data.thing5.value,'另一半')
  assert.ok(sent.every(s=>s.page==='pages/messages/index' && s.miniprogram_state==='trial'))
  assert.deepEqual(createNotifications(null,null,http,{YAM_SUBSCRIPTIONS:'{}'}).ids,{})
})
