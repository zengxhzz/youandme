const crypto=require('node:crypto')
const {demand}=require('./domain')
const limit=600*1024
function makePhotos(call,storage) {
  return async (user,action,data)=>{
    if(action==='photo') {
      const ref=await call(user,'assetInfo',{id:data.id})
      return {base64:(await storage.get(ref.file)).toString('base64'),ext:ref.ext}
    }
    const session=await call(user,'session')
    demand(session.paired,'请先完成双人配对')
    demand(typeof data.base64==='string' && data.base64.length<=Math.ceil(limit/3)*4,'图片过大')
    const buf=Buffer.from(data.base64,'base64')
    const jpeg=buf[0]===255 && buf[1]===216 && buf[2]===255
    const png=buf.subarray(0,8).toString('hex')==='89504e470d0a1a0a'
    demand((jpeg || png) && buf.length<=limit,'请选择 JPG 或 PNG 图片')
    const ext=jpeg?'jpg':'png'
    const id=crypto.createHash('sha256').update(session.room).update(':').update(buf).digest('hex').slice(0,40)
    const file=await storage.put('youandme/'+session.room+'/'+id+'.'+ext,buf)
    return call(user,'assetRegister',{id,file,ext,expectedRoom:session.room})
  }
}
module.exports={makePhotos}
