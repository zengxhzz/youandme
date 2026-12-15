const {screen}=require('../../shared/screen')
const {together}=require('../../shared/together')
const messages=require('../../shared/messages')
const api=require('../../shared/api')
Page(screen({
  data:{replyId:'',replyText:'',homeControls:true},
  tabNav:true,
  show(){if(this.data.session)this.setData({days:together(this.data.session).days});if(messages.pending())this.refresh(true)},
  derive(s,rows){
    const name=id=>s.members.find(m=>m.id===id).name
    const posts=rows.filter(r=>r.kind==='post').sort((a,b)=>b.created-a.created).map(p=>({...p,
      name:name(p.author),time:new Date(p.created).toLocaleDateString(),
      replies:rows.filter(r=>r.kind==='reply' && r.parent===p.id).sort((a,b)=>a.created-b.created).map(r=>({...r,name:name(r.author)}))}))
    const members=s.members.map(m=>({...m,initial:m.name.slice(0,1),pic:api.isDemo()?(m.id==='demo_a'?'/assets/her.jpg':'/assets/him.jpg'):''}))
    return {posts,members,unread:messages.inbox(s,rows).unread,days:together(s).days}
  },
  updated(){
    const id=messages.consume(this.data.session.room)
    if(id){
      wx.nextTick(()=>wx.pageScrollTo({selector:'#post-'+id,offsetTop:-this.data.navTop-this.data.navHeight-8,duration:200}))
    }
  },
  methods:{
    switchUser(){api.switchDemo();this.setData({replyId:'',replyText:''});this.refresh(true)},
    avatar(e){this.act(async()=>{
      const [photo]=await require('../../shared/media').upload([e.detail.avatarUrl])
      await api.call('avatar',{photo,request:api.token()})
    })},
    reply(e){this.setData({replyId:e.currentTarget.dataset.id,replyText:''});this.replyKey=api.token()},
    send(){this.act(async()=>{await api.call('reply',{id:this.data.replyId,text:this.data.replyText,request:this.replyKey});this.setData({replyId:'',replyText:''})})},
    wish(e){
      const id=e.currentTarget.dataset.id
      this.act(async()=>{await api.call('wishFrom',{id,request:'source_'+id});wx.showToast({title:'已加入心愿'})})
    }
  }
}))
