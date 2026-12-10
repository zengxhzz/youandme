const {record,str,demand,pictures,mutation,insert}=require('./records')
const {date,place}=require('./locations')
async function memory(c,placeId,title,wish) {
  const text=str(c.p.text,1000)
  return insert(c,'memory',{title,place:placeId,wish,date:date(c.p.date,true),
    photos:await pictures(c,c.p.photos),notes:text?{[c.user]:text}:{}})
}
module.exports={
  savePlace:mutation('savePlace',async c=>{
    const id=await place(c,c.p.place,{showOnMap:true})
    demand(id,'请选择地点')
    return {id}
  }),
  hidePlace:mutation('hidePlace',async c=>{
    const location=await record(c,c.p.id,['place'])
    if(!location.hiddenFromMap)await c.tx.put('row_'+location.id,{...location,hiddenFromMap:true})
    return {id:location.id}
  }),
  visit:mutation('visit',async c=>{
    const id=await place(c,c.p.place,{showOnMap:true});demand(id,'请选择地点')
    const location=await record(c,id,['place'])
    return memory(c,id,location.name,'')
  }),
  complete:mutation('complete',async c=>{
    const wish=await record(c,c.p.id,['wish'])
    if(wish.status==='done')return {id:wish.memory}
    demand(wish.revision===c.p.revision,'计划已更新，请刷新重试')
    demand(wish.mode==='note' || wish.status==='planned','请先约好双方一致的选项')
    const visit=await memory(c,wish.place,wish.selected || wish.title,wish.id)
    await c.tx.put('row_'+wish.id,{...wish,status:'done',revision:wish.revision+1,memory:visit.id})
    return visit
  }),
  memoryNote:mutation('memoryNote',async c=>{
    const m=await record(c,c.p.id,['memory'])
    const photos=Array.from(new Set(m.photos.concat(await pictures(c,c.p.photos))))
    demand(photos.length<=12,'每次来访最多保存十二张照片')
    const notes={...m.notes,[c.user]:str(c.p.text,1000)}
    await c.tx.put('row_'+m.id,{...m,photos,notes})
    return {id:m.id}
  })
}
