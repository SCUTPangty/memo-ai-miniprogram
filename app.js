// app.js

App({
  globalData: {
    // 微信云开发环境 ID
    cloudEnvId: 'cloud1-d0gn0a5rif71dbaf0',

    // 日程提醒订阅消息模板 ID
    reminderTemplateId: 'q9mJZlHMVvXzqbuFxiZvg1647DkpszTQMlo8DeS66HI'
  },

  onLaunch() {
    if (!wx.cloud) {
      console.error('当前微信基础库不支持云开发，请升级基础库版本')
      return
    }

    wx.cloud.init({
      env: 'cloud1-d0gn0a5rif71dbaf0',
      traceUser: true
    })

    console.log('云开发环境初始化完成：cloud1-d0gn0a5rif71dbaf0')
  }
})