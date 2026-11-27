const test=require('node:test'),assert=require('node:assert/strict')
test('manual venue selection returns named map coordinates without requesting device location',()=>{
  let def,sent
  global.Page=p=>{def=p}
  global.wx={navigateBack(){},getStorageSync(){}}
  require('../miniprogram/pages/place/index')
  const page={...def,data:{...def.data},setData(v){Object.assign(this.data,v)},getOpenerEventChannel(){return {emit:(name,v)=>{sent=[name,v]}}}}
  page.onLoad({});page.mark({detail:{latitude:30.59,longitude:114.31}})
  page.name({detail:{value:'江边步道'}});page.confirm();page.onUnload()
  assert.deepEqual(sent,['choose',{name:'江边步道',latitude:30.59,longitude:114.31}])
})
