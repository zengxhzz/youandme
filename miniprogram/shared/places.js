const {invoke}=require('./wx')
async function selectPlace(){
  const place=await invoke(wx.chooseLocation,{})
  return {name:place.name || place.address,latitude:place.latitude,longitude:place.longitude}
}
module.exports={selectPlace}
