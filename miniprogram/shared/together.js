const DAY=86400000
function chinaDay(ms=Date.now()){return new Date(ms+8*3600000).toISOString().slice(0,10)}
function together(s,now=Date.now()){
  const date=s.anniversary || chinaDay(s.since)
  const days=1+(Date.parse(chinaDay(now))-Date.parse(date))/DAY
  return {date,days:Math.max(1,days)}
}
module.exports={chinaDay,together}
