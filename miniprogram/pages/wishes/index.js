const api=require('../../shared/api')
const {screen}=require('../../shared/screen')
Page(screen({
  data:{filter:'want'},
  derive(s,rows){return {wishes:this.filterRows(rows)}},
  methods:{
    filterRows(rows){
      const covers=['/assets/latte.jpg','/assets/walk.jpg','/assets/flowers.jpg']
      return rows.filter(r=>r.kind==='wish' && r.status===this.data.filter).sort((a,b)=>b.created-a.created)
        .map((w,i)=>({...w,cover:covers[i%covers.length]}))
    },
    filter(e){this.setData({filter:e.currentTarget.dataset.id});this.setData({wishes:this.filterRows(this.data.rows)})},
    view(e){wx.navigateTo({url:'/pages/wish/index?id='+e.currentTarget.dataset.id})}
  }
}))
