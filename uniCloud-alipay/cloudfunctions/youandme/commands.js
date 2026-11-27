const {record,asset,pictures,mutation,insert,key,str,demand}=require('./records')
const plans=require('./plans')
const memories=require('./memories')
module.exports={
  ...plans,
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
