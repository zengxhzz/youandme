const test=require('node:test')
const assert=require('node:assert/strict')
test('a failed publish preserves text, saved files and the retry identifier across page instances',async()=>{
  let def
  const disk=new Map()
  global.wx={getStorageSync:k=>disk.get(k),setStorageSync:(k,v)=>disk.set(k,v),removeStorageSync:k=>disk.delete(k),removeSavedFile(){},navigateBack(){}}
  global.Page=p=>{def=p}
  require('../miniprogram/pages/compose/index')
  const api=require('../miniprogram/shared/api'), media=require('../miniprogram/shared/media')
  media.choose=async()=>['saved://first'];media.upload=async()=>['pic1']
  async function open(){
    const p={...def,visible:true,generation:1,data:{...def.data},setData(obj){Object.assign(this.data,obj)}}
    const transport=api.call
    api.call=async action=>action==='session'?{room:'roomA',me:'a',paired:true,members:[],version:1}:{rows:[],cursor:''}
    await p.refresh(true)
    api.call=transport
    p.visible=false
    return p
  }
  const requests=[]
  api.call=async(a,p)=>{requests.push(p.request);throw Error('offline')}
  const p=await open();p.write({detail:{value:'今天的晚霞'}});p.add()
  await new Promise(resolve=>setImmediate(resolve))
  p.publish();await new Promise(resolve=>setImmediate(resolve))
  assert.equal(p.data.error,'offline')
  const restored=await open();assert.equal(restored.data.text,'今天的晚霞');assert.deepEqual(restored.data.paths,['saved://first'])
  api.call=async(a,p)=>{requests.push(p.request)}
  restored.publish();await new Promise(resolve=>setImmediate(resolve))
  assert.equal(requests.length,2);assert.equal(requests[0],requests[1]);assert.equal(disk.size,0)
})
