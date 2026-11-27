const fs = require('node:fs')
const path = require('node:path')
const root = path.resolve(__dirname,'..')
// The on-device demo runs the same validation and state transitions in an isolated store.
for (const name of ['domain','commands','records','plans','locations','memories']) {
  const source = path.join(root,'cloudfunctions/together',name + '.js')
  const dest = path.join(root,'miniprogram/demo',name + '.js')
  fs.copyFileSync(source,dest)
}
