const COLLECTION = 'youandme'

function documents(transaction) {
  const collection = transaction.collection(COLLECTION)
  return {
    async get(key) {
      const {data} = await collection.doc(key).get()
      const doc = Array.isArray(data) ? data[0] : data
      if (!doc) return null
      const {_id, ...record} = doc
      return record
    },
    async put(key, value) { await collection.doc(key).set(value) }
  }
}

function makeStore(db) {
  const records = db.collection(COLLECTION)
  return {
    async transaction(work) {
      for (let attempt = 1; ; attempt++) {
        const tx = await db.startTransaction()
        try {
          const result = await work(documents(tx))
          await tx.commit()
          return result
        } catch (error) {
          // A provider-aborted transaction can also reject rollback.
          try { await tx.rollback() } catch {}
          if (attempt >= 5 || !/\bWriteConflict\b/i.test(error.message)) throw error
          await new Promise(resolve => setTimeout(resolve, 20 * attempt + Math.random() * 50))
        }
      }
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
