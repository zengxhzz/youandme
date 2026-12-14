const {record,asset,pictures,mutation,insert,key,str,demand}=require('./records')
const plans=require('./plans')
const memories=require('./memories')
module.exports={
  ...plans,
  profile:mutation('profile',async c=>{
    const self=c.room.members.find(m=>m.id===c.user)
    const name=str(c.p.name,16,true)
    demand(!['我','另一半'].includes(name),'请选择其他昵称')
    if(c.p.photo){await asset(c,c.p.photo);self.avatar=c.p.photo}
    self.name=name
    return {id:c.user}
  }),
  anniversary:mutation('anniversary',async c=>{
    const day=require('./locations').date(c.p.date,true)
    const today=new Date(c.now+8*3600000).toISOString().slice(0,10)
    demand(day>='1900-01-01' && day<=today,'请选择今天或更早的日期')
    demand(c.p.previous===(c.room.anniversary || ''),'对方已更新纪念日，请重新选择')
    c.room.anniversary=day
    return {date:day}
  }),
  ...memories,
  like:mutation('like',async c=>{
    demand(c.room.members.some(m=>m.id===c.p.subject),'请选择空间成员')
    return insert(c,'like',{subject:c.p.subject,title:str(c.p.title,24,true),note:str(c.p.note,500)})
  }),
  avatar:mutation('avatar',async c=>{
    await asset(c,c.p.photo)
    c.room.members=c.room.members.map(m=>m.id===c.user?{...m,avatar:c.p.photo}:m)
    return {id:c.p.photo}
  }),
  assetInfo: c=>asset(c,c.p.id),
  async assetRegister(c) {
    const id=key(c.p.id)
    await c.tx.put('asset_'+id,{room:c.room.id,file:c.p.file,ext:c.p.ext})
    return {id}
  },
  post:mutation('post',async c=>{
    const photos=await pictures(c,c.p.photos)
    const text=str(c.p.text,2000)
    demand(photos.length || text,'请写文字或选择照片')
    return insert(c,'post',{text,photos})
  }),
  reply:mutation('reply',async c=>{
    const post=await record(c,c.p.id,['post'])
    return insert(c,'reply',{parent:post.id,text:str(c.p.text,500,true)})
  }),
  wishFrom:mutation('wishFrom',async c=>{
    const row=await record(c,c.p.id,['post','like'])
    return insert(c,'wish',{title:(row.title || row.text || '一起去看看').slice(0,80),source:row.id,
      photos:row.photos || [],mode:'note',status:'want',options:[],votes:{},date:'',place:null,revision:1})
  })
}
