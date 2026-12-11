const test=require('node:test'),assert=require('node:assert/strict')
const {fixture}=require('./helpers.cjs')
test('page handlers link a preference, scheduled wish, map visit and calendar detail across two sessions',async()=>{
  const {call,pair}=fixture()
  await pair('a','b')
  let who='a', route='', navTitle
  const savedPoint={name:'步道',latitude:30.57,longitude:114.30}
  global.wx={getStorageSync(){},setStorageSync(){},showToast(){},
    setNavigationBarTitle({title}){navTitle=title},
    navigateTo({url,events,success}){
      route=url
      if(!events)return
      assert.equal(url,'/pages/place/index?lat=30.57&lng=114.3&saved=1')
      success({eventChannel:{emit(event,places){
        assert.equal(event,'savedPlaces')
        assert.deepEqual(places.map(({id,...point})=>point),[savedPoint])
      }}})
      events.choose(savedPoint)
    },
    createSelectorQuery(){return {in(){return this},select(){return this},boundingClientRect(){return this},selectViewport(){return this},scrollOffset(){return this},exec(){}}}}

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
  const loc=await call('a','savePlace',{place:savedPoint,request:'spot'})
  const planet=await page('planet')
  planet.form();planet.setData({title:'雨天散步',note:'带伞'});planet.save();await settle(planet)
  planet.openId(planet.data.likes[0].id);planet.wish();await settle(planet)
  who='b'
  const list=await page('wishes')
  const id=list.data.wishes[0].id
  assert.equal(list.data.wishes[0].summary,'')
  assert.equal(list.data.wishes[0].photoId,'')
  list.view({currentTarget:{dataset:{id}}})
  assert.equal(route,'/pages/wish/index?id='+id)
  list.go({currentTarget:{dataset:{page:'wish'}}})
  assert.equal(route,'/pages/wish/index')
  const plan=await page('wish',{id})
  plan.edit()
  assert.equal(navTitle,'约好计划')
  await plan.pick()
  assert.deepEqual(plan.data.place,{id:loc.id,name:savedPoint.name})
  plan.setData({date:'2026-11-28'});plan.plan();await settle(plan)
  assert.equal(navTitle,'心愿')
  plan.edit()
  assert.equal(navTitle,'修改约定')
  plan.clearDate();plan.clearPlace()
  assert.equal(plan.data.date,'')
  assert.equal(plan.data.place,null)
  plan.cancel()
  assert.equal(plan.data.wish.date,'2026-11-28')
  assert.equal(plan.data.wish.place,loc.id);assert.equal(plan.data.wish.status,'planned')
  await list.refresh(true)
  assert.equal(list.data.wishes.length,0)
  list.filter({currentTarget:{dataset:{id:'planned'}}})
  assert.equal(list.data.activeTab.label,'已约好')
  assert.match(list.data.wishes[0].summary,/(^|年)11月28日 · 步道$/)
  plan.memory();assert.equal(route,'/pages/memory/index?wish='+id)
  const visit=await page('memory',{wish:id})
  assert.equal(navTitle,'写回忆')
  visit.setData({date:'2026-11-29',text:'还好带了伞。'});visit.save();await settle(visit)
  const memory=visit.data.id
  await call('b','assetRegister',{id:'visit-photo',file:'private',ext:'jpg'})
  await call('b','memoryNote',{id:memory,text:'还好带了伞。',photos:['visit-photo'],request:'attach-visit-photo'})
  who='a'
  await list.refresh(true)
  assert.equal(list.data.wishes.length,0)
  list.filter({currentTarget:{dataset:{id:'done'}}})
  assert.equal(list.data.activeTab.label,'做过')
  assert.match(list.data.wishes[0].summary,/(^|年)11月29日 · 步道$/)
  assert.equal(list.data.wishes[0].photoId,'visit-photo')
  assert.equal(list.data.wishes[0].cover,'')
  const map=await page('map')
  assert.equal(map.data.places[0].visits[0].id,memory)
  route=''
  map.pickMarker({detail:{markerId:map.data.markers[0].id}})
  assert.equal(route,'')
  assert.equal(map.data.current.id,loc.id)
  map.open()
  assert.equal(route,'/pages/memory/index?place='+loc.id)
  const mapDetail=await page('memory',{place:loc.id})
  assert.equal(mapDetail.data.visits[0].id,memory)
  const cal=await page('calendar')
  cal.setDay('2026-11-29')
  assert.equal(cal.data.entries[0].id,memory)
  cal.view({currentTarget:{dataset:{id:memory,kind:'memory'}}})
  assert.equal(route,'/pages/memory/index?id='+memory)
  const detail=await page('memory',{id:memory})
  assert.equal(detail.data.visits[0].comments.find(m=>m.id==='b').text,'还好带了伞。')
})

