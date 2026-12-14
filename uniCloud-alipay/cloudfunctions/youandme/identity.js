const crypto = require('crypto')
const {InputError} = require('./domain')
const APP_ID = 'wxc8154defa76dddeb'
const SPACE_ID = 'env-00jy73byhpm2'
const lifetime = 7 * 86400000
class SessionError extends InputError {}

function serverKey(store) {
  let pending
  return () => {
    if (!pending) {
      pending = store.transaction(async tx => {
        const saved = await tx.get('server_credentials_v1')
        if (saved) return Buffer.from(saved.key, 'hex')
        const key = crypto.randomBytes(32)
        await tx.put('server_credentials_v1', {key: key.toString('hex')})
        return key
      }).catch(err => { pending = null; throw err })
    }
    return pending
  }
}
function digest(key, value) {
  return crypto.createHmac('sha256', key).update(value).digest()
}
function identity(getKey, exchange, now = Date.now) {
  const sign = async payload => digest(await getKey(), 'session:' + SPACE_ID + ':' + APP_ID + ':' + payload)
  return {
    async login(code) {
      if (typeof code !== 'string' || !/^[a-zA-Z0-9_-]{4,128}$/.test(code)) throw new InputError('微信登录凭证无效')
      const openid = await exchange(code)
      if (typeof openid !== 'string' || !/^[\w-]{1,80}$/.test(openid)) throw new SessionError('微信登录失败，请重试')
      const user = digest(await getKey(), 'wechat:' + APP_ID + ':' + openid).toString('hex').slice(0,32)
      const expires = now() + lifetime
      const payload = [user, expires, crypto.randomBytes(12).toString('hex')].join('.')
      return {token: payload + '.' + (await sign(payload)).toString('hex'), expires}
    },
    async verify(authorization) {
      const match = /^Bearer (([a-f0-9]{32})\.(\d{13})\.[a-f0-9]{24})\.([a-f0-9]{64})$/.exec(authorization || '')
      if (!match || Number(match[3]) <= now() || !crypto.timingSafeEqual(await sign(match[1]), Buffer.from(match[4], 'hex'))) {
        throw new SessionError('请重新微信登录')
      }
      return match[2]
    }
  }
}
function wechatExchange(httpclient, secret) {
  return async code => {
    if (!secret) throw Error('Missing login configuration')
    const response = await httpclient.request('https://api.weixin.qq.com/sns/jscode2session', {
      method: 'GET', dataType: 'json', timeout: 8000, followRedirect: false,
      data: {appid: APP_ID, secret, js_code: code, grant_type: 'authorization_code'}
    })
    if (response.status !== 200 || !response.data || response.data.errcode) throw new SessionError('微信登录失败，请重试')
    return response.data.openid
  }
}
module.exports = {APP_ID, SPACE_ID, identity, serverKey, wechatExchange, SessionError, digest}
