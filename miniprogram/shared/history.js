const pad=n=>String(n).padStart(2,'0')
function localDay(d=new Date()){return d.getFullYear()+'-'+pad(d.getMonth()+1)+'-'+pad(d.getDate())}
function shiftMonth(day,step){const [y,m]=day.split('-').map(Number);return localDay(new Date(y,m-1+step,1))}
function footprints(rows){
  return rows.filter(r=>r.kind==='place' && !r.hiddenFromMap).map(p=>{
    const visits=rows.filter(r=>r.kind==='memory' && r.place===p.id).sort((a,b)=>b.date.localeCompare(a.date) || b.created-a.created)
    const wishes=rows.filter(r=>r.kind==='wish' && r.place===p.id && r.status!=='done')
    return {...p,visited:!!visits.length,visits,wishes}
  })
}
function calendar(day,rows){
  const [y,m]=day.split('-').map(Number)
  const prefix=day.slice(0,7)
  const monthRows=rows.filter(r=>(r.kind==='memory' || (r.kind==='wish' && r.status==='planned')) && r.date.startsWith(prefix))
  const marked=new Set(monthRows.map(r=>r.date))
  const cells=Array.from({length:(new Date(y,m-1,1).getDay()+6)%7},(_,i)=>({id:'blank'+i}))
  for(let n=1;n<=new Date(y,m,0).getDate();n++){
    const date=prefix+'-'+pad(n)
    cells.push({id:date,date,n,marked:marked.has(date)})
  }
  return {cells,entries:monthRows.filter(r=>r.date===day),month:y+'年'+m+'月'}
}
module.exports={footprints,calendar,localDay,shiftMonth}
