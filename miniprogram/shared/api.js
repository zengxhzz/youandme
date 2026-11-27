const settings = require('../settings')
const {memoryStore} = require('../demo/store')
const {makeService,commands} = require('../demo/commands')
const key = 'youandme.demo.v1'
let demoUser = '', initialized = false
const token = () => Date.now().toString(36) + Math.random().toString(36).slice(2,11)
const demo = makeService(memoryStore(() => wx.getStorageSync(key) || {}, d => wx.setStorageSync(key,d)), {
  now:Date.now,id:token,code:() => String(Math.floor(100000 + Math.random()*900000))
},commands)
function canDemo() { return wx.getAccountInfoSync().miniProgram.envVersion === 'develop' }
const {localDay}=require('./history')
async function samples(call) {
  const a='demo_a', b='demo_b'
  const day=localDay(), prior=new Date()
  prior.setDate(prior.getDate()-40)
  for(const [id,file] of [['latte','latte'],['flowers','flowers'],['walk','walk'],['sunset','sunset']]){
    await call(a,'assetRegister',{id,file:'/assets/'+file+'.jpg',ext:'jpg'})
  }
  const river={name:'江边步道',latitude:30.5808,longitude:114.3015}
  const first=await call(a,'visit',{place:river,date:localDay(prior),photos:['walk'],text:'沿着江边慢慢走。',request:'river-earlier'})
  const last=await call(b,'visit',{place:river,date:day,photos:['sunset'],text:'回去的那碗面也好吃。',request:'river-latest'})
  await call(a,'memoryNote',{id:last.id,text:'还好赶上了晚霞。',request:'river-note'})
  await call(b,'memoryNote',{id:first.id,text:'下回还来。',request:'early-note'})
  await call(b,'savePlace',{place:{name:'花市',latitude:30.567,longitude:114.283},request:'flower-market'})
  for(const [i,title] of ['去江边看日落','一起逛花市'].entries()){
    await call(a,'wish',{title,mode:'note',request:'sample-wish'+i})
  }
}
async function enterDemo() {
  if (!canDemo()) throw Error('演示仅在开发版开放')
  demoUser = 'demo_a'
  try {
    if (!(await demo(demoUser,'session')).paired) {
      const {code} = await demo(demoUser,'invite',{name:'小满'})
      await demo('demo_b','join',{code,name:'阿川'})
      await demo('demo_b','assetRegister',{id:'sunset',file:'/assets/sunset.jpg',ext:'jpg'})
      await demo('demo_b','post',{text:'今天的晚霞，分你一半。',photos:['sunset'],request:'welcome'})
      for(const [i,title] of ['微糖','旧书店','看晚霞','靠窗坐','手冲','雨天散步','悬疑电影','桂花拿铁'].entries()){
        await demo(i%2?'demo_a':'demo_b','like',{subject:'demo_b',title,note:'下次一起试试',request:'like'+i})
      }
    }
    if(!wx.getStorageSync(key+'.samples2')){
      await samples(demo)
      wx.setStorageSync(key+'.samples2',true)
    }
  } catch (e) {demoUser='';throw e}
}
async function call(action,data={}) {
  if (demoUser && canDemo()) {
    if(action==='upload'){
      const id=token(), fs=wx.getFileSystemManager(), path=wx.env.USER_DATA_PATH+'/demo-'+id
      fs.writeFileSync(path,data.base64,'base64')
      return demo(demoUser,'assetRegister',{id,file:path,ext:'jpg'})
    }
    return demo(demoUser,action==='photo'?'assetInfo':action,data)
  }
  if (!settings.cloudEnv) throw Error('尚未配置本项目的云环境')
  if (!initialized) {wx.cloud.init({env:settings.cloudEnv}); initialized=true}
  const res = await wx.cloud.callFunction({name:'together',data:{action,data}})
  if (!res.result || !res.result.ok) throw Error(res.result && res.result.message || '云端连接失败')
  return res.result.data
}
module.exports = {call,token,canDemo,enterDemo,isDemo:() => !!demoUser,
  switchDemo() {if(demoUser) demoUser=demoUser === 'demo_a' ? 'demo_b' : 'demo_a'}}
