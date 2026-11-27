const test = require('node:test')
const assert = require('node:assert/strict')
const crypto = require('node:crypto')
const root = '../uniCloud-alipay/cloudfunctions/youandme/'
const {makeEndpoint} = require(root + 'index')
const {identity, wechatExchange, SPACE_ID} = require(root + 'identity')
const {privateStorage} = require(root + 'storage')
const {makePhotos} = require(root + 'photos')
const {makeStore} = require(root + 'store')
const {fixture} = require('./helpers.cjs')
const target = {SOURCE:'http', SPACEINFO:{spaceId:SPACE_ID, provider:'alipay'}}

test('HTTP sessions pin WeChat app and space, expire, and never accept supplied identities', async () => {
  const secret = crypto.randomBytes(32)
  let now = Date.now()
  const auth = identity(() => secret, async code => code === 'codeA' ? 'openidA' : '', () => now)
  const {call} = fixture()
  const endpoint = makeEndpoint(auth, call, null)
  async function post(action, data, token, context=target) {
    const event = {httpMethod:'POST', headers:{authorization:'Bearer ' + token}, isBase64Encoded:true,
      body:Buffer.from(JSON.stringify({action,data})).toString('base64')}
    const response = await endpoint(event, context)
    return {status:response.statusCode, ...JSON.parse(response.body)}
  }
  const {data:login} = await post('login',{code:'codeA'})
  assert.equal((await post('login',{code:'other'})).status,401)
  const session = await post('session',{user:'b',OPENID:'b'},login.token)
  assert.equal(session.status,200)
  assert.equal(session.data.me,await auth.verify('Bearer '+login.token))
  assert.notEqual(session.data.me,'b')
  assert.equal((await post('assetRegister',{},login.token)).status,400)
  assert.equal((await post('assetInfo',{},login.token)).status,400)
  assert.equal((await post('session',{},'',target)).status,401)
  for (const context of [{...target,SOURCE:'client'}, {...target,SPACEINFO:{...target.SPACEINFO,spaceId:'other'}}]) {
    assert.equal((await post('session',{},login.token,context)).status,403)
  }
  const parts = login.token.split('.')
  parts[0] = '0'.repeat(32)
  assert.equal((await post('session',{},parts.join('.'))).status,401)
  now = login.expires
  assert.equal((await post('session',{},login.token)).status,401)
  let args
  const exchange = wechatExchange({request:async (...a) => {args=a;return {status:200,data:{openid:'verified',session_key:'unused'}}}},'server-only-test')
  assert.equal(await exchange('wx-code'),'verified')
  assert.equal(args[0],'https://api.weixin.qq.com/sns/jscode2session')
  assert.equal(args[1].data.appid,require('../project.config.json').appid)
  assert.equal(args[1].data.js_code,'wx-code')
})
test('private object bytes are encrypted; partner reads are verified, outsiders never download', async () => {
  const {call,pair} = fixture()
  await pair(); await pair('c','d')
  const disk = new Map()
  let downloads = 0
  const storage = privateStorage({
    async uploadFile({cloudPath,fileContent}) {disk.set(cloudPath,fileContent);return {fileID:cloudPath}},
    async downloadFile({fileID}) {downloads++;return {fileContent:disk.get(fileID)}}
  }, () => Buffer.alloc(32,8))
  const photos = makePhotos(call,storage)
  const bytes = Buffer.from([255,216,255,0,1,22,255,217]), base64 = bytes.toString('base64')
  const {id} = await photos('a','upload',{base64})
  assert.equal((await photos('a','upload',{base64})).id,id)
  assert.equal(disk.size,1)
  const [path,object] = Array.from(disk.entries())[0]
  assert.ok(path.startsWith('youandme/')); assert.ok(!object.includes(bytes))
  assert.deepEqual(await photos('b','photo',{id}),{base64,ext:'jpg'})
  await assert.rejects(photos('c','photo',{id,file:path}),/无权/)
  assert.equal(downloads,1)
  object[0] ^= 1
  await assert.rejects(photos('b','photo',{id}))
})
test('uniCloud adapter handles new users, propagates failures, and uses transaction document writes',async()=>{
  const docs = new Map()
  let failure = false
  const collection = {doc:key=>({
    async get(){if(failure) throw Error('offline');return {data:docs.has(key)?{_id:key,...docs.get(key)}:null}},
    async set(value){docs.set(key,value)}
  })}
  let commits = 0, rollbacks = 0
  const store = makeStore({collection:()=>collection,async startTransaction(){
    return {collection:name=>{assert.equal(name,'youandme');return collection},
      async commit(){commits++},async rollback(){rollbacks++}}
  }})
  await store.transaction(async tx=>{
    assert.equal(await tx.get('new'),null)
    await tx.put('new',{a:1})
    assert.deepEqual(await tx.get('new'),{a:1})
  })
  failure=true
  await assert.rejects(store.transaction(tx=>tx.get('new')),/offline/)
  assert.equal(commits,1)
  assert.equal(rollbacks,1)
  assert.deepEqual(require('../uniCloud-alipay/database/youandme.schema.json').permission,
    {read:false,create:false,update:false,delete:false})
})

test('explicit transactions retry provider write conflicts only and stop after five attempts',async()=>{
  let starts=0, rollbacks=0
  const store=makeStore({collection:()=>({}),async startTransaction(){
    starts++
    return {collection:()=>({}),async rollback(){rollbacks++},async commit(){}}
  }})
  const conflict = Error('code: 100104, error: (WriteConflict) WriteConflict')
  await assert.rejects(store.transaction(async()=>{throw conflict}),e=>e===conflict)
  assert.equal(starts,5)
  assert.equal(rollbacks,5)
  const offline=Error('network offline')
  await assert.rejects(store.transaction(async()=>{throw offline}),e=>e===offline)
  assert.equal(starts,6)
  assert.equal(rollbacks,6)
})
