const api=require('../../shared/api')
const {screen}=require('../../shared/screen')
const {footprints}=require('../../shared/history')
const {selectPlace}=require('../../shared/places')
Page(screen({
  data:{latitude:30.58,longitude:114.30,scale:13,filter:'all',selected:'',markers:[]},
  derive(s,rows){
    const key='map.view.'+s.room+'.'+s.me
    const view=this.cacheKey===key?{}:(wx.getStorageSync(key) || {})
    this.cacheKey=key
    return {...view,...this.pins(rows)}
  },
  methods:{
    pins(rows){
      const all=footprints(rows)
      const pins=all.filter(p=>this.data.filter==='all' || (this.data.filter==='visited')===p.visited)
      const selected=pins.find(p=>p.id===this.data.selected) || pins[0]
      const markers=pins.map((p,i)=>({id:i+1,latitude:p.latitude,longitude:p.longitude,width:28,height:36,
        iconPath:'/assets/'+(p.visited?'visited':'wanted')+'.png',callout:{content:p.name,display:selected && selected.id===p.id?'ALWAYS':'BYCLICK',padding:5,borderRadius:6}}))
      return {pins,markers,selected:selected?selected.id:'',current:selected || null}
    },
    filter(e){const f=e.currentTarget.dataset.filter;this.setData({filter:this.data.filter===f?'all':f});this.setData(this.pins(this.data.rows))},
    mark(e){const p=this.data.pins[(e.detail.markerId || e.markerId)-1];if(p){this.setData({selected:p.id});this.setData(this.pins(this.data.rows))}},
    choose(e){const p=this.data.pins.find(p=>p.id===e.currentTarget.dataset.id);this.setData({selected:p.id,latitude:p.latitude,longitude:p.longitude});this.setData(this.pins(this.data.rows))},
    region(e){
      if((e.type!=='end' && e.detail.type!=='end') || !this.cacheKey)return
      const ctx=wx.createMapContext('atlas',this), key=this.cacheKey
      ctx.getCenterLocation({success:pos=>ctx.getScale({success:zoom=>wx.setStorageSync(key,{latitude:pos.latitude,longitude:pos.longitude,scale:zoom.scale})})})
    },
    add(){this.act(async()=>{
      const p=await selectPlace(this.data)
      const {id}=await api.call('savePlace',{place:p,request:api.token()})
      this.setData({selected:id,filter:'all',latitude:p.latitude,longitude:p.longitude})
    })},
    visits(){wx.navigateTo({url:'/pages/memory/index?place='+this.data.selected})},
    wish(e){wx.navigateTo({url:'/pages/wish/index?id='+e.currentTarget.dataset.id})}
  }
}))
