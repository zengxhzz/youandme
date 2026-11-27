const api=require('./api')
const limit=600*1024
function invoke(fn,options){return new Promise((resolve,reject)=>fn({...options,success:resolve,fail:reject}))}
async function choose(count){
  const res=await invoke(wx.chooseMedia,{count,mediaType:['image'],sizeType:['compressed'],sourceType:['album','camera']})
  const files=[]
  for(const item of res.tempFiles) {
    let path=item.tempFilePath
    for(const quality of [75,50,25]) {
      const {size}=await invoke(wx.getFileInfo,{filePath:path})
      if(size<=limit) break
      path=(await invoke(wx.compressImage,{src:path,quality})).tempFilePath
    }
    const info=await invoke(wx.getFileInfo,{filePath:path})
    if(info.size>limit) throw Error('图片压缩后仍超过 600 KB，请重新选择')
    const saved=await invoke(wx.saveFile,{tempFilePath:path})
    files.push(saved.savedFilePath)
  }
  return files
}
async function upload(paths) {
  const photos=[]
  const fs=wx.getFileSystemManager()
  for(const path of paths) {
    const {data}=await invoke(o=>fs.readFile(o),{filePath:path,encoding:'base64'})
    const {id}=await api.call('upload',{base64:data})
    photos.push(id)
  }
  return photos
}
async function display(id) {
  const {base64,ext,file}=await api.call('photo',{id})
  if(file) return file
  const path=wx.env.USER_DATA_PATH+'/view-'+id+'.'+(ext==='png'?'png':'jpg')
  const fs=wx.getFileSystemManager()
  await invoke(o=>fs.writeFile(o),{filePath:path,data:base64,encoding:'base64'})
  return path
}
module.exports={choose,upload,display}
