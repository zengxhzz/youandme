const api=require('../../shared/api')
const {screen}=require('../../shared/screen')
const {footprints}=require('../../shared/history')
const {selectPlace}=require('../../shared/places')

function visiblePlaces(rows,filter){
  const places=footprints(rows)
    .filter(place=>filter==='all' || (filter==='visited')===place.visited)
    .sort((a,b)=>b.created-a.created)
  const markers=places.map((place,index)=>({
    id:index+1,latitude:place.latitude,longitude:place.longitude,width:26,height:33,
    iconPath:place.visited?'/assets/visited.png':'/assets/wanted.png',
    title:place.name
  }))
  return {places,markers}
}

function placeDetail(id,record=false){
  const query=[]
  if(id)query.push('place='+encodeURIComponent(id))
  if(record)query.push('record=1')
  return '/pages/memory/index?'+query.join('&')
}

Page(screen({
  data:{latitude:30.58,longitude:114.30,scale:13,filter:'all',places:[],markers:[]},
  derive(s,rows){
    const key='map.view.'+s.room+'.'+s.me
    const filtered=visiblePlaces(rows,this.data.filter)
    if(this.cacheKey===key)return filtered
    this.cacheKey=key
    const first=filtered.places[0]
    const initial=first?{latitude:first.latitude,longitude:first.longitude,scale:13}:{}
    this.viewport=wx.getStorageSync(key) || initial
    return {...filtered,...this.viewport}
  },
  methods:{
    filter(e){
      const filter=e.currentTarget.dataset.filter
      if(filter!==this.data.filter)this.setData({filter,...visiblePlaces(this.data.rows,filter)})
    },
    mark(e){
      const markerId=(e.detail && e.detail.markerId) || e.markerId
      const place=this.data.places[markerId-1]
      if(place)wx.navigateTo({url:placeDetail(place.id)})
    },
    open(e){
      const place=this.data.places.find(item=>item.id===e.currentTarget.dataset.id)
      if(!place)return
      this.centerOn(place)
      wx.navigateTo({url:placeDetail(place.id)})
    },
    record(e){wx.navigateTo({url:placeDetail(e.currentTarget.dataset.id,true)})},
    centerOn({latitude,longitude}){
      this.viewport={...this.viewport,latitude,longitude}
      this.setData({latitude,longitude})
    },
    region(e){
      if((e.type!=='end' && (!e.detail || e.detail.type!=='end')) || !this.cacheKey)return
      const ctx=wx.createMapContext('atlas',this), key=this.cacheKey
      ctx.getCenterLocation({success:pos=>ctx.getScale({success:zoom=>{
        if(this.cacheKey!==key)return
        this.viewport={latitude:pos.latitude,longitude:pos.longitude,scale:zoom.scale}
        wx.setStorageSync(key,this.viewport)
      }})})
    },
    add(e){
      const record=e.currentTarget.dataset.intent==='visit'
      return this.act(async()=>{
        let place
        try {place=await selectPlace({...this.data,...this.viewport},
          this.data.rows.filter(row=>row.kind==='place' && !row.hiddenFromMap))}
        catch(error){
          if(/cancel/.test(error.errMsg || ''))return
          throw error
        }
        if(record){
          wx.navigateTo({
            url:placeDetail('',true),
            success:({eventChannel})=>eventChannel.emit('place',place)
          })
          return
        }
        await api.call('savePlace',{place,request:api.token()})
        this.centerOn(place)
        this.setData({filter:'all'})
        wx.showToast({title:'已保存地点',icon:'success'})
      })
    }
  }
}))
