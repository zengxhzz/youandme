const api=require('../../shared/api')
const {screen}=require('../../shared/screen')
Page(screen({
  data:{filter:'want'},
  derive(s,rows){return {wishes:this.filterRows(rows)}},
  methods:{
    filterRows(rows){
      const covers={'桂花拿铁':'/assets/latte.jpg','去江边看日落':'/assets/walk.jpg','一起逛花市':'/assets/flowers.jpg'}
      return rows.filter(r=>r.kind==='wish' && r.status===this.data.filter).sort((a,b)=>b.created-a.created)
        .map(w=>({...w,cover:api.isDemo() && Object.prototype.hasOwnProperty.call(covers,w.title)?covers[w.title]:''}))
    },
    filter(e){this.setData({filter:e.currentTarget.dataset.id});this.setData({wishes:this.filterRows(this.data.rows)})},
    view(e){wx.navigateTo({url:'/pages/wish/index?id='+e.currentTarget.dataset.id})}
  }
}))
