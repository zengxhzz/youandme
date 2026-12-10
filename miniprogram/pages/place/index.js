const {invoke}=require('../../shared/wx')
Page({
  data:{latitude:30.58,longitude:114.30,name:'',point:null,markers:[],error:'',hasName:false,searching:false,canOpenSettings:false},
  onLoad(q){
    this.channel=this.getOpenerEventChannel()
    if(q.lat && q.lng)this.setData({latitude:Number(q.lat),longitude:Number(q.lng)})
  },
  onUnload(){if(!this.chosen)this.channel.emit('dismiss')},
  name(e){this.setData({name:e.detail.value,hasName:!!e.detail.value.trim()})},
  mark(e){
    const {latitude,longitude}=e.detail
    if(!Number.isFinite(latitude) || !Number.isFinite(longitude))return
    this.setData({point:{latitude,longitude},markers:[{id:1,latitude,longitude,width:26,height:32,iconPath:'/assets/wanted.png'}],error:'',canOpenSettings:false})
  },
  async search(){
    if(this.data.searching)return
    this.setData({searching:true,error:'',canOpenSettings:false})
    let result
    try{
      result=await invoke(wx.chooseLocation,{})
    }catch(error){
      const reason=error.errMsg || ''
      if(/cancel/i.test(reason))return
      const canOpenSettings=/auth deny|auth denied|permission denied|authorize denied/i.test(reason)
      this.setData({canOpenSettings,error:canOpenSettings?
        '微信未获得位置权限。可以去设置开启，也可以点地图选位置。':
        '当前无法打开微信地点搜索。你仍可以点地图选位置。'})
    }finally{this.setData({searching:false})}
    if(!result)return
    const {latitude,longitude}=result
    if(!Number.isFinite(latitude) || !Number.isFinite(longitude)){
      this.setData({error:'未获取到地点位置，请重新搜索或点地图选位置。'})
      return
    }
    const name=(result.name || result.address || '').trim().slice(0,80)
    if(name){this.finish({name,latitude,longitude});return}
    this.mark({detail:result})
    this.setData({latitude,longitude,name:'',hasName:false})
  },
  async openLocationSettings(){
    try{
      const {authSetting}=await invoke(wx.openSetting,{})
      if(authSetting?.['scope.userLocation'])this.setData({error:'',canOpenSettings:false})
    }catch{this.setData({error:'无法打开设置。你仍可以点地图选位置。'})}
  },
  confirm(){
    const name=this.data.name.trim()
    if(!name || !this.data.point)return
    this.finish({name,...this.data.point})
  },
  finish(place){
    if(this.chosen)return
    this.chosen=true
    this.channel.emit('choose',place)
    wx.navigateBack()
  }
})
