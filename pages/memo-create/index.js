// pages/memo-create/index.js

const {
  addMemo,
  updateMemoReminder,
  parseReminderTime,
  formatReminderTime
} = require('../../services/memoService')

const DRAFT_KEY = 'MEMO_CREATE_DRAFT'

const DEFAULT_TEMPLATE_ID =
  'q9mJZlHMVvXzqbuFxiZvg1647DkpszTQMlo8DeS66HI'

function getReminderTemplateId() {
  const app = getApp()

  if (
    app &&
    app.globalData &&
    app.globalData.reminderTemplateId
  ) {
    return app.globalData.reminderTemplateId
  }

  return DEFAULT_TEMPLATE_ID
}

function requestReminderSubscription() {
  const templateId = getReminderTemplateId()

  return new Promise((resolve) => {
    wx.requestSubscribeMessage({
      tmplIds: [templateId],

      success(res) {
        resolve({
          templateId,
          status: res[templateId] || 'unknown'
        })
      },

      fail(error) {
        console.error('订阅消息授权失败：', error)

        resolve({
          templateId,
          status: 'error',
          error
        })
      }
    })
  })
}

function callCreateReminder(memo) {
  return new Promise((resolve, reject) => {
    wx.cloud.callFunction({
      name: 'createReminder',

      data: {
        memoId: memo.memoId,
        content: memo.content,
        category: memo.category,
        remindTimeText: memo.remindTimeText,
        remindAt: memo.remindAt
      },

      success(res) {
        const result = res.result

        if (!result || result.success !== true) {
          reject(
            new Error(
              result && result.message
                ? result.message
                : '云端提醒任务创建失败'
            )
          )
          return
        }

        resolve(result)
      },

      fail(error) {
        reject(error)
      }
    })
  })
}

Page({
  data: {
    content: '',
    category: '生活',
    remindTimeText: ''
  },

  creating: false,

  onLoad() {
    const draft = wx.getStorageSync(DRAFT_KEY)

    if (
      draft &&
      (draft.content ||
        draft.category ||
        draft.remindTimeText)
    ) {
      wx.showModal({
        title: '发现草稿',
        content: '检测到上次未完成的草稿，是否继续编辑？',
        confirmText: '继续编辑',
        cancelText: '丢弃草稿',

        success: (res) => {
          if (res.confirm) {
            this.setData({
              content: draft.content || '',
              category: draft.category || '生活',
              remindTimeText: draft.remindTimeText || ''
            })
          } else {
            wx.removeStorageSync(DRAFT_KEY)
          }
        }
      })
    }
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

  hasInputContent() {
    return (
      this.data.content.trim() ||
      this.data.category.trim() !== '生活' ||
      this.data.remindTimeText.trim()
    )
  },

  getDraftData() {
    return {
      content: this.data.content.trim(),
      category: this.data.category.trim() || '生活',
      remindTimeText: this.data.remindTimeText.trim()
    }
  },

  saveDraft() {
    if (!this.hasInputContent()) {
      wx.showToast({
        title: '没有可保存的内容',
        icon: 'none'
      })
      return
    }

    wx.setStorageSync(
      DRAFT_KEY,
      this.getDraftData()
    )

    wx.showToast({
      title: '草稿已保存',
      icon: 'success'
    })
  },

  async onCreateMemo() {
    if (this.creating) {
      return
    }

    const content = this.data.content.trim()
    const category =
      this.data.category.trim() || '生活'

    const remindTimeText =
      this.data.remindTimeText.trim()

    if (!content) {
      wx.showToast({
        title: '请输入备忘录内容',
        icon: 'none'
      })
      return
    }

    let remindAtDate = null

    if (remindTimeText) {
      remindAtDate = parseReminderTime(
        remindTimeText
      )

      if (!remindAtDate) {
        wx.showModal({
          title: '无法识别提醒时间',
          content:
            '请把提醒时间改成“明天上午”“7月12日上午9点”“今晚8点”或“10分钟后”等格式。备忘录尚未创建。',
          showCancel: false,
          confirmText: '我知道了'
        })

        return
      }
    }

    this.creating = true

    try {
      // 没有填写提醒时间：只创建普通备忘录
      if (!remindAtDate) {
        addMemo({
          content,
          category,
          remindTimeText: '',
          remindAt: '',
          reminderStatus: 'disabled'
        })

        wx.removeStorageSync(DRAFT_KEY)

        wx.showToast({
          title: '创建成功',
          icon: 'success'
        })

        this.goBackDirectly()
        return
      }

      /*
       * 必须由“创建备忘录”的点击操作直接触发订阅授权。
       * 用户同意一次，获得一条订阅消息发送资格。
       */
      const subscription =
        await requestReminderSubscription()

      const remindAt =
        remindAtDate.toISOString()

      // 用户拒绝或关闭订阅授权
      if (subscription.status !== 'accept') {
        addMemo({
          content,
          category,
          remindTimeText,
          remindAt,
          reminderStatus: 'rejected'
        })

        wx.removeStorageSync(DRAFT_KEY)

        wx.showModal({
          title: '备忘录已创建',
          content:
            '你没有同意订阅消息，因此这条备忘录不会发送微信提醒。',
          showCancel: false,
          confirmText: '确定',

          success: () => {
            this.goBackDirectly()
          }
        })

        return
      }

      // 用户已同意，先保存本地备忘录
      const memo = addMemo({
        content,
        category,
        remindTimeText,
        remindAt,
        reminderStatus: 'creating'
      })

      try {
        // 创建云端提醒任务
        const cloudResult =
          await callCreateReminder(memo)

        updateMemoReminder(memo.memoId, {
          reminderStatus: 'waiting',
          reminderTaskId:
            cloudResult.taskId || ''
        })

        wx.removeStorageSync(DRAFT_KEY)

        wx.showModal({
          title: '提醒创建成功',
          content:
            `已创建备忘录“${content}”。\n` +
            `微信提醒时间：${formatReminderTime(remindAtDate)}`,
          showCancel: false,
          confirmText: '确定',

          success: () => {
            this.goBackDirectly()
          }
        })
      } catch (cloudError) {
        console.error(
          '创建云端提醒失败：',
          cloudError
        )

        updateMemoReminder(memo.memoId, {
          reminderStatus: 'failed'
        })

        wx.removeStorageSync(DRAFT_KEY)

        wx.showModal({
          title: '备忘录已创建',
          content:
            `备忘录已经保存，但微信提醒创建失败：${
              cloudError.message || '未知错误'
            }`,
          showCancel: false,
          confirmText: '确定',

          success: () => {
            this.goBackDirectly()
          }
        })
      }
    } catch (error) {
      console.error(
        '创建备忘录失败：',
        error
      )

      wx.showToast({
        title: error.message || '创建失败',
        icon: 'none'
      })
    } finally {
      this.creating = false
    }
  },

  handleBack() {
    if (!this.hasInputContent()) {
      this.goBackDirectly()
      return
    }

    wx.showModal({
      title: '退出编辑',
      content: '是否将当前内容保存为草稿？',
      confirmText: '保存草稿',
      cancelText: '不保存',

      success: (res) => {
        if (res.confirm) {
          wx.setStorageSync(
            DRAFT_KEY,
            this.getDraftData()
          )
        } else {
          wx.removeStorageSync(DRAFT_KEY)
        }

        this.goBackDirectly()
      }
    })
  },

  goBackDirectly() {
    const pages = getCurrentPages()

    if (pages.length > 1) {
      wx.navigateBack()
    } else {
      wx.redirectTo({
        url: '/pages/memo-list/index'
      })
    }
  }
})