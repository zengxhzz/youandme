const api=require('../../shared/api')
const {placeMarker}=require('../../shared/places')
const MAX_RESULTS=6

function validPoint(point){
  return Number.isFinite(point.latitude) && Math.abs(point.latitude)<=90 &&
    Number.isFinite(point.longitude) && Math.abs(point.longitude)<=180
}

function distance(a,b){
  const radians=(a.latitude+b.latitude)*Math.PI/360
  return Math.hypot(a.latitude-b.latitude,(a.longitude-b.longitude)*Math.cos(radians))*111200
}

Page({
  data:{
    latitude:30.58,longitude:114.30,scale:14,point:null,markers:[],
    query:'',results:[],searching:false,searchHint:'',
    name:'',hasName:false,resolving:false,nameHint:'',footprintActions:false
  },
  onLoad(q){
    this.channel=this.getOpenerEventChannel()
    this.savedPlaces=[]
    this.searchVersion=0
    this.pointVersion=0
    this.channel.on('savedPlaces',places=>{this.savedPlaces=places})
    const view={latitude:Number(q.lat),longitude:Number(q.lng)}
    this.setData({footprintActions:q.source==='footprints',...(validPoint(view)?view:{})})
  },
  onUnload(){
    this.closed=true
    if(!this.chosen)this.channel?.emit('dismiss')
  },
  queryInput(e){
    this.searchVersion++
    this.setData({query:e.detail.value,results:[],searching:false,searchHint:''})
  },
  name(e){
    this.nameEdited=true
    this.setData({name:e.detail.value,hasName:!!e.detail.value.trim(),nameHint:''})
  },
  async search(){
    const keyword=this.data.query.trim()
    if(!keyword || this.data.searching)return
    const version=++this.searchVersion
    const lower=keyword.toLowerCase()
    const saved=this.savedPlaces.filter(place=>place.name.toLowerCase().includes(lower)).slice(0,MAX_RESULTS)
    this.setData({searching:true,results:saved,searchHint:''})
    let response
    if(this.lastSearch?.keyword===lower){
      response=this.lastSearch.response
    }else{
      try {response=await api.call('mapSearch',{keyword})} catch {}
    }
    if(this.closed || version!==this.searchVersion)return
    if(response?.available)this.lastSearch={keyword:lower,response}
    const remote=(response?.results || []).filter(place=>!saved.some(match=>
      match.name===place.name && distance(match,place)<=40))
    const results=saved.concat(remote).slice(0,MAX_RESULTS)
    let searchHint=''
    if(response?.reason==='quota')searchHint='今天的地图搜索额度已用完，仍可点地图选位置。'
    else if(!response?.available)searchHint=saved.length?'当前显示已保存的地点。':'地图搜索暂不可用，可以点地图选位置。'
    else if(!results.length)searchHint='没有找到地点，试试加上城市名。'
    this.setData({searching:false,results,searchHint})
  },
  pickResult(e){
    const place=this.data.results[e.currentTarget.dataset.index]
    if(!place)return
    this.setPoint(place,place.name,true)
  },
  regionChanged({type,causedBy,detail}){
    const cause=causedBy || detail?.causedBy
    if((type!=='end' && detail?.type!=='end') || (cause!=='drag' && cause!=='scale'))return
    const point=detail?.centerLocation
    if(!point || !validPoint(point))return
    const {latitude,longitude}=point
    const scale=Number.isFinite(detail.scale)?detail.scale:this.data.scale
    this.setData({latitude,longitude,scale})
  },
  setPoint({latitude,longitude},name,center=false){
    this.nameEdited=false
    this.searchVersion++
    const version=++this.pointVersion
    const point={latitude,longitude}
    const position=center?{...point,scale:16}:{}
    this.setData({
      ...position,point,markers:[placeMarker(1,point)],
      name,hasName:!!name,nameHint:'',resolving:!name,results:[],searching:false,searchHint:''
    })
    return version
  },
  async mark({detail}){
    if(!detail || !validPoint(detail))return
    const {latitude,longitude}=detail
    const point={latitude,longitude}
    const label=typeof detail.name==='string'?detail.name.trim().slice(0,80):''
    const now=Date.now()
    if(!label && this.poiTap && now-this.poiTap.time<160 && distance(this.poiTap,point)<=40)return
    if(label)this.poiTap={...point,time:now}
    const saved=this.savedPlaces.find(place=>distance(place,point)<=30)
    const name=label || saved?.name || ''
    const version=this.setPoint(point,name)
    if(name)return
    let result
    try {result=await api.call('mapResolve',point)} catch {}
    if(this.closed || version!==this.pointVersion)return
    const resolved=result?.name || ''
    const nameHint=result?.reason==='quota'?'今天的自动取名额度已用完，可以手动填写地点名称。':'可在下方填写地点名称。'
    this.setData(this.nameEdited?{resolving:false}:{
      resolving:false,name:resolved,hasName:!!resolved,
      nameHint:resolved?'':nameHint
    })
  },
  confirm(e){
    const name=this.data.name.trim()
    if(this.chosen || !name || !this.data.point)return
    const intent=this.data.footprintActions?e?.currentTarget?.dataset?.intent:null
    if(this.data.footprintActions && intent!=='want' && intent!=='visit')return
    this.chosen=true
    this.channel.emit('choose',{name,...this.data.point,...(intent?{intent}:{})})
    wx.navigateBack()
  }
})
