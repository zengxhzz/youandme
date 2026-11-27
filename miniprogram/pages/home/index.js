const {screen}=require('../../shared/screen')
const api=require('../../shared/api')
Page(screen({
  data:{replyId:'',replyText:''},
  derive(s,rows){
    const name=id=>s.members.find(m=>m.id===id).name
    const posts=rows.filter(r=>r.kind==='post').sort((a,b)=>b.created-a.created).map(p=>({...p,
      name:name(p.author),time:new Date(p.created).toLocaleDateString(),
      replies:rows.filter(r=>r.kind==='reply' && r.parent===p.id).sort((a,b)=>a.created-b.created).map(r=>({...r,name:name(r.author)}))}))
    const members=s.members.map(m=>({...m,initial:m.name.slice(0,1),pic:api.isDemo()?(m.id==='demo_a'?'/assets/her.jpg':'/assets/him.jpg'):''}))
    return {posts,members,days:Math.max(1,Math.floor((Date.now()-s.since)/86400000)+1)}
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
