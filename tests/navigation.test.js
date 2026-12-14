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
