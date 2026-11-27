const test = require('node:test')
const assert = require('node:assert/strict')
const root = '../uniCloud-alipay/cloudfunctions/youandme/'
const {main} = require(root + 'index')
const {SPACE_ID} = require(root + 'identity')

// Snapshot transactions retry when another request commits a document they read.
function provider() {
  const records = new Map(), versions = new Map(), files = new Map()
  let conflicts = 0
  const db = {
    command:{gt:cursor=>({gt:cursor})},
    collection(name) {
      assert.equal(name,'youandme')
      return {where({scope,_id}) {return {orderBy:()=>({limit:n=>({get:async()=>({data:Array.from(records)
        .filter(([id,v])=>v.scope===scope && (!_id || id>_id.gt)).sort(([a],[b])=>a.localeCompare(b))
        .slice(0,n).map(([id,v])=>({...v,_id:id}))})})})}}}
    },
    async startTransaction() {
      const snapshot=structuredClone(records), before=new Map(versions), reads=new Set(), writes=new Map()
      return {
        collection:()=>({doc:id=>({
          async get(){reads.add(id);return {data:structuredClone(writes.get(id) || snapshot.get(id) || null)}},
          async set(value){reads.add(id);writes.set(id,structuredClone(value))}
        })}),
        async commit() {
          if(Array.from(reads).some(id=>before.get(id)!==versions.get(id))){
            conflicts++
            throw Error('code: 100104, error: (WriteConflict) WriteConflict')
          }
          for(const [id,value] of writes){records.set(id,value);versions.set(id,(versions.get(id)||0)+1)}
        },
        async rollback(){writes.clear()}
      }
    }
  }
  return {database:()=>db,conflicts:()=>conflicts,
    httpclient:{request:async(_,opts)=>({status:200,data:{openid:'wx_'+opts.data.js_code}})},
    async uploadFile({cloudPath,fileContent}){files.set(cloudPath,fileContent);return {fileID:cloudPath}},
    async downloadFile({fileID}){return {fileContent:files.get(fileID)}}}
}
test('separate signed clients race for one seat, synchronize one post and one wish, and isolate photos',async()=>{
  global.uniCloud=provider()
  process.env.WECHAT_APP_SECRET='unit-test-placeholder'
  async function http(action,data,token){
    const response=await main({httpMethod:'POST',headers:token?{Authorization:'Bearer '+token}:{},
      body:JSON.stringify({action,data})},{SOURCE:'http',SPACEINFO:{spaceId:SPACE_ID,provider:'alipay'}})
    const result=JSON.parse(response.body)
    if(!result.ok)throw Error(result.message)
    return result.data
  }
  async function phone(code){
    const {token}=await http('login',{code})
    return (action,data={})=>http(action,data,token)
  }
  const [a,b,c,d]=await Promise.all(['codeA','codeB','codeC','codeD'].map(phone))
  const invite=await a('invite')
  const join=await Promise.allSettled([b('join',invite),c('join',invite)])
  assert.equal(join.filter(v=>v.status==='fulfilled').length,1)
  assert.ok(uniCloud.conflicts()>0)
  const [partner, outsider]=join[0].status==='fulfilled'?[b,c]:[c,b]
  await assert.rejects(d('join',invite),/已使用/)
  await d('join',await outsider('invite'))
  const photo=await a('upload',{base64:Buffer.from([255,216,255,0]).toString('base64')})
  const post={request:'first',text:'等你回家',photos:[photo.id]}
  const posted=await Promise.all([a('post',post),a('post',post)])
  assert.equal(posted[0].id,posted[1].id)
  const wish=await partner('wishFrom',{id:posted[0].id,request:'wish-once'})
  const rows=(await a('list')).rows
  assert.deepEqual(rows,(await partner('list')).rows)
  assert.equal(rows.length,2)
  assert.equal(rows.find(v=>v.id===wish.id).source,posted[0].id)
  assert.equal((await partner('photo',{id:photo.id})).ext,'jpg')
  assert.deepEqual((await outsider('list',{room:(await a('session')).room})).rows,[])
  await assert.rejects(outsider('photo',{id:photo.id}),/无权/)
  await assert.rejects(outsider('reply',{id:posted[0].id,text:'foreign',request:'no'}),/无权/)
  await assert.rejects(outsider('post',{photos:[photo.id],request:'no'}),/无权/)
  assert.equal((await (await phone('codeA'))('session')).paired,true)
})
