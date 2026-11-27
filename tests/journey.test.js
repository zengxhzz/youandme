const test=require('node:test'),assert=require('node:assert/strict')
const {fixture}=require('./helpers.cjs')
test('page handlers link a preference, scheduled wish, map visit and calendar detail across two sessions',async()=>{
  const {call,pair}=fixture()
  await pair('a','b')
  let who='a', route=''
  global.wx={getStorageSync(){},showToast(){},navigateTo({url}){route=url},createSelectorQuery(){return {in(){return this},select(){return this},boundingClientRect(){return this},selectViewport(){return this},scrollOffset(){return this},exec(){}}}}
  const api=require('../miniprogram/shared/api')
  api.call=(action,data)=>call(who,action,data)
  async function page(name,query={}) {
    let def
    global.Page=p=>{def=p}
    const path=require.resolve('../miniprogram/pages/'+name+'/index')
    delete require.cache[path];require(path)
    const p={...def,visible:true,generation:1,data:{...def.data},setData(obj){Object.assign(this.data,obj)}}
    p.onLoad(query);await p.refresh(true)
    assert.equal(p.data.error,'')
    return p
  }
  async function settle(p){while(p.data.busy)await new Promise(resolve=>setImmediate(resolve));assert.equal(p.data.error,'')}
  const loc=await call('a','savePlace',{place:{name:'步道',latitude:30.57,longitude:114.30},request:'spot'})
  const planet=await page('planet')
  planet.form();planet.setData({title:'雨天散步',note:'带伞'});planet.save();await settle(planet)
  planet.openId(planet.data.likes[0].id);planet.wish();await settle(planet)
  who='b'
  const list=await page('wishes')
  const id=list.data.wishes[0].id
  const plan=await page('wish',{id})
  plan.edit();plan.saved({detail:{value:0}});plan.setData({date:'2026-11-28'});plan.plan();await settle(plan)
  assert.equal(plan.data.wish.place,loc.id);assert.equal(plan.data.wish.status,'planned')
  plan.memory();assert.equal(route,'/pages/memory/index?wish='+id)
  const visit=await page('memory',{wish:id})
  visit.setData({date:'2026-11-28',text:'还好带了伞。'});visit.save();await settle(visit)
  const memory=visit.data.id
  who='a'
  const map=await page('map')
  assert.equal(map.data.current.visits[0].id,memory)
  const cal=await page('calendar')
  cal.setDay('2026-11-28')
  assert.equal(cal.data.entries[0].id,memory)
  cal.view({currentTarget:{dataset:{id:memory,kind:'memory'}}})
  assert.equal(route,'/pages/memory/index?id='+memory)
  const detail=await page('memory',{id:memory})
  assert.equal(detail.data.visits[0].comments.find(m=>m.id==='b').text,'还好带了伞。')
})
