const settings = require('../settings')
const {invoke} = require('./wx')
const sessionKey = 'youandme.unicloud.session.v1'

function transport(platform, endpoint) {
  let pending
  async function request(action, data, token) {
    const header = {'content-type':'application/json'}
    if (token) header.Authorization = 'Bearer ' + token
    const result = await invoke(o => platform.request(o), {
      url:endpoint, method:'POST', data:{action,data}, header, timeout:20000
    })
    if (result.statusCode === 200 && result.data && result.data.ok) return result.data.data
    const err = Error(result.data && result.data.message || '云端连接失败，请稍后重试')
    err.status = result.statusCode
    throw err
  }
  async function credential(invalid) {
    const saved = platform.getStorageSync(sessionKey)
    if (saved && saved.endpoint === endpoint && saved.token !== invalid && saved.expires > Date.now() + 30000) return saved.token
    if (!pending) {
      pending = (async () => {
        const {code} = await invoke(o => platform.login(o), {timeout:10000})
        const auth = await request('login', {code})
        if (!auth || !auth.token || !Number.isFinite(auth.expires)) throw Error('微信登录失败，请重试')
        platform.setStorageSync(sessionKey, {...auth, endpoint})
        return auth.token
      })().finally(() => { pending = null })
    }
    return pending
  }
  return async (action, data) => {
    const token = await credential()
    try { return await request(action, data, token) }
    catch (err) {
      if (err.status !== 401) throw err
      return request(action, data, await credential(token))
    }
  }
}
let cached
function live(action, data) {
  const release = wx.getAccountInfoSync().miniProgram.envVersion === 'release'
  const endpoint = release ? settings.releaseEndpoint : settings.trialEndpoint
  if (!endpoint) throw Error('尚未配置正式版云环境域名')
  if (!cached || cached.endpoint !== endpoint) cached = {endpoint, call:transport(wx, endpoint)}
  return cached.call(action, data)
}
module.exports = {live, transport}
