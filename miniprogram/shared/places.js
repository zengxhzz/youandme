function selectPlace(view={}) {
  const query=Number.isFinite(view.latitude) && Number.isFinite(view.longitude)?
    '?lat='+view.latitude+'&lng='+view.longitude:''
  return new Promise((resolve,reject)=>wx.navigateTo({
    url:'/pages/place/index'+query,events:{choose:resolve,dismiss:()=>reject({errMsg:'chooseLocation:fail cancel'})},fail:reject
  }))
}
module.exports={selectPlace}
