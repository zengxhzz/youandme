const test=require('node:test'),assert=require('node:assert/strict')
const {layout,gesture,coast}=require('../miniprogram/shared/orbit')
const {fixture}=require('./helpers.cjs')
test('angles accumulate continuously in both directions across multiple turns',()=>{
  for(const dir of [-1,1]){
    const point=t=>({x:70*Math.cos(t),y:70*Math.sin(t)})
    const g=gesture(point(0),0)
    let angle=0
    for(let i=1;i<=96;i++) angle+=g.move(point(dir*i*Math.PI/24),i*16)
    assert.ok(Math.abs(angle-dir*4*Math.PI)<0.00001);assert.equal(g.dragged,true)
  }
  const tap=gesture({x:60,y:0},0)
  assert.equal(tap.move({x:60,y:2},16),0);assert.equal(tap.dragged,false)
})
test('four concentric rings fit a narrow screen and surplus likes remain available',()=>{
  const likes=Array.from({length:24},(_,i)=>({id:String(i),title:'非常喜欢的一件事'}))
  for(const w of [245,280,320,375]){
    const l=layout(w,likes,1.8)
    assert.equal(new Set(l.rings).size,4);assert.equal(l.nodes.length,8)
    for(const n of l.nodes){
      assert.ok(n.x-30>=0 && n.x+30<=w)
      assert.ok(Math.abs(Math.hypot(n.x-w/2,n.y-w/2)-l.rings[n.ring])<1e-6)
    }
    assert.equal(l.total,24)
  }
})
test('inertia stops on cancellation and also expires on its own',()=>{
  let cb,frames=0,cleared=false
  const cancel=coast(.004,()=>frames++,fn=>(cb=fn,1),()=>{cleared=true})
  cb();cancel();cb();assert.equal(frames,1);assert.ok(cleared)
  frames=0;coast(.004,()=>frames++,fn=>(cb=fn,1),()=>{})
  for(let i=0;i<100;i++)cb()
  assert.ok(frames>1 && frames<35)
})
test('likes preserve subject, recorder and note when converted to wishes',async()=>{
  const {call,pair}=fixture();await pair()
  const {id}=await call('a','like',{subject:'b',title:'旧书店',note:'二楼',request:'oldbooks'})
  await call('b','wishFrom',{id,request:'ourbooks'})
  const rows=(await call('b','list')).rows
  const like=rows.find(r=>r.kind==='like')
  assert.deepEqual([like.subject,like.author,like.note],['b','a','二楼'])
  assert.equal(rows.find(r=>r.kind==='wish').source,id)
  await assert.rejects(call('a','like',{subject:'c',title:'hi',request:'invalid'}),/成员/)
})
