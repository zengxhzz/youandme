const {localDay}=require('../shared/history')
async function samples(call) {
  const a='demo_a', b='demo_b'
  const day=localDay(), prior=new Date()
  prior.setDate(prior.getDate()-40)
  for(const [id,file] of [['latte','latte'],['flowers','flowers'],['walk','walk'],['sunset','sunset']]){
    await call(a,'assetRegister',{id,file:'/assets/'+file+'.jpg',ext:'jpg'})
  }
  const river={name:'江边步道',latitude:30.5808,longitude:114.3015}
  const first=await call(a,'visit',{place:river,date:localDay(prior),photos:['walk'],text:'沿着江边慢慢走。',request:'river-earlier'})
  const last=await call(b,'visit',{place:river,date:day,photos:['sunset'],text:'回去的那碗面也好吃。',request:'river-latest'})
  await call(a,'memoryNote',{id:last.id,text:'还好赶上了晚霞。',request:'river-note'})
  await call(b,'memoryNote',{id:first.id,text:'下回还来。',request:'early-note'})
  await call(b,'savePlace',{place:{name:'花市',latitude:30.567,longitude:114.283},request:'flower-market'})
  for(const [i,title] of ['去江边看日落','一起逛花市'].entries()){
    await call(a,'wish',{title,mode:'note',request:'sample-wish'+i})
  }
}
module.exports={samples}
