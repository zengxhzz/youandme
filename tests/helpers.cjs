const {makeService} = require('../uniCloud-alipay/cloudfunctions/youandme/domain')
const commands = require('../uniCloud-alipay/cloudfunctions/youandme/commands')
const {memoryStore} = require('../miniprogram/demo/store')
function fixture() {
  let docs = {}, seq = 0, time = Date.now()
  const ids = {now:() => time,id:() => 'id' + (++seq),code:() => String(100000 + (++seq))}
  const call = makeService(memoryStore(() => docs, d => {docs=d}),ids,commands)
  return {call, advance:ms => {time += ms}, async pair(a='a',b='b') {
    const {code} = await call(a,'invite',{name:a})
    await call(b,'join',{code,name:b})
    return (await call(a,'session')).room
  }}
}
module.exports = {fixture}
