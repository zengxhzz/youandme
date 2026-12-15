const {screen}=require('../../shared/screen')
const api=require('../../shared/api')
const {chinaDay,together}=require('../../shared/together')
Page(screen({
  data:{name:'',path:'',dirty:false,today:chinaDay()},
  derive(s){
    const me=s.members.find(m=>m.id===s.me)
    const name=['我','另一半'].includes(me.name)?'':me.name
    return {me,today:chinaDay(),...together(s),...this.data.dirty?{}:{name}}
  },
  methods:{
    unpair(){
      if(this.data.busy || this.confirming || !this.data.session?.paired)return
      const room=this.data.session.room
      this.confirming=true
      wx.showModal({
        title:'确定解除关系？',
        content:'你们都会退出当前空间。原有记录和照片会保留，但双方都无法再查看。重新配对也会从空白空间开始。',
        confirmText:'解除关系',confirmColor:'#ac473b',cancelText:'取消',
        success:({confirm})=>{
          if(confirm && this.visible)return this.act(async()=>{
            await api.call('unpair',{room})
            this.onHide()
            wx.reLaunch({url:'/pages/welcome/index'})
          })
        },
        complete:()=>{this.confirming=false}
      })
    },
    rename(e){if(e.detail.value===this.data.name)return;this.setData({name:e.detail.value,dirty:true})},
    pick(e){if(e.detail.avatarUrl)this.setData({path:e.detail.avatarUrl,dirty:true})},
    save(){
      return this.act(async()=>{
        const {name,path}=this.data
        const trimmed=name.trim()
        if(!trimmed && !path)throw Error('请填写昵称')
        const [photo]=path?await require('../../shared/media').upload([path]):[]
        await api.call(trimmed?'profile':'avatar',{name:trimmed,photo,request:api.token()})
        this.setData({dirty:false,path:''})
        wx.showToast({title:'资料已保存'})
      })
    },
    dateChanged(e){
      const date=e.detail.value,previous=this.data.session.anniversary || ''
      if(date===previous)return
      wx.showModal({title:'修改在一起的日期',content:'你们两个人都会从 '+date+' 开始计算天数。',confirmText:'确认修改',
        success:({confirm})=>{if(confirm)this.act(async()=>{
          try{await api.call('anniversary',{date,previous,request:api.token()})}
          catch(err){await this.refresh(true);throw err}
          wx.showToast({title:'纪念日已更新'})
        })}})
    }
  }
}))
