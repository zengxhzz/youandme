const {screen}=require('../../shared/screen')
const {calendar,localDay,shiftMonth}=require('../../shared/history')
Page(screen({
  data:{day:'',week:['一','二','三','四','五','六','日']},
  load(){this.setData({day:localDay()})},
  derive(s,rows){return calendar(this.data.day,rows)},
  methods:{
    setDay(day){if(day)this.setData({day,...calendar(day,this.data.rows)})},
    select(e){this.setDay(e.currentTarget.dataset.date)},
    shift(e){this.setDay(shiftMonth(this.data.day,Number(e.currentTarget.dataset.step)))},
    view(e){const {kind,id}=e.currentTarget.dataset;wx.navigateTo({url:'/pages/'+(kind==='memory'?'memory':'wish')+'/index?id='+id})}
  }
}))
