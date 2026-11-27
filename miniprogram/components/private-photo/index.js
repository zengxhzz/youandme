const media=require('../../shared/media')
Component({
  properties:{photoId:{type:String,observer:'load'},shape:{type:String,value:''}},
  data:{src:'',failed:false},
  methods:{
    async load(){
      const id=this.data.photoId
      this.setData({src:'',failed:false})
      if(!id)return
      try{const src=await media.display(id);if(this.data.photoId===id)this.setData({src})}
      catch(e){if(this.data.photoId===id)this.setData({failed:true})}
    },
    view(){if(this.data.src && !this.data.shape)wx.previewImage({urls:[this.data.src]})},
    broken(){this.setData({src:'',failed:true})}
  }
})
