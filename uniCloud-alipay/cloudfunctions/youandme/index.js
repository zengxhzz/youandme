const crypto = require('crypto')
const {makeService, InputError} = require('./domain')
const commands = require('./commands')
const {makeStore} = require('./store')
const {SPACE_ID, identity, serverKey, wechatExchange, SessionError} = require('./identity')
const {privateStorage} = require('./storage')
const {makePhotos} = require('./photos')
const {makeMapLookup} = require('./map-lookup')

function reply(statusCode, body) {
  return {mpserverlessComposedResponse:true, isBase64Encoded:false, statusCode,
    headers:{'content-type':'application/json; charset=utf-8','cache-control':'no-store'}, body:JSON.stringify(body)}
}
function makeEndpoint(auth, execute, photos, mapLookup, notifications) {
  return async (event, context) => {
    try {
      const space = context && context.SPACEINFO
      if (!space || space.spaceId !== SPACE_ID || space.provider !== 'alipay' || context.SOURCE !== 'http') return reply(403, {ok:false,message:'服务空间或调用来源无效'})
      if (event.httpMethod !== 'POST') return reply(405, {ok:false,message:'请使用 POST'})
      if (typeof event.body !== 'string' || event.body.length > 1200000) return reply(400, {ok:false,message:'请求体无效'})
      let input
      try { input = JSON.parse(event.isBase64Encoded ? Buffer.from(event.body,'base64').toString('utf8') : event.body) }
      catch { throw new InputError('请求体无效') }
      if (!input || typeof input.action !== 'string' || !input.data || typeof input.data !== 'object' || Array.isArray(input.data)) throw new InputError('操作参数无效')
      const {action, data} = input
      if (action === 'login') return reply(200, {ok:true,data:await auth.login(data.code)})
      const headers = event.headers || {}
      const user = await auth.verify(headers.authorization || headers.Authorization)
      if(notifications && (action==='session' || action==='subscribe')){
        const session=await execute(user,'session')
        if(action==='session')return reply(200,{ok:true,data:{...session,templates:notifications.ids}})
        if(!session.paired)throw new InputError('请先完成双人配对')
        await notifications.subscribe(user,session.room,data)
        return reply(200,{ok:true,data:{}})
      }
      if (action.startsWith('asset')) throw new InputError('操作不存在')
      if (action==='mapSearch' || action==='mapResolve') {
        const session=await execute(user,'session')
        if(!session.paired)throw new InputError('请先完成双人配对')
        return reply(200,{ok:true,data:await mapLookup(action,data)})
      }
      const handler = action === 'upload' || action === 'photo' ? photos : execute
      return reply(200, {ok:true,data:await handler(user, action, data)})
    } catch (e) {
      const status = e instanceof SessionError ? 401 : e instanceof InputError ? 400 : 503
      return reply(status, {ok:false,message:status === 503 ? '云端暂时不可用，请重试' : e.message})
    }
  }
}
let endpoint
exports.main = async (event, context) => {
  if (!endpoint) {
    const store = makeStore(uniCloud.database())
    const key = serverKey(store)
    const auth = identity(key, wechatExchange(uniCloud.httpclient, process.env.WECHAT_APP_SECRET))
    const notifications=require('./notifications').createNotifications(store,key,uniCloud.httpclient,process.env)
    const execute = makeService(store, {now:Date.now,id:()=>crypto.randomBytes(12).toString('hex'),
      code:()=>crypto.randomInt(1000000).toString().padStart(6,'0')}, commands,notifications.send)
    const lookup=makeMapLookup(uniCloud.httpclient,{
      key:process.env.TENCENT_MAP_KEY?.trim(),sk:process.env.TENCENT_MAP_SK?.trim()
    })
    endpoint = makeEndpoint(auth, execute, makePhotos(execute, privateStorage(uniCloud, key)),lookup,notifications)
  }
  return endpoint(event, context)
}
exports.makeEndpoint = makeEndpoint
