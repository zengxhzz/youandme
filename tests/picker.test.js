const test=require('node:test'),assert=require('node:assert/strict')
function picker(platform={}){
  let def,sent
  global.Page=p=>{def=p}
  global.wx={navigateBack(){},...platform}
  const path=require.resolve('../miniprogram/pages/place/index')
  delete require.cache[path]
  require(path)
  const page={...def,data:{...def.data},setData(v){Object.assign(this.data,v)},getOpenerEventChannel(){return {emit:(name,v)=>{sent=[name,v]}}}}
  page.onLoad({})
  return {page,result:()=>sent}
}

test('manual venue selection returns named map coordinates without requesting device location',()=>{
  const {page,result}=picker()
  page.mark({detail:{latitude:30.59,longitude:114.31}})
  page.name({detail:{value:'江边步道'}});page.confirm();page.onUnload()
  assert.deepEqual(result(),['choose',{name:'江边步道',latitude:30.59,longitude:114.31}])
})

test('selecting a named WeChat search result returns its coordinates immediately',async()=>{
  const location={name:'乐山大佛',latitude:29.55,longitude:103.77}
  const {page,result}=picker({chooseLocation:options=>options.success(location)})
  await page.search()
  assert.deepEqual(result(),['choose',location])
  assert.equal(page.data.searching,false)
})

test('location denial explains how to enable search and leaves manual selection usable',async()=>{
  const {page,result}=picker({
    chooseLocation:options=>options.fail({errMsg:'chooseLocation:fail auth deny'}),
    openSetting:options=>options.success({authSetting:{'scope.userLocation':true}})
  })
  await page.search()
  assert.equal(page.data.canOpenSettings,true)
  assert.match(page.data.error,/位置权限/)
  await page.openLocationSettings()
  assert.equal(page.data.canOpenSettings,false)
  page.mark({detail:{latitude:0,longitude:0}})
  page.name({detail:{value:'零点'}})
  page.confirm()
  assert.deepEqual(result(),['choose',{name:'零点',latitude:0,longitude:0}])
})
