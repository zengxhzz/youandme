const {record,str,demand,mutation,insert}=require('./records')
const {date,place}=require('./locations')
async function write(c,wish,change) {
  await c.tx.put('row_'+wish.id,{...wish,...change,revision:wish.revision+1})
  return {id:wish.id}
}
module.exports={
  wish:mutation('wish',async c=>{
    const {mode}=c.p
    demand(mode==='choice' || mode==='note','心愿类型无效')
    let options=[]
    if(mode==='choice'){
      demand(Array.isArray(c.p.options) && c.p.options.length===2,'请填写两个选项')
      options=c.p.options.map(v=>str(v,40,true))
      demand(options[0]!==options[1],'请填写不同选项')
    }
    return insert(c,'wish',{title:str(c.p.title,80,true),mode,options,votes:{},date:date(c.p.date),
      place:await place(c,c.p.place),status:'want',photos:[],revision:1})
  }),
  vote:mutation('vote',async c=>{
    const w=await record(c,c.p.id,['wish'])
    demand(w.status==='want' && w.mode==='choice','只有想做的选择题可以投票')
    demand(c.p.choice===0 || c.p.choice===1,'请选择一项')
    return write(c,w,{votes:{...w.votes,[c.user]:c.p.choice}})
  }),
  plan:mutation('plan',async c=>{
    const w=await record(c,c.p.id,['wish'])
    demand(w.status!=='done','这件事已做过')
    demand(c.p.revision===w.revision,'计划已更新，请刷新重试')
    let selected=''
    if(w.mode==='choice'){
      const votes=c.room.members.map(m=>w.votes[m.id])
      demand(votes[0]!=null && votes[0]===votes[1],'双方选择一致后可以约定')
      selected=w.options[votes[0]]
    }
    return write(c,w,{status:'planned',selected,date:date(c.p.date),place:await place(c,c.p.place)})
  })
}
