const {screen}=require('../../shared/screen')
const api=require('../../shared/api')
Page(screen({derive(s){return {days:Math.max(1,Math.floor((Date.now()-s.since)/86400000)+1),members:s.members.map(m=>({...m,initial:m.name.slice(0,1),pic:api.isDemo()?(m.id==='demo_a'?'/assets/her.jpg':'/assets/him.jpg'):''}))}},methods:{switchUser(){api.switchDemo();this.refresh(true)}}}))
