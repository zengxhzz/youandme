const crypto = require('crypto')
const {demand,str} = require('./domain')

function validPoint(latitude,longitude) {
  return Number.isFinite(latitude) && Math.abs(latitude)<=90 &&
    Number.isFinite(longitude) && Math.abs(longitude)<=180
}

function text(value,max) {
  return typeof value==='string'?value.trim().slice(0,max):''
}

function makeMapLookup(httpclient,{key='',sk=''}={}) {
  async function get(path,data) {
    const entries=Object.entries({...data,key}).sort(([a],[b])=>a<b?-1:1)
    if(sk){
      const raw=entries.map(([name,value])=>name+'='+value).join('&')
      entries.push(['sig',crypto.createHash('md5').update(path+'?'+raw+sk).digest('hex')])
    }
    const query=entries.map(([name,value])=>name+'='+encodeURIComponent(value)).join('&')
    const response=await httpclient.request('https://apis.map.qq.com'+path+'?'+query,{
      method:'GET',dataType:'json',timeout:5000,followRedirect:false,
      headers:{'x-legacy-url-decode':'no'}
    })
    if(response.status===200 && response.data?.status===121)return null
    if(response.status!==200 || response.data?.status!==0)throw Error('Tencent Maps request was unsuccessful')
    return response.data
  }

  return async (action,data)=>{
    if(action==='mapSearch'){
      const keyword=str(data.keyword,48,true)
      if(!key)return {available:false}
      const response=await get('/ws/place/v1/suggestion/',{keyword,page_index:1,page_size:6})
      if(!response)return {available:false,reason:'quota'}
      const results=(response.data || []).filter(place=>text(place.title,80) &&
        validPoint(place.location?.lat,place.location?.lng)).slice(0,6).map((place,index)=>({
        id:text(place.id,96) || 'suggestion-'+index,
        name:text(place.title,80),address:text(place.address || place.city,160),
        latitude:place.location.lat,longitude:place.location.lng
      }))
      return {available:true,results}
    }
    const {latitude,longitude}=data
    demand(validPoint(latitude,longitude),'地点坐标无效')
    if(!key)return {available:false}
    const response=await get('/ws/geocoder/v1/',{
      location:latitude.toFixed(6)+','+longitude.toFixed(6),get_poi:1,poi_options:'radius=100;policy=1'
    })
    if(!response)return {available:false,reason:'quota'}
    const {result={}}=response
    const nearest=(result.pois || []).filter(p=>Number.isFinite(p._distance) &&
      p._distance<=45 && text(p.title,80)).sort((a,b)=>a._distance-b._distance)[0]
    const name=text(nearest?.title || result.formatted_addresses?.recommend || result.address,80)
    return {available:true,name}
  }
}

module.exports={makeMapLookup}
