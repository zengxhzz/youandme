const tabNav=require('./tab-nav')
const api = require('./api')
const {foregroundPoll} = require('./poll')
function message(error) {return error.message || error.errMsg || '操作失败，请重试'}
// Legacy rooms store relative labels as names in invitation order.
function viewerSession(session) {
  const members=session.members.map(member=>{
    const self=member.id===session.me
    const name=member.name
    if(name && name!=='我' && name!=='另一半') return member
    return {...member,name:self?'我':'另一半'}
  })
  if(members.length===2 && members[1].id===session.me) members.reverse()
  return {...session,members}
}
function screen(options={}) {
  const lifecycle = {
    data:{...(options.tabNav?tabNav.navData:{}),session:null, rows:[], error:'',busy:false,names:'',...options.data},
    ...(options.tabNav?{measureNav:tabNav.measureNav,onResize:tabNav.onResize}:{}),
    onLoad(query) {if(options.tabNav)this.measureNav(); this.query=query || {}; if(options.load) options.load.call(this,this.query)},
    onShow() {
      this.visible=true
      this.generation=(this.generation || 0)+1
      if(options.show)options.show.call(this)
      if (!this.poll) this.poll=foregroundPoll(() => this.refresh())
      this.poll.start()
    },
    onHide() {this.visible=false;if(this.poll)this.poll.stop(); if(options.hide) options.hide.call(this)},
    onUnload() {this.onHide()},
    async refresh(force=false) {
      const gen=this.generation
      if(this.refreshing === gen && !force) return 'idle'
      const epoch=this.epoch=(this.epoch || 0)+1
      this.refreshing=gen
      try {
        const session=await api.call('session')
        if (!this.visible || this.epoch!==epoch) return 'idle'
        if (!session.paired || (this.data.session && this.data.session.room!==session.room)) {wx.reLaunch({url:'/pages/welcome/index'});return 'stop'}
        const s=viewerSession(session)
        const old=this.data.session
        if(!force && old && old.room===s.room && old.version===s.version && old.seen===s.seen && JSON.stringify(old.templates)===JSON.stringify(s.templates) && old.anniversary===s.anniversary && old.me===s.me && !this.data.error) return 'idle'
        let cursor='', rows=[]
        do {
          const page=await api.call('list',{cursor,expectedRoom:s.room})
          rows=rows.concat(page.rows);cursor=page.cursor
        } while(cursor && this.visible && this.epoch===epoch)
        if(!this.visible || this.epoch!==epoch) return
        const names=s.members.map(m=>m.name).join('　♥　')
        this.setData({session:s,rows,names,error:'',demo:api.isDemo(),...(options.derive ? options.derive.call(this,s,rows) : {})})
        if(options.updated) options.updated.call(this)
        return 'changed'
      } catch(e) {
        if(this.visible && this.epoch===epoch) this.setData({error:message(e)})
        return 'error'
      } finally {if(this.epoch===epoch) this.refreshing=null}
    },
    async act(fn) {
      if(this.data.busy) return
      this.setData({busy:true,error:''})
      try {await fn(); if(this.visible) {await this.refresh(true); if(this.visible && this.poll)this.poll.start(false)}}
      catch(e) {this.setData({error:message(e)})}
      finally {this.setData({busy:false})}
    },
    field(e){this.setData({[e.currentTarget.dataset.field]:e.detail.value})},
    retry(){this.refresh(true)},
    async onPullDownRefresh(){try{await this.refresh(true)}finally{wx.stopPullDownRefresh()}},
    go(e){wx.navigateTo({url:'/pages/'+e.currentTarget.dataset.page+'/index'})}
  }
  return {...options.methods,...lifecycle}
}
module.exports={screen,message}
