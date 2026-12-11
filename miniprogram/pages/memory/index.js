const {screen}=require('../../shared/screen')
const {localDay}=require('../../shared/history')
const {invoke}=require('../../shared/wx')
const api=require('../../shared/api')
const media=require('../../shared/media')
const PAGE_TITLE={visit:'记来访',complete:'写回忆',edit:'编辑回忆'}
Page(screen({
  data:{placeId:'',id:'',wishId:'',mode:'',date:'',text:'',paths:[],pendingPlace:null,wishes:[]},
  load(q){
    this.request=api.token()
    const mode=q.wish?'complete':q.record==='1'?'visit':''
    this.form(mode,{placeId:q.place || '',id:q.id || '',wishId:q.wish || '',date:localDay()})
    if(mode==='visit' && !q.place){
      this.getOpenerEventChannel().on('place',place=>this.setData({pendingPlace:place,heading:place.name}))
    }
  },
  derive(s,rows){
    const d=this.data
    const wish=rows.find(r=>r.kind==='wish' && r.id===d.wishId)
    const single=rows.find(r=>r.kind==='memory' && r.id===d.id)
    const placeId=d.placeId || (single && single.place) || (wish && wish.place)
    const place=rows.find(r=>r.kind==='place' && r.id===placeId)
    const wishes=place && !d.id && !d.wishId?rows.filter(r=>r.kind==='wish' && r.place===placeId && r.status!=='done'):[]
    const visits=rows.filter(r=>r.kind==='memory' && (d.id?r.id===d.id:placeId && r.place===placeId)).sort((a,b)=>b.date.localeCompare(a.date) || b.created-a.created)
      .map(r=>({...r,comments:s.members.map(m=>({id:m.id,name:m.name,text:r.notes[m.id]}))}))
    const heading=d.pendingPlace?.name || place?.name || (single || wish || {}).title || '那天我们'
    return {place:place || null,wish:wish || null,visits,wishes,heading}
  },
  methods:{
    form(mode,fields={}){
      this.setData({...fields,mode})
      wx.setNavigationBarTitle?.({title:PAGE_TITLE[mode] || '那天我们'})
    },
    begin(e){
      const id=e.currentTarget.dataset.id || ''
      const memory=this.data.visits.find(r=>r.id===id)
      this.request=api.token()
      this.form(id?'edit':'visit',{editingId:id,text:memory?(memory.notes[this.data.session.me] || ''):'',date:localDay(),paths:[]})
    },
    cancel(){
      if(this.data.pendingPlace){wx.navigateBack();return}
      this.form('',{paths:[]})
    },
    openWish(e){wx.navigateTo({url:'/pages/wish/index?id='+encodeURIComponent(e.currentTarget.dataset.id)})},
    hidePlace(){
      const place=this.data.place
      return this.act(async()=>{
        const {confirm}=await invoke(wx.showModal,{
          title:'从足迹移除地点？',
          content:'「'+place.name+'」会从两个人的地图和地点列表移除，日历回忆和关联心愿会保留。',
          confirmText:'移除',
          confirmColor:'#a04837'
        })
        if(!confirm)return
        await api.call('hidePlace',{id:place.id,request:api.token()})
        wx.navigateBack()
      })
    },
    restorePlace(){
      return this.act(async()=>{
        await api.call('savePlace',{place:{id:this.data.place.id},request:api.token()})
        wx.showToast({title:'已加回足迹',icon:'success'})
      })
    },
    add(){this.act(async()=>this.setData({paths:this.data.paths.concat(await media.choose(4-this.data.paths.length))}))},
    save(){return this.act(async()=>{
      const d=this.data
      const place=d.pendingPlace || (d.place && {id:d.place.id})
      if(d.mode==='visit' && !place)return
      const photos=await media.upload(d.paths)
      const data={text:d.text,photos,date:d.date,request:this.request}
      let result
      if(d.mode==='edit')result=await api.call('memoryNote',{...data,id:d.editingId})
      else if(d.mode==='complete')result=await api.call('complete',{...data,id:d.wishId,revision:d.wish.revision})
      else result=await api.call('visit',{...data,place})
      d.paths.forEach(filePath=>wx.removeSavedFile({filePath}))
      this.form('',{paths:[],text:'',id:d.mode==='complete' || d.pendingPlace?result.id:d.id,wishId:'',pendingPlace:null})
    })}
  }
}))
