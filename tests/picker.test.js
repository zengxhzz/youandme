const test=require('node:test'),assert=require('node:assert/strict')
function picker(call,saved=[],query={}){
  let def,sent,back=0
  require('../miniprogram/shared/api').call=call
  global.Page=p=>{def=p}
  global.wx={
    navigateBack(){back++},
    createMapContext(){assert.fail('Selecting a search result must not call a location API')}
  }
  const path=require.resolve('../miniprogram/pages/place/index')
  delete require.cache[path]
  require(path)
  const page={...def,data:{...def.data},setData(v,done){Object.assign(this.data,v);done?.()},
    getOpenerEventChannel(){return {emit:(name,v)=>{sent=[name,v]},on(name,load){
      if(name==='savedPlaces')load(saved)
    }}}}
  page.onLoad(query)
  return {page,result:()=>sent,backs:()=>back}
}
const input=value=>({detail:{value}})
const point={latitude:30.59,longitude:114.31}

test('tapping a map label autofills an editable name with no request or navigation',async()=>{
  const {page,result,backs}=picker(async()=>assert.fail('A labeled place needs no network'))
  await page.mark({detail:{...point,name:'江边步道'}})
  assert.equal(page.data.name,'江边步道')
  const [marker]=page.data.markers
  assert.equal(marker.width,marker.height)
  assert.deepEqual(marker.anchor,{x:0.5,y:60/64})
  assert.equal(page.data.mapRevision,0)
  assert.equal(page.data.scale,14)
  assert.equal(result(),undefined)
  assert.equal(backs(),0)
  page.name(input('我们的散步路'));page.confirm();page.onUnload()
  assert.deepEqual(result(),['choose',{name:'我们的散步路',...point}])
  assert.equal(backs(),1)
})

test('search picks and centers the existing map without saving until the user confirms',async()=>{
  const location={id:'landmark',name:'乐山大佛',address:'四川省乐山市',latitude:29.55,longitude:103.77}
  let providerCalls=0
  const {page,result,backs}=picker(async(action,data)=>{
    providerCalls++
    assert.equal(action,'mapSearch')
    assert.deepEqual(data,{keyword:'乐山'})
    return {available:true,results:[location]}
  })
  page.queryInput(input('乐山'))
  await page.search()
  assert.deepEqual(page.data.results,[location])
  const firstResult={currentTarget:{dataset:{index:0}}}
  page.pickResult(firstResult)
  assert.equal(page.data.name,'乐山大佛')
  assert.deepEqual(page.data.markers.map(({latitude,longitude})=>({latitude,longitude})),[{latitude:29.55,longitude:103.77}])
  assert.equal(page.data.latitude,location.latitude)
  assert.equal(page.data.longitude,location.longitude)
  assert.equal(page.data.mapRevision,1)
  await page.mark({detail:{...point,name:'手动选择'}})
  assert.equal(page.data.latitude,location.latitude)
  assert.equal(page.data.longitude,location.longitude)
  assert.equal(page.data.mapRevision,1)
  assert.deepEqual(page.data.point,point)
  await page.search()
  assert.equal(providerCalls,1)
  page.pickResult(firstResult)
  assert.equal(page.data.latitude,location.latitude)
  assert.equal(page.data.longitude,location.longitude)
  assert.equal(page.data.scale,16)
  assert.equal(page.data.mapRevision,2)
  assert.equal(backs(),0)
  assert.equal(result(),undefined)
  page.name(input('乐山之行'));page.confirm()
  assert.deepEqual(result(),['choose',{name:'乐山之行',latitude:29.55,longitude:103.77}])
  assert.equal(backs(),1)
})

test('a wish opens saved places on the same map and selecting one needs no lookup',()=>{
  const saved=[{id:'river',name:'江边步道',...point}]
  const {page,result,backs}=picker(()=>assert.fail('An existing place needs no network'),saved,{saved:'1'})
  assert.deepEqual(page.data.results,saved)
  page.pickResult({currentTarget:{dataset:{index:0}}})
  assert.equal(page.data.latitude,point.latitude)
  assert.deepEqual(page.data.point,point)
  assert.equal(page.data.name,saved[0].name)
  assert.equal(backs(),0)
  page.confirm()
  assert.deepEqual(result(),['choose',{name:saved[0].name,...point}])
})

test('a reverse lookup keeps the tapped coordinates and cannot overwrite a newer pin or typed alias',async()=>{
  const responses=[]
  const {page}=picker((action,data)=>{
    assert.equal(action,'mapResolve')
    assert.ok(Number.isFinite(data.latitude))
    return new Promise(resolve=>responses.push(resolve))
  })
  const first=page.mark({detail:point})
  const second=page.mark({detail:{latitude:31,longitude:120}})
  responses[0]({available:true,name:'上一处'})
  await first
  assert.equal(page.data.name,'')
  responses[1]({available:true,name:'老街'})
  await second
  assert.equal(page.data.name,'老街')
  assert.deepEqual(page.data.point,{latitude:31,longitude:120})
  const third=page.mark({detail:point})
  page.name(input('我自己取的名字'))
  responses[2]({available:true,name:'网络回填'})
  await third
  assert.equal(page.data.name,'我自己取的名字')
})

test('when the map provider is unavailable, saved names are searchable and manual pins remain editable',async()=>{
  const {page,result}=picker(async()=>({available:false}),[{id:'river',name:'江边步道',...point}])
  page.queryInput(input('步道'))
  await page.search()
  assert.equal(page.data.results[0].name,'江边步道')
  await page.mark({detail:{latitude:0,longitude:0}})
  assert.match(page.data.nameHint,/填写/)
  page.name(input('零点'))
  page.confirm()
  assert.deepEqual(result(),['choose',{name:'零点',latitude:0,longitude:0}])
})

test('when the provider hits its daily quota, manual pins and saved search results still work',async()=>{
  const {page}=picker(async()=>({available:false,reason:'quota'}),[{id:'river',name:'江边步道',...point}])
  page.queryInput(input('步道'))
  await page.search()
  assert.equal(page.data.results[0].name,'江边步道')
  assert.match(page.data.searchHint,/额度/)
  await page.mark({detail:{latitude:0,longitude:0}})
  assert.match(page.data.nameHint,/额度/)
  assert.deepEqual(page.data.point,{latitude:0,longitude:0})
})

test('unloading the picker is safe if hot reload has not restored the opener channel',()=>{
  const {page}=picker(async()=>assert.fail('Unloading needs no network'))
  delete page.channel
  assert.doesNotThrow(()=>page.onUnload())
})

test('the footprints picker returns the tapped save action and keyboard confirmation does not save',async()=>{
  for(const intent of ['want','visit']){
    const {page,result,backs}=picker(async()=>assert.fail('A labeled place needs no network'),[],{source:'footprints'})
    await page.mark({detail:{...point,name:'江边步道'}})
    assert.equal(page.data.footprintActions,true)
    page.confirm({detail:{value:'江边步道'}})
    assert.equal(result(),undefined)
    const button={currentTarget:{dataset:{intent}}}
    page.confirm(button)
    page.confirm(button)
    assert.deepEqual(result(),['choose',{name:'江边步道',...point,intent}])
    assert.equal(backs(),1)
  }
})
