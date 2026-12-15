// Keep the same space for the home controls and WeChat capsule across tabs.
module.exports={
  navData:{navTop:24,navHeight:44,logoWidth:104},
  measureNav(){
    const {statusBarHeight=24,windowWidth=375}=wx.getWindowInfo?.() || {}
    const menu=wx.getMenuButtonBoundingClientRect?.()
    const valid=menu && menu.top>=statusBarHeight && menu.height>0 && menu.left>windowWidth/2
    const available=Math.min(windowWidth/2-94,valid ? menu.left-windowWidth/2-10 : windowWidth/2-104)
    this.setData({
      navTop:statusBarHeight,
      navHeight:valid ? 2*(menu.top-statusBarHeight)+menu.height : 44,
      logoWidth:Math.min(108,Math.max(0,2*available))
    })
  },
  onResize(){this.measureNav()},
}
