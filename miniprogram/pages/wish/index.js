const api=require('../../shared/api')
const {screen}=require('../../shared/screen')
const {selectPlace}=require('../../shared/places')
const {localDay}=require('../../shared/history')
Page(screen({
  data:{id:'',mode:'note',title:'',a:'',b:'',date:'',place:null,editing:false},
  load(q){
    this.setData({id:q.id || '',today:localDay()})
    wx.setNavigationBarTitle?.({title:q.id?'心愿':'新心愿'})
    this.req=api.token()
  },
  derive(s,rows){
    const savedPlaces=rows.filter(r=>r.kind==='place' && !r.hiddenFromMap)
    if(!this.data.id)return {savedPlaces}
    const wish=rows.find(r=>r.kind==='wish' && r.id===this.data.id)
    if(!wish)return {missing:true}
    const place=rows.find(r=>r.kind==='place' && r.id===wish.place) || null
    const votes=s.members.map(m=>({id:m.id,name:m.name,choice:wish.votes[m.id]}))
    const agree=wish.mode==='note' || (votes[0].choice!=null && votes[0].choice===votes[1].choice)
    return {wish,votes,agree,savedPlaces,placeName:place ? place.name : '',myVote:wish.votes[s.me]==null ? -1 : wish.votes[s.me],missing:false}
  },
  methods:{
    memory(){
      const w=this.data.wish
      wx.navigateTo({url:'/pages/memory/index?'+(w.memory?'id='+w.memory:'wish='+w.id)})
    },
    mode(e){this.setData({mode:e.currentTarget.dataset.mode})},
    async pick(){
      const savedPlaces=this.data.savedPlaces || []
      const current=savedPlaces.find(place=>place.id===this.data.place?.id) || this.data.place || savedPlaces[0] || {}
      try{
        const place=await selectPlace(current,savedPlaces,{showSaved:true})
        const saved=savedPlaces.find(item=>item.latitude===place.latitude && item.longitude===place.longitude && item.name===place.name)
        this.setData({place:saved?{id:saved.id,name:saved.name}:place})
      }catch(e){if(!/cancel/.test(e.errMsg || ''))this.setData({error:'无法打开地图，请重试'})}
    },
    clearPlace(){this.setData({place:null})},clearDate(){this.setData({date:''})},
    create(){this.act(async()=>{
      const d=this.data
      const {id}=await api.call('wish',{mode:d.mode,title:d.title,options:[d.a,d.b],date:d.date,place:d.place,request:this.req})
      this.setData({id})
      wx.setNavigationBarTitle?.({title:'心愿'})
    })},
    vote(e){this.act(()=>api.call('vote',{id:this.data.id,choice:Number(e.currentTarget.dataset.choice),request:api.token()}))},
    edit(){
      const w=this.data.wish
      this.revision=w.revision;this.planKey=api.token()
      this.setData({editing:true,date:w.date,place:w.place?{id:w.place,name:this.data.placeName}:null})
      wx.setNavigationBarTitle?.({title:w.status==='planned'?'修改约定':'约好计划'})
    },
    cancel(){
      this.setData({editing:false})
      wx.setNavigationBarTitle?.({title:'心愿'})
    },
    plan(){this.act(async()=>{
      const d=this.data
      await api.call('plan',{id:d.id,revision:this.revision,date:d.date,place:d.place,request:this.planKey})
      this.cancel()
    })}
  }
}))
