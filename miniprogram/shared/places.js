function selectPlace(view={},savedPlaces=[]) {
  const query=Number.isFinite(view.latitude) && Number.isFinite(view.longitude)?
    '?lat='+view.latitude+'&lng='+view.longitude:''
  return new Promise((resolve,reject)=>wx.navigateTo({
    url:'/pages/place/index'+query,
    events:{choose:resolve,dismiss:()=>reject({errMsg:'placePicker:fail cancel'})},
    success:({eventChannel})=>eventChannel.emit('savedPlaces',
      savedPlaces.map(({id,name,latitude,longitude})=>({id,name,latitude,longitude}))),
    fail:reject
  }))
}
module.exports={selectPlace}
