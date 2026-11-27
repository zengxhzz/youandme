const cloud = require('wx-server-sdk')
const crypto = require('node:crypto')
const {makeService,InputError} = require('./domain')
const commands = require('./commands')
cloud.init({env:cloud.DYNAMIC_CURRENT_ENV})
const db = cloud.database()
const collection = 'youandme'
const store = {
  transaction(fn) {
    return db.runTransaction(t => fn({
      async get(key) {
        const ref = t.collection(collection).doc(key)
        try {
          const {data} = await ref.get()
          if (!data) return null
          const {_id, ...value} = data
          return value
        } catch (e) {
          if (/document (does not exist|not exist|not found)/i.test(e.message)) return null
          throw e
        }
      },
      async put(key, data) { await t.collection(collection).doc(key).set({data}) }
    }))
  },
  async list(room,cursor) {
    const where = {scope:room}
    if (cursor) where._id = db.command.gt(cursor)
    const {data} = await db.collection(collection).where(where).orderBy('_id','asc').limit(40).get()
    return {rows:data.map(({_id,scope,...row}) => row), cursor:data.length === 40 ? data[39]._id : ''}
  }
}
const ids = {now:Date.now,id:() => crypto.randomBytes(12).toString('hex'),code:() => crypto.randomInt(1000000).toString().padStart(6,'0')}
const execute = makeService(store,ids,commands)
const photos = require('./photos').makePhotos(execute,{
  async put(cloudPath,fileContent){return (await cloud.uploadFile({cloudPath,fileContent})).fileID},
  async get(fileID){return (await cloud.downloadFile({fileID})).fileContent}
})
exports.main = async event => {
  try {
    const wxContext = cloud.getWXContext()
    if (!process.env.YOUANDME_APPID || wxContext.APPID !== process.env.YOUANDME_APPID) throw new InputError('云函数应用身份配置不匹配')
    if (typeof event.action !== 'string' || event.action.startsWith('asset')) throw new InputError('操作不存在')
    const handler=['upload','photo'].includes(event.action) ? photos : execute
    const data = await handler(wxContext.OPENID,event.action,event.data || {})
    return {ok:true,data}
  } catch (e) {
    return {ok:false,message:e instanceof InputError ? e.message : '云端暂时不可用，请重试'}
  }
}
