const api=require('../../shared/api')
const {message}=require('../../shared/screen')
Page({
  data:{s:null,name:'',code:'',error:'',busy:false,demo:false},
  onLoad(){this.setData({demo:api.canDemo()})},
  onShow(){this.visible=true;if(wx.getStorageSync('youandme.login') || this.data.s) this.login();this.timer=setInterval(()=>{if(this.data.s && this.data.s.code) this.login()},5000)},
  onHide(){this.visible=false;clearInterval(this.timer)},onUnload(){this.onHide()},
  field(e){this.setData({[e.currentTarget.dataset.field]:e.detail.value})},
  async run(fn){if(this.data.busy)return;this.setData({busy:true,error:''});try{await fn()}catch(e){this.setData({error:message(e)})}finally{this.setData({busy:false})}},
  async session(){const s=await api.call('session');if(!this.visible)return;this.setData({s});if(s.paired)wx.switchTab({url:'/pages/home/index'})},
  login(){return this.run(async()=>{await this.session();wx.setStorageSync('youandme.login',true)})},
  invite(){return this.run(async()=>{await api.call('invite',{name:this.data.name});await this.session()})},
  join(){return this.run(async()=>{await api.call('join',{code:this.data.code,name:this.data.name});await this.session()})},
  copy(){wx.setClipboardData({data:this.data.s.code})},
  preview(){return this.run(async()=>{await api.enterDemo();await this.session()})}
})
