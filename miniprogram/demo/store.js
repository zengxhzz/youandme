function copy(value) { return JSON.parse(JSON.stringify(value)) }
function memoryStore(load, save) {
  let pending = Promise.resolve()
  return {
    transaction(fn) {
      const operation = pending.then(async () => {
        const docs = copy(load())
        const result = await fn({
          async get(key) {return docs[key] ? copy(docs[key]) : null},
          async put(key, doc) {docs[key] = copy(doc)}
        })
        save(docs)
        return result
      })
      pending = operation.catch(() => {})
      return operation
    },
    async list(scope,cursor) {
      const docs = load()
      const keys = Object.keys(docs).sort().filter(k => k > cursor && docs[k].scope === scope).slice(0,40)
      return {rows:keys.map(k => copy(docs[k])),cursor:keys.length === 40 ? keys[39] : ''}
    }
  }
}
module.exports = {memoryStore}
