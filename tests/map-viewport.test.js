const test=require('node:test')
const assert=require('node:assert/strict')
const {mapSize,overview,inView,nameInView}=require('../miniprogram/shared/map-viewport')

const river={kind:'place',id:'river',name:'江边步道',latitude:30.58,longitude:114.30,created:2}
const shop={kind:'place',id:'shop',name:'旧书店',latitude:30.61,longitude:114.34,created:1}
const remote={latitude:39.92,longitude:116.38,scale:15}

test('the overview fits local pins on a narrow screen and centers on the latest when far apart',()=>{
  const size=mapSize({windowWidth:320,windowHeight:570})
  const local=overview([river,shop],size)
  assert.ok(nameInView(river,local,size) && nameInView(shop,local,size))
  assert.deepEqual(overview([river,{...remote}],size),{latitude:river.latitude,longitude:river.longitude,scale:15})
  const dateline=[{latitude:20,longitude:179.99},{latitude:20,longitude:-179.99}]
  const fitted=overview(dateline,size)
  assert.ok(dateline.every(place=>inView(place,fitted,size)))
})

test('the map recovers from cached and dragged-off views and keeps selection and labels tied to places',async t=>{
  let definition,stored,route,readScale
  global.Page=page=>{definition=page}
  global.wx={getStorageSync:()=>remote,setStorageSync:(key,view)=>{stored={key,view}},
    navigateTo({url}){route=url},createMapContext(id){
      assert.equal(id,'atlas-'+page.data.mapFrame.revision)
      return {getCenterLocation({success}){success(remote)},getScale({success}){readScale=success},
        moveToLocation({latitude,longitude,success}){assert.ok(Number.isFinite(latitude+longitude));success()}}
    },createSelectorQuery(){return {
      in(){return this},select(id){assert.equal(id,'#atlas-content');return this},
      boundingClientRect(callback){callback({height:230});return this},exec(){}
    }}}
  require('../miniprogram/pages/map/index')
  const page={...definition,visible:true,data:{...definition.data},setData(update){Object.assign(this.data,update)}}
  page.onLoad({})
  page.onReady()
  const scope={room:'pair',me:'member',paired:true,members:[]}
  const visit={kind:'memory',place:river.id,created:4,date:'2026-12-11',photos:['example-photo']}
  const rows=[river,shop,visit]
  require('../miniprogram/shared/api').call=async action=>action==='session'?scope:{rows}
  assert.equal(await page.refresh(true),'changed')
  assert.equal(page.data.listOpen,true)
  assert.equal(page.data.returnToPlaces,false)
  assert.equal(page.data.current.name,river.name)
  assert.equal(page.data.current.cover,'example-photo')
  assert.equal(page.data.markers[0].callout.content,river.name)
  page.pickMarker({detail:{markerId:2}})
  assert.equal(page.data.current.id,shop.id)
  assert.equal(route,undefined)

  const camera=page.data.camera,pinchFrame=page.data.mapFrame
  const zoomed={latitude:river.latitude,longitude:river.longitude,scale:15.375}
  page.region({type:'end',causedBy:'scale',detail:{centerLocation:zoomed,scale:zoomed.scale}})
  assert.deepEqual(page.viewport,zoomed)
  assert.deepEqual(stored,{key:'map.view.pair.member',view:zoomed})
  assert.equal(page.data.camera,camera)
  assert.equal(page.data.mapFrame,pinchFrame)
  assert.equal(await page.refresh(true),'changed')
  assert.equal(page.data.camera,camera)
  assert.equal(page.data.mapFrame,pinchFrame)

  page.region({type:'end',causedBy:'scale'})
  readScale({scale:13.625})
  assert.deepEqual(page.viewport,{...remote,scale:13.625})
  assert.equal(page.data.camera,camera)
  assert.equal(page.data.mapFrame,pinchFrame)
  page.region({type:'end',causedBy:'scale'})
  page.region({type:'begin',causedBy:'gesture'})
  readScale({scale:12.5})
  assert.equal(page.viewport.scale,13.625)

  const edge={latitude:river.latitude-.0044,longitude:river.longitude,scale:15}
  assert.ok(inView(river,edge,page.mapSize) && !nameInView(river,edge,page.mapSize))
  page.region({type:'end',causedBy:'drag',detail:{centerLocation:edge,scale:edge.scale}})
  page.pickMarker({detail:{markerId:1}})
  assert.equal(page.data.current.id,river.id)
  assert.deepEqual(page.viewport,{latitude:river.latitude,longitude:river.longitude,scale:edge.scale})
  assert.equal(page.data.camera,camera)

  page.region({type:'end',causedBy:'drag',detail:{centerLocation:remote,scale:remote.scale}})
  assert.equal(page.data.returnToPlaces,true)
  assert.deepEqual(stored,{key:'map.view.pair.member',view:remote})
  assert.equal(await page.refresh(true),'changed')
  assert.equal(page.data.returnToPlaces,true)
  page.recenter()
  assert.equal(page.data.returnToPlaces,false)

  page.region({type:'end',causedBy:'drag',detail:{centerLocation:remote,scale:remote.scale}})
  page.filter({currentTarget:{dataset:{filter:'wanted'}}})
  assert.equal(page.data.current.id,shop.id)
  assert.equal(page.data.returnToPlaces,false)
  assert.equal(page.data.markers.length,1)
  page.open()
  assert.equal(route,'/pages/memory/index?place=shop')
  t.mock.timers.enable({apis:['setTimeout']})
  const fullFrame=page.data.mapFrame,view=page.viewport
  const compactHeight=Math.round(fullFrame.height*0.8)
  const settle=()=>{for(let frame=0;frame<24;frame++)t.mock.timers.tick(16)}
  page.scrollPlaces({detail:{scrollTop:45,scrollHeight:290}})
  settle()
  assert.equal(page.data.mapFrame,fullFrame)

  page.scrollPlaces({detail:{scrollTop:50,scrollHeight:860}})
  t.mock.timers.tick(16)
  assert.equal(page.data.mapFrame.revision,fullFrame.revision)
  const midpoint=fullFrame.height-Math.round((fullFrame.height-compactHeight)/2)
  assert.ok(page.data.mapFrame.height>midpoint && page.data.mapFrame.height<fullFrame.height)
  settle()
  assert.equal(page.data.mapFrame.height,midpoint)
  assert.equal(page.data.mapFrame.revision,fullFrame.revision+1)

  page.scrollPlaces({detail:{scrollTop:150,scrollHeight:860}})
  settle()
  assert.equal(page.data.mapFrame.height,compactHeight)
  assert.equal(page.data.mapFrame.revision,fullFrame.revision+2)
  assert.equal(page.data.camera.scale,view.scale)
  assert.equal(page.viewport,view)
  page.region({type:'end',causedBy:'drag',currentTarget:{dataset:{mapRevision:fullFrame.revision}},
    detail:{centerLocation:remote,scale:remote.scale}})
  assert.equal(page.viewport,view)

  page.scrollPlaces({detail:{scrollTop:0,scrollHeight:860}})
  t.mock.timers.tick(16)
  const expanding=page.data.mapFrame
  assert.ok(expanding.height>compactHeight && expanding.height<fullFrame.height)
  page.onHide()
  settle()
  assert.equal(page.data.mapFrame,expanding)
  page.poll={start(){},stop(){}}
  page.onShow()
  settle()
  assert.equal(page.data.mapFrame.height,fullFrame.height)
  assert.equal(page.data.mapFrame.revision,fullFrame.revision+3)
  assert.equal(page.viewport,view)
  page.toggleList()
  page.filter({currentTarget:{dataset:{filter:'all'}}})
  assert.equal(page.data.listOpen,false)
})
