const api=require('../../shared/api')
const {screen}=require('../../shared/screen')
const {footprints}=require('../../shared/history')
const {placeMarker,selectPlace}=require('../../shared/places')
const {DEFAULT_VIEW,mapSize,validView,placeView,overview,pixelOffset,inView,nameInView}=require('../../shared/map-viewport')
const MIN_SCROLL_ROOM=40
const RESIZE_DISTANCE=84
const RESIZE_START=8
const FRAME_MS=16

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
  tabNav:true,
  data:{camera:DEFAULT_VIEW,filter:'all',places:[],markers:[],current:null,returnToPlaces:false,listOpen:true,
    mapFrame:{revision:0,height:Math.round(mapSize().height)},listRefreshing:false},
  load(){
    const info=wx.getWindowInfo?.() || {}
    const size=mapSize({...info,windowHeight:info.windowHeight ? info.windowHeight-this.data.navTop-this.data.navHeight : undefined})
    this.fullMapSize={...size,height:Math.round(size.height)}
    this.smallMapSize={...this.fullMapSize,height:Math.round(this.fullMapSize.height*0.8)}
    this.mapSize=this.fullMapSize
    this.mapTargetHeight=this.fullMapSize.height
    this.viewport=DEFAULT_VIEW
    this.setData({mapFrame:{revision:0,height:this.mapSize.height}})
  },
  show(){
    this.resizeMap(this.mapTargetHeight)
    if(this.data.returnToPlaces)this.recenter()
  },
  hide(){
    clearTimeout(this.mapResizeTimer)
    this.mapResizeTimer=null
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
    const camera=view===this.viewport?{}:this.mountCamera(view)
    const id=requested?.id || (firstVisit?null:this.data.current?.id)
    return {filter,listOpen:firstVisit || this.data.listOpen,...camera,...mapContents(places,view,this.mapSize,id)}
  },
  methods:{
    onReady(){
      wx.createSelectorQuery().in(this).select('#atlas-content').boundingClientRect(rect=>{
        this.expandedListHeight=rect?.height || 0
      }).exec()
    },
    scrollPlaces({detail:{scrollTop,scrollHeight}}){
      if(!this.expandedListHeight)return
      const fullHeight=this.fullMapSize.height
      const travel=fullHeight-this.smallMapSize.height
      // A short list should fit without the map shrinking or the scroll position jumping.
      const room=scrollHeight-this.expandedListHeight-travel
      if(!this.data.listOpen || room<MIN_SCROLL_ROOM){this.resizeMap(fullHeight);return}
      const distance=Math.min(RESIZE_DISTANCE,room-RESIZE_START)
      const progress=Math.max(0,Math.min(1,(scrollTop-RESIZE_START)/distance))
      this.resizeMap(fullHeight-Math.round(travel*progress))
    },
    resizeMap(height){
      this.mapTargetHeight=height
      if(!this.mapResizeTimer && (this.mapIsResizing || height!==this.data.mapFrame.height)){
        this.mapResizeTimer=setTimeout(()=>this.stepMapResize(),FRAME_MS)
      }
    },
    stepMapResize(){
      this.mapResizeTimer=null
      const frame=this.data.mapFrame
      const delta=this.mapTargetHeight-frame.height
      if(!delta && !this.mapIsResizing)return
      // Resize the native viewport in pixels. Ease fast scrolls without scaling its rendered image.
      const height=frame.height+Math.sign(delta)*Math.ceil(Math.abs(delta)*0.22)
      this.mapSize={...this.fullMapSize,height}
      this.mapIsResizing=height!==this.mapTargetHeight
      if(this.mapIsResizing){
        this.setData({mapFrame:{...frame,height}})
        this.resizeMap(this.mapTargetHeight)
        return
      }
      // Recreate the map once at rest so clients that lag on native resize redraw at the final size.
      this.setData({...this.mountCamera(this.viewport),
        ...mapContents(this.data.places,this.viewport,this.mapSize,this.data.current?.id)})
    },
    async refreshPlaces(){
      if(this.data.listRefreshing)return
      this.setData({listRefreshing:true})
      try {await this.refresh(true)} finally {this.setData({listRefreshing:false})}
    },
    saveViewport(view){
      if(this.viewport===view)return
      this.cameraVersion=(this.cameraVersion || 0)+1
      this.viewport=view
      if(this.cacheKey)wx.setStorageSync(this.cacheKey,view)
    },
    mountCamera(view){
      this.saveViewport(view)
      this.cameraVersion=(this.cameraVersion || 0)+1
      return {camera:view,mapFrame:{revision:this.data.mapFrame.revision+1,height:this.mapSize.height}}
    },
    rememberCamera(view){
      if(!validView(view))return
      this.saveViewport(view)
      // Writing the fractional scale back to the map can make the native camera zoom again.
      const {markers,returnToPlaces}=mapContents(this.data.places,view,this.mapSize,this.data.current?.id)
      if(markers.some((marker,index)=>!!marker.callout!==!!this.data.markers[index]?.callout)){
        this.setData({markers,returnToPlaces})
      }else if(returnToPlaces!==this.data.returnToPlaces){
        this.setData({returnToPlaces})
      }
    },
    filter(e){
      const filter=e.currentTarget.dataset.filter
      if(filter===this.data.filter)return
      const places=filteredPlaces(this.data.rows,filter)
      if(!places.length)this.resizeMap(this.fullMapSize.height)
      const view=places.length && !places.some(place=>inView(place,this.viewport,this.mapSize))?
        overview(places,this.mapSize):this.viewport
      const camera=view===this.viewport?{}:this.mountCamera(view)
      this.setData({filter,...camera,...mapContents(places,view,this.mapSize)})
    },
    pickMarker(e){
      const markerId=e.detail?.markerId ?? e.markerId
      const place=this.data.places[markerId-1]
      if(!place)return
      this.setData(mapContents(this.data.places,this.viewport,this.mapSize,place.id))
      if(nameInView(place,this.viewport,this.mapSize))return
      const {latitude,longitude}=placeView(place)
      const version=this.cameraVersion=(this.cameraVersion || 0)+1
      const ctx=wx.createMapContext('atlas-'+this.data.mapFrame.revision,this)
      ctx.moveToLocation({latitude,longitude,success:()=>{
        if(this.visible && version===this.cameraVersion)this.rememberCamera({...this.viewport,latitude,longitude})
      }})
    },
    selectPlace(e){
      const place=this.data.places.find(item=>item.id===e.currentTarget.dataset.id)
      if(!place)return
      const view=placeView(place)
      this.setData({...this.mountCamera(view),...mapContents(this.data.places,view,this.mapSize,place.id)})
    },
    open(){
      if(this.data.current)wx.navigateTo({url:placeDetail(this.data.current.id)})
    },
    record(e){wx.navigateTo({url:placeDetail(e.currentTarget.dataset.id,true)})},
    recenter(){
      const {places}=this.data
      if(!places.length)return
      const view=overview(places,this.mapSize)
      this.setData({...this.mountCamera(view),...mapContents(places,view,this.mapSize)})
    },
    region(e){
      const detail=e.detail || {}
      const {revision}=this.data.mapFrame
      const source=e.currentTarget?.dataset?.mapRevision
      if(source!=null && Number(source)!==revision)return
      if(!this.visible || !this.cacheKey || (e.causedBy || detail.causedBy)==='update')return
      if(e.type==='begin' || detail.type==='begin'){
        this.cameraVersion=(this.cameraVersion || 0)+1
        return
      }
      if(e.type!=='end' && detail.type!=='end')return
      const view={...detail.centerLocation,scale:detail.scale}
      if(validView(view)){this.rememberCamera(view);return}
      const key=this.cacheKey,version=this.cameraVersion=(this.cameraVersion || 0)+1
      const ctx=wx.createMapContext('atlas-'+revision,this)
      ctx.getCenterLocation({success:({latitude,longitude})=>ctx.getScale({success:({scale})=>{
        if(this.visible && key===this.cacheKey && version===this.cameraVersion)this.rememberCamera({latitude,longitude,scale})
      }})})
    },
    toggleList(){
      const listOpen=!this.data.listOpen
      this.setData({listOpen})
      if(!listOpen)this.resizeMap(this.fullMapSize.height)
    },
    add(){
      if(this.data.busy || !this.data.session)return
      return this.act(async()=>{
        let choice
        try {choice=await selectPlace(this.viewport,
          this.data.rows.filter(row=>row.kind==='place' && !row.hiddenFromMap),{footprintActions:true})}
        catch(error){
          if(/cancel/.test(error.errMsg || ''))return
          throw error
        }
        const {intent,...place}=choice
        if(intent==='visit'){
          wx.navigateTo({url:placeDetail('',true),success:({eventChannel})=>eventChannel.emit('place',place)})
          return
        }
        if(intent!=='want')return
        const {id}=await api.call('savePlace',{place,request:api.token()})
        this.newPlaceId=id
        this.setData({filter:'all'})
        wx.showToast({title:'已保存地点',icon:'success'})
      })
    }
  }
}))
