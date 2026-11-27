const api = require('./api')
function message(error) {return error.message || error.errMsg || '操作失败，请重试'}
function screen(options={}) {
  const lifecycle = {
    data:{session:null, rows:[], error:'',busy:false,names:'',...options.data},
    onLoad(query) {this.query=query || {}; if(options.load) options.load.call(this,this.query)},
    onShow() {
      this.visible=true
      this.generation=(this.generation || 0)+1
      this.refresh()
      this.poll=setInterval(() => this.refresh(),6000)
    },
    onHide() {this.visible=false;clearInterval(this.poll); if(options.hide) options.hide.call(this)},
    onUnload() {this.onHide()},
    async refresh(force=false) {
      const gen=this.generation
      if(this.refreshing === gen && !force) return
      const epoch=this.epoch=(this.epoch || 0)+1
      this.refreshing=gen
      try {
        const s=await api.call('session')
        if (!this.visible || this.epoch!==epoch) return
        if (!s.paired) {wx.reLaunch({url:'/pages/welcome/index'});return}
        const old=this.data.session
        if(!force && old && old.room===s.room && old.version===s.version && old.me===s.me && !this.data.error) return
        let cursor='', rows=[]
        do {
          const page=await api.call('list',{cursor})
          rows=rows.concat(page.rows);cursor=page.cursor
        } while(cursor)
        if(!this.visible || this.epoch!==epoch) return
        const names=s.members.map(m=>m.name).join('　♥　')
        this.setData({session:s,rows,names,error:'',demo:api.isDemo(),...(options.derive ? options.derive.call(this,s,rows) : {})})
        if(options.updated) options.updated.call(this)
      } catch(e) {
        if(this.visible && this.epoch===epoch) this.setData({error:message(e)})
      } finally {if(this.epoch===epoch) this.refreshing=null}
    },
    async act(fn) {
      if(this.data.busy) return
      this.setData({busy:true,error:''})
      try {await fn(); if(this.visible) await this.refresh(true)}
      catch(e) {this.setData({error:message(e)})}
      finally {this.setData({busy:false})}
    },
    field(e){this.setData({[e.currentTarget.dataset.field]:e.detail.value})},
    retry(){this.refresh(true)},
    go(e){wx.navigateTo({url:'/pages/'+e.currentTarget.dataset.page+'/index'})}
  }
  return {...options.methods,...lifecycle}
}
module.exports={screen,message}
