const nav=require('../../shared/tab-nav')
const api=require('../../shared/api')
const {message}=require('../../shared/screen')
const {foregroundPoll}=require('../../shared/poll')
Page({
  data:{...nav.navData,s:null,name:'',code:'',error:'',busy:false,demo:false},
  measureNav:nav.measureNav,
  onResize:nav.onResize,
  onLoad(){this.measureNav();this.setData({demo:api.canDemo()})},
  onShow(){
    this.visible=true
    if(wx.getStorageSync('youandme.login') || this.data.s) this.login()
  },
  onHide(){this.visible=false;if(this.poll)this.poll.stop();this.poll=null},onUnload(){this.onHide()},
  field(e){
    const field=e.currentTarget.dataset.field,value=e.detail.value
    this.setData(field==='name'?{name:value,initial:Array.from(value.trim())[0] || '我'}:{code:value})
  },
  async run(fn){if(this.data.busy)return;this.setData({busy:true,error:''});try{await fn()}catch(e){this.setData({error:message(e)})}finally{this.setData({busy:false})}},
  async session(){
    const s=await api.call('session')
    if(!this.visible)return
    this.setData({s,error:''})
    if(s.paired){wx.switchTab({url:'/pages/home/index'});return 'stop'}
    if(!s.code){if(this.poll)this.poll.stop();this.poll=null;return 'stop'}
    if(!this.poll){
      this.poll=foregroundPoll(async()=>{
        try{return await this.session()}
        catch(e){if(this.visible)this.setData({error:message(e)});return 'error'}
      })
      this.poll.start(false)
    }
    return 'idle'
  },
  login(){return this.run(async()=>{await this.session();wx.setStorageSync('youandme.login',true)})},
  invite(){return this.run(async()=>{await api.call('invite',{name:this.data.name});await this.session()})},
  join(){return this.run(async()=>{await api.call('join',{code:this.data.code,name:this.data.name});await this.session()})},
  copy(){wx.setClipboardData({data:this.data.s.code})},
  preview(){return this.run(async()=>{await api.enterDemo();await this.session()})}
})
