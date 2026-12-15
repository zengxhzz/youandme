const api=require('../../shared/api')
const {screen}=require('../../shared/screen')

const TABS=[
  {id:'want',label:'想做',empty:'还没有想做的事',hint:'想到什么想一起做，就先记下来。'},
  {id:'planned',label:'已约好',empty:'还没有约好的计划',hint:'在心愿里约好计划，就能在这里看到。'},
  {id:'done',label:'做过',empty:'还没有做过的事',hint:'标记做过后，可以在这里回看。'}
]
const DEMO_COVERS={'桂花拿铁':'/assets/latte.jpg','去江边看日落':'/assets/walk.jpg','一起逛花市':'/assets/flowers.jpg'}

function dateLabel(date){
  if(!date)return ''
  const [year,month,day]=date.split('-').map(Number)
  const yearLabel=year===new Date().getFullYear()?'':year+'年'
  return yearLabel+month+'月'+day+'日'
}

function wishList(rows,filter){
  const places=new Map(),memories=new Map(),wishes=[]
  for(const row of rows){
    if(row.kind==='place')places.set(row.id,row.name)
    else if(row.kind==='memory')memories.set(row.id,row)
    else if(row.kind==='wish' && row.status===filter)wishes.push(row)
  }
  const demo=api.isDemo()
  return wishes.sort((a,b)=>b.created-a.created).map(wish=>{
    const memory=filter==='done'?memories.get(wish.memory):undefined
    const photoId=memory?.photos?.[0] || wish.photos?.[0] || ''
    const cover=demo && Object.prototype.hasOwnProperty.call(DEMO_COVERS,wish.title)?DEMO_COVERS[wish.title]:''
    const selected=wish.selected!==wish.title?wish.selected:''
    const details=[dateLabel(memory?.date || wish.date),places.get(memory?.place || wish.place),selected]
    return {...wish,photoId,cover,summary:details.filter(Boolean).join(' · ')}
  })
}

Page(screen({
  tabNav:true,
  data:{filter:'want',tabs:TABS,activeTab:TABS[0],wishes:[]},
  derive(s,rows){return {wishes:wishList(rows,this.data.filter)}},
  methods:{
    filter(e){
      const activeTab=TABS.find(tab=>tab.id===e.currentTarget.dataset.id)
      if(!activeTab || activeTab.id===this.data.filter)return
      this.setData({filter:activeTab.id,activeTab,wishes:wishList(this.data.rows,activeTab.id)})
    },
    view(e){wx.navigateTo({url:'/pages/wish/index?id='+e.currentTarget.dataset.id})}
  }
}))
