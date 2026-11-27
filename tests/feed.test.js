const test = require('node:test')
const assert = require('node:assert/strict')
const {fixture} = require('./helpers.cjs')
const {makePhotos} = require('../uniCloud-alipay/cloudfunctions/youandme/photos')
test('retrying a publication creates one post, partner replies and links a wish',async()=>{
  const {call,pair}=fixture();await pair()
  const data={text:'今天的晚霞',request:'sameclick'}
  const [first,second]=await Promise.all([call('a','post',data),call('a','post',data)])
  assert.equal(first.id,second.id)
  await call('b','reply',{id:first.id,text:'我也看见了',request:'reply001'})
  await call('b','wishFrom',{id:first.id,request:'wish0001'})
  const rows=(await call('a','list')).rows
  assert.equal(rows.length,3)
  assert.equal(rows.find(r=>r.kind==='reply').parent,first.id)
  assert.equal(rows.find(r=>r.kind==='wish').source,first.id)
  await pair('c','d')
  assert.deepEqual((await call('c','list',{room:rows[0].scope})).rows,[])
  await assert.rejects(call('c','reply',{id:first.id,text:'hi',request:'foreign1'}),/无权/)
})
test('only room members can read or attach uploaded photos, failed upload can retry',async()=>{
  const {call,pair}=fixture();await pair();await pair('c','d')
  const bytes=Buffer.from([255,216,255,225,1,2,255,217])
  const files=new Map()
  let fail=true
  const photos=makePhotos(call,{
    async put(path,buf){if(fail)throw Error('upload failed');files.set(path,buf);return path},
    async get(path){if(!files.has(path))throw Error('read failed');return files.get(path)}
  })
  const payload={base64:bytes.toString('base64')}
  await assert.rejects(photos('a','upload',payload),/upload failed/)
  fail=false
  const {id}=await photos('a','upload',payload)
  assert.equal((await photos('b','photo',{id})).base64,payload.base64)
  await assert.rejects(photos('c','photo',{id}),/无权/)
  await assert.rejects(call('c','post',{photos:[id],request:'foreign2'}),/无权/)
  await call('a','post',{photos:[id],request:'image001'})
  files.clear();await assert.rejects(photos('a','photo',{id}),/read failed/)
  await assert.rejects(photos('a','upload',{base64:'aGVsbG8='}),/图片/)
})
