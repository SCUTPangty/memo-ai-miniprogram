const { addMemo } = require('../../services/memoService')

Page({
  data: {
    content: '',
    category: '生活',
    remindTimeText: ''
  },

  onContentInput(e) {
    this.setData({
      content: e.detail.value
    })
  },

  onCategoryInput(e) {
    this.setData({
      category: e.detail.value
    })
  },

  onRemindTimeInput(e) {
    this.setData({
      remindTimeText: e.detail.value
    })
  },

  onSaveMemo() {
    const content = this.data.content.trim()
    const category = this.data.category.trim() || '生活'
    const remindTimeText = this.data.remindTimeText.trim()

    if (!content) {
      wx.showToast({
        title: '请输入备忘录内容',
        icon: 'none'
      })
      return
    }

    addMemo({
      content,
      category,
      remindTimeText,
      priority: 'normal'
    })

    wx.showToast({
      title: '保存成功',
      icon: 'success'
    })

    setTimeout(() => {
      wx.navigateBack()
    }, 500)
  }
})