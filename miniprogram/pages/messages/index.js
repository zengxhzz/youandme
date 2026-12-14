const api=require('../../shared/api')
const {screen}=require('../../shared/screen')
const {invoke}=require('../../shared/wx')
const {inbox}=require('../../shared/messages')
Page(screen({
  derive(s,rows){
    const ids=[...new Set(Object.values(s.templates || {}))]
    return {...inbox(s,rows),ids}
  },
  methods:{
    read(){
      return this.act(()=>api.call('readMessages',{version:this.data.session.version}))
    },
    open(e){
      const {kind,target}=e.currentTarget.dataset
      if(kind==='wish')return wx.navigateTo({url:'/pages/wish/index?id='+target})
      require('../../shared/messages').focus(this.data.session.room,target)
      wx.switchTab({url:'/pages/home/index'})
    },
    subscribe(){
      return this.act(async()=>{
        const ids=this.data.ids
        const res=await invoke(wx.requestSubscribeMessage,{tmplIds:ids})
        const accepted=ids.filter(id=>res[id]==='accept')
        if(!accepted.length)throw Error('未授权微信提醒，仍可在这里查看消息')
        const {code}=await invoke(wx.login,{timeout:8000})
        await api.call('subscribe',{code,accepted})
        wx.showToast({title:'已订阅下一次提醒',icon:'none'})
      })
    }
  }
}))