test('map routes known places straight to recording and saves a new place only with its first visit',async()=>{
  const {call,pair}=fixture()
  await pair()
  const api=require('../miniprogram/shared/api')
  api.call=(action,data)=>call('a',action,data)
  let route, incoming, pickerRoute
  let intent='visit'
  let picked={name:'湖边',latitude:31.22,longitude:121.46}
  global.wx={getStorageSync(){},setStorageSync(){},showToast(){},pageScrollTo(){},navigateBack(){},navigateTo(options){
    route=options.url
    if(route.startsWith('/pages/place/')){
      pickerRoute=route
      if(picked)options.events.choose({...picked,intent})
      else options.events.dismiss()
    }
    if(options.success)options.success({eventChannel:{emit(name,value){
      if(name==='savedPlaces')return
      assert.equal(name,'place')
      incoming=value
    }}})
  }}
  async function page(name,query={}){
    let definition
    global.Page=value=>{definition=value}
    const path=require.resolve('../miniprogram/pages/'+name+'/index')
    delete require.cache[path]
    require(path)
    const instance={...definition,visible:true,generation:1,data:{...definition.data},
      setData(value){Object.assign(this.data,value)},
      getOpenerEventChannel(){return {on(event,fn){if(event==='place' && incoming)fn(incoming)}}}}
    instance.onLoad(query)
    await instance.refresh(true)
    return instance
  }
  const existing=await call('a','savePlace',{place:{name:'旧书店',latitude:30.51,longitude:114.30},request:'bookshop'})
  const map=await page('map')
  map.record({currentTarget:{dataset:{id:existing.id}}})
  assert.equal(route,'/pages/memory/index?place='+existing.id+'&record=1')
  assert.equal((await page('memory',{place:existing.id,record:'1'})).data.mode,'visit')

  await map.add()
  assert.match(pickerRoute,/^\/pages\/place\/index\?.*\bsource=footprints\b/)
  assert.equal(route,'/pages/memory/index?record=1')
  assert.deepEqual(incoming,picked)
  assert.equal((await call('a','list')).rows.filter(row=>row.kind==='place').length,1)
  const memory=await page('memory',{record:'1'})
  memory.setData({text:'下次再来'})
  await memory.save()
  assert.equal(memory.data.error,'')
  const rows=(await call('b','list')).rows
  const newPlace=rows.find(row=>row.name==='湖边')
  assert.equal(rows.find(row=>row.kind==='memory').place,newPlace.id)
  await map.refresh(true)
  assert.equal(map.data.markers.length,2)
  for(const marker of map.data.markers){
    assert.equal(marker.width,marker.height)
    assert.deepEqual(marker.anchor,{x:0.5,y:60/64})
  }
  map.filter({currentTarget:{dataset:{filter:'visited'}}})
  map.filter({currentTarget:{dataset:{filter:'visited'}}})
  assert.deepEqual(map.data.places.map(place=>place.name),['湖边'])
  assert.deepEqual(map.data.markers.map(marker=>marker.iconPath),['/assets/atlas-visited.png'])
  map.filter({currentTarget:{dataset:{filter:'wanted'}}})
  assert.deepEqual(map.data.places.map(place=>place.name),['旧书店'])
  assert.deepEqual(map.data.markers.map(marker=>marker.iconPath),['/assets/atlas-wanted.png'])
  route=''
  map.selectPlace({currentTarget:{dataset:{id:existing.id}}})
  assert.equal(map.data.camera.latitude,30.51)
  assert.equal(map.data.camera.longitude,114.30)
  assert.equal(route,'')
  assert.equal(map.data.listOpen,true)
  map.open()
  assert.equal(route,'/pages/memory/index?place='+existing.id)

  picked=null
  await map.add()
  assert.equal(map.data.error,'')
  assert.equal((await call('a','list')).rows.filter(row=>row.kind==='place').length,2)
  picked={name:'花市',latitude:30.56,longitude:114.29}
  intent='want'
  await map.add()
  assert.ok(map.data.places.some(place=>place.name==='花市' && !place.visited))
  assert.equal(map.data.current.name,'花市')
  assert.equal(map.data.listOpen,true)
})
