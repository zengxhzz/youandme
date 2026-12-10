const {record,str,demand}=require('./records')
function date(value,required=false){
  const day=str(value,10,required)
  if(!day)return ''
  const parsed=new Date(day+'T12:00:00Z')
  demand(/^\d{4}-\d{2}-\d{2}$/.test(day) && Number.isFinite(parsed.valueOf()) && parsed.toISOString().slice(0,10)===day,'日期无效')
  return day
}
async function place(c,input,{showOnMap=false}={}) {
  if(input==null)return null
  let location
  if(input.id)location=await record(c,input.id,['place'])
  else {
    const {latitude,longitude}=input
    demand(Number.isFinite(latitude) && Math.abs(latitude)<=90 && Number.isFinite(longitude) && Math.abs(longitude)<=180,'地点坐标无效')
    const name=str(input.name,80,true)
    const id='p_'+c.room.id+'_'+Math.round(latitude*1e5)+'_'+Math.round(longitude*1e5)
    location=await c.tx.get('row_'+id)
    if(!location){
      await c.tx.put('row_'+id,{id,scope:c.room.id,author:c.user,created:c.now,kind:'place',name,latitude,longitude})
      return id
    }
  }
  if(showOnMap && location.hiddenFromMap){
    await c.tx.put('row_'+location.id,{...location,hiddenFromMap:false})
  }
  return location.id
}
module.exports={date,place}
