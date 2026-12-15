const test = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')
const root = path.resolve(__dirname, '../miniprogram')

test('three main destinations and all page resources load', () => {
  const app = JSON.parse(fs.readFileSync(path.join(root, 'app.json')))
  assert.deepEqual(app.tabBar.list.map(tab => tab.text), ['我们', '下次一起', '足迹'])
  for (const tab of app.tabBar.list) assert.ok(app.pages.includes(tab.pagePath))
  for (const route of app.pages) {
    for (const ext of ['js', 'wxml', 'json', 'wxss']) assert.ok(fs.existsSync(path.join(root, route + '.' + ext)), route + '.' + ext)
  }
})

test('entry pages share the you & me title and bundled wordmark',()=>{
  const read=file=>fs.readFileSync(path.join(root,file),'utf8')
  const app=JSON.parse(read('app.json'))
  for(const route of [app.pages[0],...app.tabBar.list.map(t=>t.pagePath)]){
    const page=JSON.parse(read(route+'.json'))
    assert.equal(page.navigationBarTitleText ?? app.window.navigationBarTitleText,'you & me')
  }
  for(const file of ['pages/welcome/index.wxml','shared/banner.wxml']){
    assert.match(read(file),/src="\/assets\/you-me\.svg"/)
    assert.match(read(file),/aria-label="you & me"/)
  }
  assert.match(read('assets/you-me.svg'),/<title>you &amp; me<\/title>/)
})

test('all tabs share the same custom wordmark and capsule alignment',()=>{
  const read=file=>fs.readFileSync(path.join(root,file),'utf8')
  assert.match(read('shared/tab-nav.wxml'),/you-me\.svg/)
  for(const {pagePath} of JSON.parse(read('app.json')).tabBar.list){
    assert.equal(JSON.parse(read(pagePath+'.json')).navigationStyle,'custom')
    assert.ok(read(pagePath+'.wxml').includes('shared/tab-nav.wxml'))
    let page
    global.Page=p=>{page={...p,setData(v){Object.assign(this.data,v)}}}
    global.wx={getWindowInfo:()=>({windowWidth:320,windowHeight:640,statusBarHeight:32}),
      getMenuButtonBoundingClientRect:()=>({left:224,top:38,height:32})}
    require(path.join(root,pagePath+'.js'))
    page.onLoad({})
    assert.deepEqual([page.data.navTop,page.data.navHeight,page.data.logoWidth],[32,44,108])
  }
})

test('invitation and active code use the tab wordmark, login keeps a single hero logo',()=>{
  const route='pages/welcome/index'
  const read=ext=>fs.readFileSync(path.join(root,route+ext),'utf8')
  assert.equal(JSON.parse(read('.json')).navigationStyle,'custom')
  const [login,pair]=read('.wxml').split('<block wx:else>')
  assert.equal(login.match(/you-me\.svg/g).length,1)
  assert.match(pair,/shared\/tab-nav\.wxml/)
  assert.ok(pair.indexOf('tab-nav')<pair.indexOf('s.code'))
  let page
  global.Page=p=>{page={...p,setData(v){Object.assign(this.data,v)}}}
  global.wx={getAccountInfoSync:()=>({miniProgram:{envVersion:'trial'}}),
    getWindowInfo:()=>({windowWidth:320,statusBarHeight:42}),
    getMenuButtonBoundingClientRect:()=>({left:224,top:48,height:32})}
  require(path.join(root,route+'.js'))
  page.onLoad()
  assert.deepEqual([page.data.navTop,page.data.navHeight,page.data.logoWidth],[42,44,108])
  page.onResize()
  assert.equal(page.data.homeControls,undefined)
})
