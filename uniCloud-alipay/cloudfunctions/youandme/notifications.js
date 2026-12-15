const {APP_ID,digest,wechatExchange}=require('./identity')
const {demand}=require('./domain')
const labels={post:'对方发布了新动态',reply:'对方回复了动态',wish:'对方新增了心愿'}
// Public template identifiers are also returned to wx.requestSubscribeMessage.
const {daily,plan}=require('./template-ids.json')
const journal={id:daily,field:'thing2',extra:'thing4',note:'双人日常有更新'}
const defaults={
  post:journal,
  reply:journal,
  wish:{id:plan,field:'thing1',extra:'thing5',note:'另一半'}
}
function createNotifications(store,key,http,env){
  let config={}
  try{config=env.YAM_SUBSCRIPTIONS ? JSON.parse(env.YAM_SUBSCRIPTIONS) : defaults}catch{}
  const ids={}
  for(const kind of Object.keys(labels)){
    const t=config?.[kind]
    if(/^[\w-]{10,128}$/.test(t?.id || '') && /^thing\d+$/.test(t.field) &&
       (!t.extra || (/^thing\d+$/.test(t.extra) && t.extra!==t.field && typeof t.note==='string' && t.note.length>0 && t.note.length<=20)) &&
       (!t.time || /^time\d+$/.test(t.time)))ids[kind]=t.id
  }
  const exchange=wechatExchange(http,env.WECHAT_APP_SECRET)
  async function subscribe(user,room,{code,accepted}){
    demand(Array.isArray(accepted) && accepted.length<=3 && accepted.length>0 &&
      accepted.every(id=>Object.values(ids).includes(id)),'请选择有效的订阅模板')
    demand(typeof code==='string' && /^[\w-]{4,128}$/.test(code),'请重新授权')
    const openid=await exchange(code)
    demand(typeof openid==='string' && digest(await key(),'wechat:'+APP_ID+':'+openid).toString('hex').slice(0,32)===user,'微信身份不匹配')
    await store.transaction(async tx=>{
      const profile=await tx.get('user_'+user)
      demand(profile && profile.room===room,'关系已变化，请刷新')
      const id='subscription_'+user
      const old=await tx.get(id)
      const templates=old?.room===room ? {...old.templates} : {}
      for(const [kind,template] of Object.entries(ids))if(accepted.includes(template))templates[kind]=template
      await tx.put(id,{room,openid,templates})
    })
  }
  let token,expires=0
  async function request(path,data){
    const r=await http.request('https://api.weixin.qq.com/cgi-bin/'+path,{
      method:'POST',contentType:'json',dataType:'json',timeout:3000,followRedirect:false,data})
    if(r.status!==200 || !r.data || r.data.errcode)throw Error('微信提醒发送失败')
    return r.data
  }
  async function send({kind,template,openid,now}){
    if(ids[kind]!==template)return
    const t=config[kind]
    if(!token || Date.now()>=expires){
      const auth=await request('stable_token',{appid:APP_ID,secret:env.WECHAT_APP_SECRET,grant_type:'client_credential'})
      token=auth.access_token
      expires=Date.now()+(auth.expires_in-120)*1000
    }
    if(!token)return
    const data={[t.field]:{value:labels[kind]}}
    if(t.extra)data[t.extra]={value:t.note}
    if(t.time)data[t.time]={value:new Date(now+28800000).toISOString().slice(0,16).replace('T',' ')}
    await request('message/subscribe/send?access_token='+encodeURIComponent(token),{
      touser:openid,template_id:template,data,page:'pages/messages/index',
      miniprogram_state:env.YAM_WECHAT_STAGE==='formal'?'formal':'trial'})
  }
  return {ids,subscribe,send}
}
module.exports={createNotifications}
