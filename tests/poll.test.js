const test=require('node:test'), assert=require('node:assert/strict')
const {foregroundPoll}=require('../miniprogram/shared/poll')
test('foreground sync backs off when idle or offline, resets on writes, and cancels in-flight work on hide',async()=>{
  let next,delay,status='changed',pending
  const poll=foregroundPoll(()=>status==='pending'?new Promise(resolve=>{pending=resolve}):status,
    (fn,ms)=>{next=fn;delay=ms;return fn},()=>{next=null})
  await poll.start()
  assert.equal(delay,12000)
  status='idle'
  for(const ms of [20000,35000,60000,90000,180000,300000,600000,600000]){await next();assert.equal(delay,ms)}
  status='error'
  for(const ms of [30000,60000,120000,240000,480000,600000,600000]){await next();assert.equal(delay,ms)}
  status='changed';await next();assert.equal(delay,12000)
  status='pending';const work=next();poll.stop();pending('changed');await work
  assert.equal(next,null)
  status='stop';await poll.start();assert.equal(next,null)
})
