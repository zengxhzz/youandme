const crypto = require('crypto')
const {digest} = require('./identity')

// The key stays in the server-only database. A leaked object URL yields only ciphertext.
function privateStorage(cloud, getKey) {
  return {
    async put(path, bytes) {
      const iv = crypto.randomBytes(12)
      const key = digest(await getKey(), 'photo:' + path)
      const cipher = crypto.createCipheriv('aes-256-gcm', key, iv)
      const ciphertext = Buffer.concat([cipher.update(bytes), cipher.final()])
      const fileContent = Buffer.concat([iv, cipher.getAuthTag(), ciphertext])
      const {fileID} = await cloud.uploadFile({cloudPath:path + '.enc', cloudPathAsRealPath:true, fileContent})
      if (!fileID) throw Error('Photo upload failed')
      return {fileID, path}
    },
    async get({fileID, path}) {
      const {fileContent} = await cloud.downloadFile({fileID})
      const data = Buffer.from(fileContent)
      const key = digest(await getKey(), 'photo:' + path)
      const decipher = crypto.createDecipheriv('aes-256-gcm', key, data.subarray(0,12))
      decipher.setAuthTag(data.subarray(12,28))
      return Buffer.concat([decipher.update(data.subarray(28)), decipher.final()])
    }
  }
}
module.exports = {privateStorage}
