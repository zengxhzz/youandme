const {demand,str} = require('./domain')
function key(value) {demand(typeof value==='string' && /^[A-Za-z0-9_-]{1,80}$/.test(value),'记录编号无效');return value}
async function record(c,id,kinds) {
  const row=await c.tx.get('row_'+key(id))
  demand(row && row.scope===c.room.id && kinds.includes(row.kind),'记录不存在或无权访问')
  return row
}
async function asset(c,id) {
  const row=await c.tx.get('asset_'+key(id))
  demand(row && row.room===c.room.id,'图片不存在或无权访问')
  return row
}
async function pictures(c,ids=[]) {
  demand(Array.isArray(ids) && ids.length<=4,'最多选择四张图片')
  for(const id of ids) await asset(c,id)
  return ids
}
function mutation(action,fn) {
  return async c=>{
    const request=key(c.p.request)
    const receipt='op_'+c.user+'_'+action+'_'+request
    const prior=await c.tx.get(receipt)
    if(prior && prior.room===c.room.id) return prior.result
    const result=await fn(c)
    await c.tx.put(receipt,{room:c.room.id,result})
    await c.tx.put('room_'+c.room.id,{...c.room,version:c.room.version+1})
    return result
  }
}
async function insert(c,kind,fields) {
  const row={id:c.newId,scope:c.room.id,kind,author:c.user,created:c.now,...fields}
  if(['post','reply','wish'].includes(kind)){
    row.noticeVersion=c.room.version+1
    const other=c.room.members.find(m=>m.id!==c.user)
    const key='subscription_'+other.id
    const grant=await c.tx.get(key)
    if(grant && grant.room===c.room.id && grant.templates[kind]){
      const template=grant.templates[kind]
      c.delivery={kind,template,openid:grant.openid,now:c.now}
      const templates=Object.fromEntries(Object.entries(grant.templates).filter(([,id])=>id!==template))
      await c.tx.put(key,Object.keys(templates).length?{...grant,templates}:{})
    }
  }
  await c.tx.put('row_'+row.id,row)
  return {id:row.id}
}
module.exports={record,asset,pictures,mutation,insert,key,str,demand}
