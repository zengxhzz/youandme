const test=require('node:test'),assert=require('node:assert/strict')
const {fixture}=require('./helpers.cjs')
const {together,chinaDay}=require('../miniprogram/shared/together')
test('shared anniversary uses Beijing midnight, validates calendars and detects stale changes',async()=>{
  const {call,pair}=fixture();await pair()
  const start=Date.parse('2024-02-28T15:59:00Z')
  assert.equal(together({since:start},start+60000).days,2)
  const change={date:'2024-02-29',request:'one',previous:''}
  const since=(await call('a','session')).since
  await call('a','anniversary',change)
  await call('a','anniversary',change)
  const other=await call('b','session')
  assert.equal(other.anniversary,change.date);assert.equal(other.since,since)
  await assert.rejects(call('b','anniversary',{...change,date:'2024-02-28'}),/对方/)
  for(const date of ['2025-02-29',chinaDay(Date.now()+86400000)]){
    await assert.rejects(call('b','anniversary',{previous:change.date,date,request:'two'}),/日期/)
  }
  await assert.rejects(call('c','anniversary',change),/配对/)
})
test('nickname and avatar changes apply only to caller and remain within their pair',async()=>{
  const {call,pair}=fixture();await pair();await pair('c','d')
  await call('a','assetRegister',{id:'head',file:'private',ext:'jpg'})
  const p={name:' 小满 ',photo:'head',subject:'b',request:'update'}
  await call('a','profile',p)
  const [a,b]=(await call('b','session')).members
  assert.deepEqual([a.name,a.avatar,b.name],['小满','head','b'])
  await assert.rejects(call('c','profile',p),/无权/)
  await assert.rejects(call('b','profile',{...p,name:' '}),/长度/)
})
