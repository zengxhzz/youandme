const DAY = 86400000
class InputError extends Error {}
function demand(value, message) { if (!value) throw new InputError(message) }
function str(value, max, required = false) {
  demand(value == null || typeof value === 'string', '文本格式错误')
  const result = (value || '').trim()
  demand(result.length <= max && (!required || result.length), '请检查文本长度')
  return result
}
function makeService(store, ids, extra = {}, deliver) {
  async function execute(user, action, p = {}) {
    demand(typeof user === 'string' && /^[\w-]{1,80}$/.test(user), '请先微信登录')
    const now = ids.now()
    const candidate = action === 'invite' ? ids.code() : ''
    const newId = ids.id()
    // All membership checks use server identity. Client room and author fields are ignored.
    const result = await store.transaction(async tx => {
      const userKey = 'user_' + user
      const profile = await tx.get(userKey) || {}
      const room = profile.room ? await tx.get('room_' + profile.room) : null
      const member = room && room.members.find(m => m.id === user)
      const paired = !!member && room.members.length === 2
      if (action === 'session') return {
        me:user, room:member ? room.id : '', members:member ? room.members : [],
        paired, seen:profile.seen || 0, anniversary:paired ? room.anniversary || '' : '', version:member ? room.version : 0, since:member ? room.since : 0,
        code:member && !paired && room.expires > now ? room.code : ''
      }
      if (action === 'invite') {
        demand(!paired, '已经配对')
        if (member && room.expires > now) return {code:room.code}
        const collision = await tx.get('invite_' + candidate)
        demand(!collision || collision.expires <= now, '生成邀请码遇到冲突，请重试')
        const id = member ? room.id : newId
        const expires = now + DAY
        const members = [{id:user,name:str(p.name,16) || (member && member.name) || '我'}]
        await tx.put('room_' + id, {id,members,expires,code:candidate,version:1,since:now})
        await tx.put(userKey, {...profile,room:id})
        await tx.put('invite_' + candidate,{room:id,expires})
        return {code:candidate}
      }
      if (action === 'join') {
        demand(!paired, '已经配对')
        const code = str(p.code,6,true)
        demand(/^\d{6}$/.test(code), '请输入六位邀请码')
        const recent = (profile.attempts || []).filter(time => time > now - 600000)
        demand(recent.length < 8, '尝试过于频繁，请稍后再试')
        const invite = await tx.get('invite_' + code)
        const target = invite && invite.expires > now && await tx.get('room_' + invite.room)
        if (!target || target.code !== code || target.members.length !== 1 || target.members[0].id === user) {
          await tx.put(userKey,{...profile,attempts:[...recent,now]})
          return {failure:'邀请码无效或已使用'}
        }
        if (member) await tx.put('room_' + room.id,{...room,code:'',members:[]})
        target.members.push({id:user,name:str(p.name,16) || '另一半'})
        await tx.put('room_' + target.id,{...target,code:'',since:now,version:target.version+1})
        await tx.put(userKey,{room:target.id,attempts:[]})
        return {room:target.id}
      }
      demand(paired,'请先完成双人配对')
      // A confirmation opened before re-pairing must never close the new room.
      if(action==='unpair'){
        demand(p.room===room.id,'关系已变化，请重新打开设置')
        for(const person of room.members){
          const key='user_'+person.id
          const current=person.id===user ? profile : await tx.get(key)
          demand(current && current.room===room.id,'关系已变化，请刷新')
          await tx.put(key,{...current,room:'',seen:0})
          await tx.put('subscription_'+person.id,{room:'',templates:{}})
        }
        await tx.put('room_'+room.id,{...room,members:[],code:'',expires:0,closedAt:now,version:room.version+1})
        return {unpaired:true}
      }
      if(p.expectedRoom!==undefined)demand(p.expectedRoom===room.id,'关系已变化，请刷新')
      if(action==='readMessages'){
        demand(Number.isInteger(p.version) && p.version>=0 && p.version<=room.version,'消息版本无效')
        await tx.put(userKey,{...profile,seen:Math.max(profile.seen || 0,p.version)})
        return {}
      }
      if (action === 'list') return {listRoom:room.id}
      demand(Object.prototype.hasOwnProperty.call(extra,action), '操作不存在')
      const context={tx,room,user,p,now,newId}
      const value=await extra[action](context)
      return context.delivery ? {delivery:context.delivery,value} : value
    })
    if(result && result.delivery){
      // External calls run only after a successful commit, never on transaction retries.
      try{if(deliver)await deliver(result.delivery)}catch{ /* The inbox remains available. */ }
      return result.value
    }
    if (result && result.failure) throw new InputError(result.failure)
    if (result && result.listRoom) return store.list(result.listRoom,str(p.cursor,128))
    return result
  }
  return execute
}
module.exports = {makeService,demand,str,InputError}
