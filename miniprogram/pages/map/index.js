const api=require('../../shared/api')
const {screen}=require('../../shared/screen')
const {footprints}=require('../../shared/history')
const {placeMarker,selectPlace}=require('../../shared/places')
const {DEFAULT_VIEW,mapSize,validView,placeView,overview,pixelOffset,inView,nameInView}=require('../../shared/map-viewport')

function activity(place){return place.visits.reduce((latest,visit)=>Math.max(latest,visit.created),place.created)}

function filteredPlaces(rows,filter){
  return footprints(rows)
    .filter(place=>filter==='all' || (filter==='visited')===place.visited)
    .sort((a,b)=>activity(b)-activity(a))
}

function mapContents(places,view,size,selectedId){
  const visible=places.filter(place=>inView(place,view,size))
  const selected=places.find(place=>place.id===selectedId) || visible[0] || places[0]
  const labels=new Set()
  const displayed=[]
  if(selected){
    labels.add(selected.id)
    displayed.push(pixelOffset(selected,view))
  }
  if(visible.length<=3){
    for(const place of visible){
      if(place.id===selected?.id || !nameInView(place,view,size))continue
      const p=pixelOffset(place,view)
      if(displayed.some(other=>Math.abs(p.x-other.x)<132 && Math.abs(p.y-other.y)<42))continue
      labels.add(place.id)
      displayed.push(p)
    }
  }
  const markers=places.map((place,index)=>{
    const active=place.id===selected?.id
    const marker=placeMarker(index+1,place,place.visited)
    const callout=labels.has(place.id)?{
      content:place.name.length>12?place.name.slice(0,12)+'…':place.name,
      display:'ALWAYS',fontSize:active?13:11,color:'#322c27',bgColor:'#fffaf5',
      borderRadius:8,padding:active?7:5,anchorY:-2,textAlign:'center'
    }:undefined
    const iconPath=place.visited?'/assets/atlas-visited.png':'/assets/atlas-wanted.png'
    return {...marker,iconPath,width:active?34:marker.width,height:active?34:marker.height,
      zIndex:active?2:1,...(callout?{callout}:{})}
  })
  const cover=selected?.visits.find(visit=>visit.photos?.length)?.photos[0] || ''
  const current=selected?{id:selected.id,name:selected.name,visited:selected.visited,visits:selected.visits.length,cover}:null
  return {places,markers,current,returnToPlaces:!!places.length && !visible.length}
}

function placeDetail(id,record=false){
  const query=[]
  if(id)query.push('place='+encodeURIComponent(id))
  if(record)query.push('record=1')
  return '/pages/memory/index?'+query.join('&')
}

