const test = require('node:test')
const assert = require('node:assert/strict')
const crypto = require('node:crypto')
const {makeMapLookup} = require('../uniCloud-alipay/cloudfunctions/youandme/map-lookup')
const {makeEndpoint} = require('../uniCloud-alipay/cloudfunctions/youandme/index')
const {SPACE_ID,SessionError} = require('../uniCloud-alipay/cloudfunctions/youandme/identity')
const {fixture} = require('./helpers.cjs')

test('Tencent lookup signs original parameters and only returns valid place names and coordinates',async()=>{
  let lastUrl
  const lookup = makeMapLookup({async request(url,options) {
    lastUrl = new URL(url)
    assert.equal(lastUrl.origin,'https://apis.map.qq.com')
    assert.equal(options.followRedirect,false)
    const data = lastUrl.pathname.includes('suggestion')?{data:[
      {id:'scenic',title:'乐山大佛',address:'四川省乐山市',location:{lat:29.55,lng:103.77}},
      {title:'无效坐标',location:{lat:999,lng:88}}
    ]}:{result:{address:'测试路 1 号',pois:[{title:'旧书店',_distance:12},{title:'其他地点',_distance:65}]}}
    return {status:200,data:{status:0,...data}}
  }},{key:'fixture-map-key',sk:'fixture-signing-key'})
  const keyword='乐山&附近'
  const result=await lookup('mapSearch',{keyword})
  assert.equal(lastUrl.searchParams.get('keyword'),keyword)
  const expected=crypto.createHash('md5')
    .update('/ws/place/v1/suggestion/?key=fixture-map-key&keyword=乐山&附近&page_index=1&page_size=6fixture-signing-key')
    .digest('hex')
  assert.equal(lastUrl.searchParams.get('sig'),expected)
  assert.deepEqual(result,{available:true,results:[{id:'scenic',name:'乐山大佛',address:'四川省乐山市',latitude:29.55,longitude:103.77}]})
  assert.deepEqual(await lookup('mapResolve',{latitude:0,longitude:0}),{available:true,name:'旧书店'})
  await assert.rejects(lookup('mapResolve',{latitude:91,longitude:0}),/坐标/)
})

test('the Tencent daily limit returns a fallback for each map operation without retrying',async()=>{
  let requests=0
  const lookup=makeMapLookup({async request(){
    requests++
    return {status:200,data:{status:121}}
  }},{key:'fixture-map-key'})
  assert.deepEqual(await lookup('mapSearch',{keyword:'乐山'}),{available:false,reason:'quota'})
  assert.deepEqual(await lookup('mapResolve',{latitude:0,longitude:0}),{available:false,reason:'quota'})
  assert.equal(requests,2)
})

test('map calls require a signed member of a paired space and can run with no provider configured',async()=>{
  const {call,pair}=fixture()
  await pair()
  let lookups=0
  const unavailable=makeMapLookup({request(){assert.fail('Missing key must never call the provider')}},{})
  const endpoint=makeEndpoint({async verify(token){
    if(!token)throw new SessionError('请重新微信登录')
    return token
  }},call,null,(...args)=>{lookups++;return unavailable(...args)})
  async function request(authorization){
    const response=await endpoint({httpMethod:'POST',headers:{authorization},
      body:JSON.stringify({action:'mapSearch',data:{keyword:'江边步道'}})},
    {SOURCE:'http',SPACEINFO:{spaceId:SPACE_ID,provider:'alipay'}})
    return [response.statusCode,JSON.parse(response.body)]
  }
  assert.equal((await request())[0],401)
  assert.equal((await request('unpaired'))[0],400)
  assert.equal(lookups,0)
  assert.deepEqual(await request('a'),[200,{ok:true,data:{available:false}}])
  assert.equal(lookups,1)
})
