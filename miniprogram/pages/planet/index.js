const api=require('../../shared/api')
const {screen}=require('../../shared/screen')
const {layout,gesture,coast}=require('../../shared/orbit')
Page(screen({
  data:{side:'other',width:300,rotation:0,all:false,form:false,detail:null,title:'',note:''},
  derive(s,rows){return this.model(s,rows)},
  updated(){this.measure()},
  hide(){this.stop();this.touch=null},
  methods:{
    model(s,rows){
      const m=s.members.find(m=>this.data.side==='me'?m.id===s.me:m.id!==s.me)
      const likes=rows.filter(r=>r.kind==='like' && r.subject===m.id).sort((a,b)=>a.created-b.created)
      const avatar=api.isDemo()?(m.id==='demo_a'?'/assets/her.jpg':'/assets/him.jpg'):''
      return {subject:m,initial:m.name.slice(0,1),avatar,likes,...layout(this.data.width,likes,this.data.rotation)}
    },
    measure(){
      const q=wx.createSelectorQuery().in(this)
      q.select('.sky').boundingClientRect()
      q.selectViewport().scrollOffset()
      q.exec(([box,scroll])=>{
        if(!box || !this.visible)return
        this.origin={x:box.left+box.width/2+(scroll.scrollLeft||0),y:box.top+box.height/2+(scroll.scrollTop||0)}
        this.setData({width:box.width,...layout(box.width,this.data.likes || [],this.data.rotation)})
      })
    },
    onResize(){this.measure()},
    stop(){if(this.cancel){this.cancel();this.cancel=null}},
    rotate(step){
      const rotation=this.data.rotation+step
      const {nodes,dots}=layout(this.data.width,this.data.likes || [],rotation)
      this.setData({rotation,nodes,dots})
    },
    point(t){return {x:t.pageX-this.origin.x,y:t.pageY-this.origin.y}},
    start(e){
      this.stop()
      if(!this.origin || e.touches.length!==1)return
      this.touch=gesture(this.point(e.touches[0]),e.timeStamp)
      this.speed=0
      this.tapped=e.target.dataset.id || ''
      this.lastMove=e.timeStamp
    },
    move(e){
      if(!this.touch)return
      if(e.touches.length!==1){this.touch=null;return}
      const step=this.touch.move(this.point(e.touches[0]),e.timeStamp)
      if(step){this.rotate(step);this.speed=this.touch.velocity}
      this.lastMove=e.timeStamp
    },
    end(e){
      if(!this.touch)return
      const t=this.touch;this.touch=null
      if(e.changedTouches && e.changedTouches.length){
        const delta=t.move(this.point(e.changedTouches[0]),e.timeStamp)
        if(delta)this.rotate(delta)
      }
      if(t.dragged){
        if(e.timeStamp-this.lastMove<90)this.cancel=coast(this.speed || t.velocity,step=>this.rotate(step))
      } else if(this.tapped) this.openId(this.tapped)
      this.speed=0
    },
    cancelTouch(){this.touch=null;this.stop()},
    side(e){this.stop();this.setData({side:e.currentTarget.dataset.side,form:false,detail:null});if(this.data.session)this.setData(this.model(this.data.session,this.data.rows))},
    list(){this.setData({all:!this.data.all})},
    openId(id){this.setData({detail:this.data.likes.find(l=>l.id===id) || null,form:false})},
    open(e){this.openId(e.currentTarget.dataset.id)},
    close(){this.setData({detail:null,form:false})},
    form(){this.request=api.token();this.setData({form:true,detail:null,title:'',note:''})},
    save(){this.act(async()=>{await api.call('like',{subject:this.data.subject.id,title:this.data.title,note:this.data.note,request:this.request});this.close()})},
    wish(){this.act(async()=>{const id=this.data.detail.id;await api.call('wishFrom',{id,request:'source_'+id});this.close();wx.showToast({title:'已加入心愿'})})}
  }
}))
