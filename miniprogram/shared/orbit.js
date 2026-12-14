const TAU=Math.PI*2
function layout(width,likes,rotation=0) {
  const mid=width/2, outer=mid-32
  // Keep horizontal labels clear of the avatar and caption even at diagonal angles.
  const inner=Math.max(outer*.43,Math.hypot(width*55/700+30,width*55/700+16+10)+2)
  const rings=Array.from({length:4},(_,i)=>inner+(outer-inner)*i/3)
  const nodes=likes.slice(0,8).map((like,index)=>{
    const ring=index%4
    const angle=rotation-Math.PI/2+ring*Math.PI/4+(index>=4?Math.PI:0)
    return {...like,ring,x:mid+Math.cos(angle)*rings[ring],y:mid+Math.sin(angle)*rings[ring]}
  })
  const dots=rings.map((r,i)=>({x:mid+r*Math.cos(rotation+i*1.87+.4),y:mid+r*Math.sin(rotation+i*1.87+.4)}))
  return {rings,nodes,dots,total:likes.length}
}
function gesture(start,time) {
  let previous=Math.atan2(start.y,start.x), last=time
  return {dragged:false,velocity:0,move(point,now){
    if(!this.dragged && Math.hypot(point.x-start.x,point.y-start.y)<6)return 0
    this.dragged=true
    const angle=Math.atan2(point.y,point.x)
    if(Math.hypot(point.x,point.y)<12){previous=angle;last=now;this.velocity=0;return 0}
    const step=Math.atan2(Math.sin(angle-previous),Math.cos(angle-previous))
    this.velocity=Math.max(-.006,Math.min(.006,step/Math.max(8,now-last)))
    last=now;previous=angle
    return step
  }}
}
function coast(speed,frame,schedule=setTimeout,clear=clearTimeout) {
  let active=true,handle
  function tick(){
    if(!active)return
    speed*=.84
    if(Math.abs(speed)<.00012){active=false;return}
    frame(speed*16)
    handle=schedule(tick,16)
  }
  handle=schedule(tick,16)
  return ()=>{active=false;clear(handle)}
}
module.exports={layout,gesture,coast,TAU}
