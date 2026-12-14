const test=require('node:test')
const assert=require('node:assert/strict')
const {fixture}=require('./helpers.cjs')
const api=require('../miniprogram/shared/api')
let home
global.Page=p=>{home=p}
require('../miniprogram/pages/home/index')

test('home labels, avatar positions and authors follow each viewer in an existing pair',async()=>{
  const {call}=fixture()
  const {code}=await call('a','invite')
  await call('b','join',{code})
  const post=await call('a','post',{text:'晚霞',request:'post1'})
  await call('b','reply',{id:post.id,text:'好看',request:'reply1'})
  const page={...home,visible:true,generation:1,data:{...home.data},setData(v){Object.assign(this.data,v)}}
  for(const me of ['a','b','a']){
    api.call=(action,p)=>call(me,action,p)
    assert.equal(await page.refresh(),'changed')
    const {members,posts}=page.data
    assert.deepEqual(members.map(m=>[m.id,m.name,m.initial]),[[me,'我','我'],[me==='a'?'b':'a','另一半','另']])
    assert.equal(posts[0].name,me==='a'?'我':'另一半')
    assert.equal(posts[0].replies[0].name,me==='b'?'我':'另一半')
  }
})

test('custom names stay attached to their owners when the invited member opens home',async()=>{
  const {call}=fixture()
  const {code}=await call('a','invite',{name:'小满'})
  await call('b','join',{code,name:'阿川'})
  api.call=(action,p)=>call('b',action,p)
  const page={...home,visible:true,generation:1,data:{...home.data},setData(v){Object.assign(this.data,v)}}
  assert.equal(await page.refresh(),'changed')
  assert.deepEqual(page.data.members.map(m=>[m.id,m.name]),[['b','阿川'],['a','小满']])
})

test('home wordmark stays centered and clears the menu on resize',()=>{
  const page={...home,data:{...home.data},setData(v){Object.assign(this.data,v)}}
  for(const width of [390,320,375]){
    const menu={top:48,height:32,left:width-96}
    global.wx={getWindowInfo:()=>({windowWidth:width,statusBarHeight:42}),getMenuButtonBoundingClientRect:()=>menu}
    page.onResize()
    assert.equal(page.data.navTop+page.data.navHeight/2,menu.top+menu.height/2)
    assert.ok(page.data.logoWidth>0 && width/2+page.data.logoWidth/2<=menu.left-10)
  }
  global.wx={}
  page.onLoad({})
  assert.equal(page.data.navHeight,44)
  assert.equal(page.data.logoWidth,108)
})
