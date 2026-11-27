const {invoke}=require('../../shared/wx')
Page({
  data:{latitude:30.58,longitude:114.30,name:'',point:null,markers:[],error:''},
  onLoad(q){
    this.channel=this.getOpenerEventChannel()
    if(q.lat && q.lng)this.setData({latitude:Number(q.lat),longitude:Number(q.lng)})
  },
  onUnload(){if(!this.chosen)this.channel.emit('dismiss')},
  name(e){this.setData({name:e.detail.value})},
  mark(e){
    const {latitude,longitude}=e.detail
    if(!Number.isFinite(latitude) || !Number.isFinite(longitude))return
    this.setData({point:{latitude,longitude},markers:[{id:1,latitude,longitude,width:26,height:32,iconPath:'/assets/wanted.png'}]})
  },
  center(){
    wx.createMapContext('picker-map',this).getCenterLocation({
      success:p=>this.mark({detail:p}),fail:()=>this.setData({error:'地图尚未就绪，请重试'})
    })
  },
  async search(){
    try{
      const p=await invoke(wx.chooseLocation,{})
      this.mark({detail:p})
      this.setData({latitude:p.latitude,longitude:p.longitude,name:p.name || p.address,error:''})
    }catch(e){if(!/cancel/.test(e.errMsg || ''))this.setData({error:'搜索暂不可用，可以直接点地图选位置。'})}
  },
  confirm(){
    const name=this.data.name.trim()
    if(!name || !this.data.point)return
    this.chosen=true
    this.channel.emit('choose',{name,...this.data.point});wx.navigateBack()
  }
})
