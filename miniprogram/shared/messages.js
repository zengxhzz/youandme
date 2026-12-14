const labels={post:'发布了动态',reply:'回复了动态',wish:'新增了心愿'}
function inbox(session,rows){
  const items=rows.filter(r=>r.author!==session.me && r.noticeVersion && labels[r.kind])
    .sort((a,b)=>b.noticeVersion-a.noticeVersion)
    .map(r=>({id:r.id,kind:r.kind,target:r.parent || r.id,label:labels[r.kind],
      text:r.title || r.text || '分享了照片',unread:r.noticeVersion>(session.seen || 0),
      time:new Date(r.created).toLocaleString()}))
  return {items,unread:items.filter(i=>i.unread).length}
}
let target
function focus(room,id){target={room,id}}
function consume(room){
  const saved=target
  target=null
  return saved && saved.room===room ? saved.id : ''
}
module.exports={inbox,focus,consume,pending:()=>!!target}
