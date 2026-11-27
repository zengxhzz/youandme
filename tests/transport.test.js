const test = require('node:test')
const assert = require('node:assert/strict')
const {transport} = require('../miniprogram/shared/transport')
test('two outstanding calls share one WeChat login; expired credentials refresh once and preserve request keys',async()=>{
  let saved, logins=0, accepted=1
  const writes=[]
  const platform={
    getStorageSync:()=>saved, setStorageSync:(_,x)=>{saved=x},
    login:({success})=>success({code:String(++logins)}),
    request:({data,header,success})=>{
      let result
      if(data.action==='login') result={token:'s'+data.data.code,expires:Date.now()+86400000}
      else if(header.Authorization!=='Bearer s'+accepted) return success({statusCode:401,data:{ok:false}})
      else {writes.push(data);result=data.data}
      success({statusCode:200,data:{ok:true,data:result}})
    }
  }
  const call=transport(platform,'https://test.invalid/youandme')
  await Promise.all([call('session',{}),call('list',{})])
  assert.equal(logins,1)
  accepted++
  await Promise.all([call('post',{request:'original'}),call('session',{})])
  assert.equal(logins,2);assert.deepEqual(writes.find(r=>r.action==='post').data,{request:'original'})
})
