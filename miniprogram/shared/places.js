const PIN_SIZE=26

function placeMarker(id,{latitude,longitude},visited=false){
  return {
    id,latitude,longitude,width:PIN_SIZE,height:PIN_SIZE,
    iconPath:visited?'/assets/visited.png':'/assets/wanted.png',
    // Both square icons have transparent padding below the tip.
    anchor:{x:0.5,y:60/64}
  }
}

function selectPlace(view={},savedPlaces=[],{footprintActions=false,showSaved=false}={}) {
  const params=[]
  if(Number.isFinite(view.latitude) && Number.isFinite(view.longitude)){
    params.push('lat='+view.latitude,'lng='+view.longitude)
  }
  if(footprintActions)params.push('source=footprints')
  if(showSaved && savedPlaces.length)params.push('saved=1')
  const query=params.length?'?'+params.join('&'):''
  return new Promise((resolve,reject)=>wx.navigateTo({
    url:'/pages/place/index'+query,
    events:{choose:resolve,dismiss:()=>reject({errMsg:'placePicker:fail cancel'})},
    success:({eventChannel})=>eventChannel.emit('savedPlaces',
      savedPlaces.map(({id,name,latitude,longitude})=>({id,name,latitude,longitude}))),
    fail:reject
  }))
}
module.exports={placeMarker,selectPlace}