Page(screen({
  data:{...DEFAULT_VIEW,filter:'all',places:[],markers:[],current:null,returnToPlaces:false,listOpen:false},
  load(){
    this.mapSize=mapSize(wx.getWindowInfo?.())
    this.viewport=DEFAULT_VIEW
  },
  show(){
    if(this.data.returnToPlaces)this.recenter()
  },
  derive(s,rows){
    const key='map.view.'+s.room+'.'+s.me
    const firstVisit=this.cacheKey!==key
    const filter=firstVisit?'all':this.data.filter
    const places=filteredPlaces(rows,filter)
    const saved=firstVisit?wx.getStorageSync(key):this.viewport
    const requested=places.find(place=>place.id===this.newPlaceId)
    this.newPlaceId=null
    this.cacheKey=key

    const frame=overview(places,this.mapSize)
    let view=validView(saved)?saved:frame
    if(requested)view=placeView(requested)
    else if(firstVisit || !this.data.places.length){
      const initialPlaces=places.filter(place=>inView(place,frame,this.mapSize))
      if(initialPlaces.some(place=>!nameInView(place,view,this.mapSize)))view=frame
    }
    this.saveViewport(view)
    const id=requested?.id || (firstVisit?null:this.data.current?.id)
    return {filter,...view,...mapContents(places,view,this.mapSize,id)}
  },
  methods:{
    saveViewport(view){
      if(this.viewport===view)return
      this.cameraVersion=(this.cameraVersion || 0)+1
      this.viewport=view
      if(this.cacheKey)wx.setStorageSync(this.cacheKey,view)
    },
    filter(e){
      const filter=e.currentTarget.dataset.filter
      if(filter===this.data.filter)return
      const places=filteredPlaces(this.data.rows,filter)
      const view=places.length && !places.some(place=>inView(place,this.viewport,this.mapSize))?
        overview(places,this.mapSize):this.viewport
      this.saveViewport(view)
      this.setData({filter,listOpen:false,...view,...mapContents(places,view,this.mapSize)})
    },
    pickMarker(e){
      const markerId=e.detail?.markerId ?? e.markerId
      const place=this.data.places[markerId-1]
      if(!place)return
      const view=nameInView(place,this.viewport,this.mapSize)?this.viewport:{...placeView(place),scale:this.viewport.scale}
      this.saveViewport(view)
      this.setData({...view,...mapContents(this.data.places,view,this.mapSize,place.id)})
    },
    selectPlace(e){
      const place=this.data.places.find(item=>item.id===e.currentTarget.dataset.id)
      if(!place)return
      const view=placeView(place)
      this.saveViewport(view)
      this.setData({listOpen:false,...view,...mapContents(this.data.places,view,this.mapSize,place.id)})
      wx.pageScrollTo({scrollTop:0,duration:180})
    },
    open(){
      if(this.data.current)wx.navigateTo({url:placeDetail(this.data.current.id)})
    },
    record(e){wx.navigateTo({url:placeDetail(e.currentTarget.dataset.id,true)})},
    recenter(){
      const {places}=this.data
      if(!places.length)return
      const view=overview(places,this.mapSize)
      this.saveViewport(view)
      this.setData({...view,...mapContents(places,view,this.mapSize)})
    },
    region(e){
      const detail=e.detail || {}
      if((e.type!=='end' && detail.type!=='end') || !this.cacheKey ||
        (e.causedBy || detail.causedBy)==='update')return
      const update=view=>{
        if(!validView(view))return
        this.saveViewport(view)
        this.setData({...view,...mapContents(this.data.places,view,this.mapSize,this.data.current?.id)})
      }
      const view={...detail.centerLocation,scale:detail.scale}
      if(validView(view)){update(view);return}
      const key=this.cacheKey,version=this.cameraVersion=(this.cameraVersion || 0)+1
      const ctx=wx.createMapContext('atlas',this)
      ctx.getCenterLocation({success:({latitude,longitude})=>ctx.getScale({success:({scale})=>{
        if(this.visible && key===this.cacheKey && version===this.cameraVersion)update({latitude,longitude,scale})
      }})})
    },
    toggleList(){
      const listOpen=!this.data.listOpen
      this.setData({listOpen},()=>{
        if(listOpen)wx.pageScrollTo({selector:'#place-list',duration:180})
      })
    },
    addMenu(){
      if(this.data.busy || !this.data.session)return
      wx.showActionSheet({itemList:['添加想去','记录去过'],success:({tapIndex})=>{
        if(tapIndex===0 || tapIndex===1)this.add(tapIndex===1?'visit':'want')
      }})
    },
    add(intent){
      return this.act(async()=>{
        let place
        try {place=await selectPlace(this.viewport,
          this.data.rows.filter(row=>row.kind==='place' && !row.hiddenFromMap))}
        catch(error){
          if(/cancel/.test(error.errMsg || ''))return
          throw error
        }
        if(intent==='visit'){
          wx.navigateTo({url:placeDetail('',true),success:({eventChannel})=>eventChannel.emit('place',place)})
          return
        }
        const {id}=await api.call('savePlace',{place,request:api.token()})
        this.newPlaceId=id
        this.setData({filter:'all',listOpen:false})
        wx.showToast({title:'已保存地点',icon:'success'})
      })
    }
  }
}))
