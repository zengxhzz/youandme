const test=require('node:test'),assert=require('node:assert/strict')
const fs=require('node:fs'),Module=require('node:module'),path=require('node:path')
function endpoint(){
  const filename=path.resolve(__dirname,'../cloudfunctions/together/index.js')
  let identity={OPENID:'a',APPID:'test-app'}, docs=new Map()
  const sdk={init(){},database(config={}){return {
    async runTransaction(fn){
      const draft=new Map(docs)
      const result=await fn({collection:()=>({doc:key=>({
        async get(){if(!draft.has(key) && config.throwOnNotFound!==false)throw Error('document with _id '+key+' does not exist');return {data:draft.get(key) || null}},
        async set({data}){draft.set(key,data)}
      })})})
      docs=draft;return result
    }
  }},getWXContext(){return identity}}
  const mod=new Module(filename,module);mod.filename=filename;mod.paths=Module._nodeModulePaths(path.dirname(filename))
  const other=mod.require.bind(mod);mod.require=n=>n==='wx-server-sdk'?sdk:other(n)
  mod._compile(fs.readFileSync(filename,'utf8'),filename)
  return {call:mod.exports.main,set(v){identity=v}}
}
test('cloud entry accepts a first-time WeChat user, ignores supplied identity and blocks internal photo registration',async()=>{
  process.env.YOUANDME_APPID='test-app'
  const h=endpoint()
  const session=await h.call({action:'session',data:{user:'b',OPENID:'b'}})
  assert.ok(session.ok,session.message);assert.equal(session.data.me,'a')
  assert.equal((await h.call({action:'assetRegister',data:{id:'photo',file:'untrusted'}})).ok,false)
  h.set({OPENID:'a',APPID:'different'})
  assert.equal((await h.call({action:'session'})).ok,false)
})
