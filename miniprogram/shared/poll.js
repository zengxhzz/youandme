// Delay the next check until the current one finishes. Hidden pages own no timer.
function foregroundPoll(check, schedule = setTimeout, cancel = clearTimeout) {
  const delays = [12000, 20000, 35000, 60000, 90000, 180000, 300000, 600000]
  let timer, generation = 0, idle = 0, failures = 0
  function stop() {
    generation++
    cancel(timer)
    idle = 0
    failures = 0
  }
  function later(g, ms) {
    timer = schedule(() => run(g), ms)
  }
  async function run(g) {
    if (g !== generation) return
    let status
    try {status = await check()} catch {status = 'error'}
    if (g !== generation || status === 'stop') return
    if (status === 'error') {
      failures++
      later(g, Math.min(600000, 30000 * Math.pow(2, failures - 1)))
    } else {
      failures = 0
      idle = status === 'idle' ? Math.min(idle + 1, delays.length - 1) : 0
      later(g, delays[idle])
    }
  }
  return {
    stop,
    start(immediate = true) {
      stop()
      if (immediate) return run(generation)
      later(generation, delays[0])
    }
  }
}
module.exports = {foregroundPoll}
