const {invoke}=require('../../shared/wx')
Page({
  data:{latitude:30.58,longitude:114.30,name:'',point:null,markers:[],error:'',hasName:false},
  onLoad(q){
    this.channel=this.getOpenerEventChannel()
    if(q.lat && q.lng)this.setData({latitude:Number(q.lat),longitude:Number(q.lng)})
  },
  onUnload(){if(!this.chosen)this.channel.emit('dismiss')},
  name(e){this.setData({name:e.detail.value,hasName:!!e.detail.value.trim()})},
  mark(e){
    const {latitude,longitude}=e.detail
    if(!Number.isFinite(latitude) || !Number.isFinite(longitude))return
    this.setData({point:{latitude,longitude},markers:[{id:1,latitude,longitude,width:26,height:32,iconPath:'/assets/wanted.png'}],error:''})
  },
  async search(){
    try{
      const p=await invoke(wx.chooseLocation,{})
      this.mark({detail:p})
      const name=p.name || p.address || ''
      this.setData({latitude:p.latitude,longitude:p.longitude,name,hasName:!!name.trim()})
    }catch(e){if(!/cancel/.test(e.errMsg || ''))this.setData({error:'搜索暂不可用，可以直接点地图选位置。'})}
  },
  confirm(){
    const name=this.data.name.trim()
    if(!name || !this.data.point)return
    this.chosen=true
    this.channel.emit('choose',{name,...this.data.point});wx.navigateBack()
  }
})
