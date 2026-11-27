const api=require('../../shared/api')
const media=require('../../shared/media')
const {screen}=require('../../shared/screen')
Page(screen({
  data:{text:'',paths:[]},
  updated(){
    const s=this.data.session
    const key='draft.post.'+s.room+'.'+s.me
    if(this.draftKey===key)return
    this.draftKey=key
    const saved=wx.getStorageSync(key) || {text:'',paths:[],request:api.token()}
    this.request=saved.request
    this.setData({text:saved.text,paths:saved.paths})
  },
  methods:{
    save(){if(this.draftKey)wx.setStorageSync(this.draftKey,{text:this.data.text,paths:this.data.paths,request:this.request})},
    write(e){this.setData({text:e.detail.value});this.save()},
    add(){this.act(async()=>{const paths=await media.choose(4-this.data.paths.length);this.setData({paths:this.data.paths.concat(paths)});this.save()})},
    remove(e){const paths=this.data.paths.slice();paths.splice(e.currentTarget.dataset.i,1);this.setData({paths});this.save()},
    publish(){this.act(async()=>{
      const photos=await media.upload(this.data.paths)
      await api.call('post',{text:this.data.text,photos,request:this.request})
      wx.removeStorageSync(this.draftKey)
      this.data.paths.forEach(filePath=>wx.removeSavedFile({filePath}))
      wx.navigateBack()
    })}
  }
}))
