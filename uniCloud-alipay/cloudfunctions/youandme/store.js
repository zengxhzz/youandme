const COLLECTION = 'youandme'

function makeStore(db) {
  const records = db.collection(COLLECTION)
  return {
    transaction(work) {
      return db.runTransaction(async transaction => {
        const collection = transaction.collection(COLLECTION)
        return work({
          async get(key) {
            const {data} = await collection.doc(key).get()
            const doc = Array.isArray(data) ? data[0] : data
            if (!doc) return null
            const {_id, ...record} = doc
            return record
          },
          async put(key, value) { await collection.doc(key).set(value) }
        })
      }, 5)
    },
    async list(scope, cursor) {
      const query = {scope}
      if (cursor) query._id = db.command.gt(cursor)
      const {data} = await records.where(query).orderBy('_id', 'asc').limit(40).get()
      return {
        rows: data.map(({_id, scope, ...row}) => row),
        cursor: data.length === 40 ? data[39]._id : ''
      }
    }
  }
}
module.exports = {makeStore}
