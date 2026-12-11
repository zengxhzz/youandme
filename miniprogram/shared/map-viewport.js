const DEFAULT_VIEW={latitude:30.58,longitude:114.30,scale:13}
const PLACE_SCALE=15
const MAX_LATITUDE=85.05112878
const LOCAL_SPAN_METERS=65000

function mapSize({windowWidth=375,windowHeight=650}={}){
  return {width:windowWidth*0.952,height:Math.max(230,Math.min(420,windowHeight*0.51))}
}

function validView(view){
  return view && Number.isFinite(view.latitude) && Math.abs(view.latitude)<=90 &&
    Number.isFinite(view.longitude) && Math.abs(view.longitude)<=180 &&
    Number.isFinite(view.scale) && view.scale>=3 && view.scale<=20
}

function placeView({latitude,longitude}){
  return {latitude:Math.max(-MAX_LATITUDE,Math.min(MAX_LATITUDE,latitude)),longitude,scale:PLACE_SCALE}
}

function project({latitude,longitude}){
  const radians=Math.max(-MAX_LATITUDE,Math.min(MAX_LATITUDE,latitude))*Math.PI/180
  return {x:(longitude+180)/360,y:0.5-Math.asinh(Math.tan(radians))/(2*Math.PI)}
}

function offsetX(x,origin){return x-origin-Math.round(x-origin)}

function overview(places,size){
  const first=places[0]
  if(!first)return DEFAULT_VIEW
  const center=project(first)
  let west=0,east=0,north=center.y,south=center.y,minLatitude=first.latitude,maxLatitude=first.latitude
  for(const place of places){
    const p=project(place)
    const x=offsetX(p.x,center.x)
    west=Math.min(west,x)
    east=Math.max(east,x)
    north=Math.min(north,p.y)
    south=Math.max(south,p.y)
    minLatitude=Math.min(minLatitude,place.latitude)
    maxLatitude=Math.max(maxLatitude,place.latitude)
  }
  const width=east-west,height=south-north
  if(!width && !height)return placeView(first)
  const midLatitude=(minLatitude+maxLatitude)/2
  const span=Math.hypot(width*40075017*Math.cos(midLatitude*Math.PI/180),(maxLatitude-minLatitude)*111200)
  if(span>LOCAL_SPAN_METERS)return placeView(first)

  // Fit the visible pins with room for their name bubbles and the return button.
  const fit=Math.min((size.width-174)/width,(size.height-146)/height)
  const scale=Math.max(3,Math.min(PLACE_SCALE,Math.floor(Math.log2(fit/256))))
  const x=(center.x+(west+east)/2+1)%1
  const y=(north+south)/2
  return {latitude:Math.atan(Math.sinh(Math.PI*(1-2*y)))*180/Math.PI,longitude:x*360-180,scale}
}

function pixelOffset(place,view){
  const p=project(place),center=project(view),world=256*2**view.scale
  return {x:offsetX(p.x,center.x)*world,y:(p.y-center.y)*world}
}

function inView(place,view,size){
  const {x,y}=pixelOffset(place,view)
  return Math.abs(x)<=size.width/2-18 && y>=-size.height/2+32 && y<=size.height/2-18
}

function nameInView(place,view,size){
  const {x,y}=pixelOffset(place,view)
  return Math.abs(x)<=size.width/2-82 && y>=-size.height/2+66 && y<=size.height/2-18
}

module.exports={DEFAULT_VIEW,mapSize,validView,placeView,overview,pixelOffset,inView,nameInView}
