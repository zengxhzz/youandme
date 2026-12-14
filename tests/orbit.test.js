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

test('inner labels clear the portrait and nickname throughout a full rotation',()=>{
  for(const width of [245,280,320,375,410]){
    const half=width*55/700
    for(let step=0;step<360;step++){
      const {nodes,rings}=layout(width,[{id:'one'}],step*Math.PI/180)
      assert.ok(rings.every((r,i)=>!i || r>rings[i-1]))
      const {x,y}=nodes[0]
      assert.ok(Math.abs(x-width/2)>half+30 || Math.abs(y-width/2)>half+16+10)
    }
  }
})

test('planet tabs, list and touches keep the selected person and distinguish taps from drags',()=>{
  let def
  global.Page=p=>{def=p}
  require('../miniprogram/pages/planet/index')
  const session={me:'a',members:[{id:'a',name:'我'},{id:'b',name:'另一半'}]}
  const rows=Array.from({length:10},(_,i)=>({kind:'like',subject:i?'b':'a',id:String(i),created:i}))
  const p={...def,data:{...def.data,session,rows},origin:{x:150,y:150},setData(d){Object.assign(this.data,d)}}
  const choose=side=>p.side({currentTarget:{dataset:{side}}})
  choose('other')
  assert.equal(p.data.total,9)
  p.list()
  assert.equal(p.data.all,true)
  p.open({currentTarget:{dataset:{id:'1'}}})
  assert.equal(p.data.detail.id,'1')
  choose('me')
  assert.equal(p.data.total,1)
  assert.equal(p.data.detail,null)
  const touch={target:{dataset:{id:'0'}},touches:[{pageX:220,pageY:150}],timeStamp:0}
  p.start(touch)
  p.move({touches:[{pageX:150,pageY:220}],timeStamp:40})
  p.end({timeStamp:50})
  assert.equal(p.data.detail,null)
  assert.ok(p.cancel)
  p.onHide()
  assert.equal(p.cancel,null)
  p.start(touch)
  p.end({timeStamp:50})
  assert.equal(p.data.detail.id,'0')
})
