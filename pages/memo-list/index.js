// pages/memo-list/index.js

const {
  getMemos,
  saveMemos
} = require('../../services/memoService')

Page({
  data: {
    memos: [],
    filteredMemos: [],
    currentFilter: 'all',

    // 防止连续点击多次打开 AI
    openingAgent: false,

    stats: {
      all: 0,
      pending: 0,
      completed: 0
    }
  },

  onLoad() {
    this.loadMemos()
  },

  onShow() {
    // 从微信 AI 返回页面后恢复按钮状态
    this.setData({
      openingAgent: false
    })

    this.loadMemos()
  },

  loadMemos() {
    const storedMemos = getMemos()
    const memos = Array.isArray(storedMemos)
      ? storedMemos
      : []

    const pendingMemos = memos.filter(item => {
      return item.status !== 'completed'
    })

    const completedMemos = memos.filter(item => {
      return item.status === 'completed'
    })

    this.setData({
      memos,

      stats: {
        all: memos.length,
        pending: pendingMemos.length,
        completed: completedMemos.length
      }
    })

    this.applyFilter(
      this.data.currentFilter
    )
  },

  applyFilter(filter) {
    const memos = this.data.memos || []
    let filteredMemos = []

    if (filter === 'pending') {
      filteredMemos = memos.filter(item => {
        return item.status !== 'completed'
      })
    } else if (filter === 'completed') {
      filteredMemos = memos.filter(item => {
        return item.status === 'completed'
      })
    } else {
      filteredMemos = memos
      filter = 'all'
    }

    filteredMemos =
      filteredMemos.slice().reverse()

    this.setData({
      currentFilter: filter,
      filteredMemos
    })
  },

  onFilterTap(e) {
    const filter =
      e.currentTarget.dataset.filter

    if (!filter) {
      return
    }

    this.applyFilter(filter)
  },

  /**
   * 打开微信原生小程序 AI 界面。
   *
   * 用户进入后可以说：
   * “明天16:43提醒我抢票”
   * “我还有什么没完成”
   * “把买洗衣液标记为完成”
   */
  openWechatAI() {
    if (this.data.openingAgent) {
      return
    }

    /*
     * 某些开发者工具版本、微信版本或账号
     * 可能暂时没有小程序 AI 接口。
     */
    if (
      typeof wx.checkIsSupportAgent !==
        'function' ||
      typeof wx.openAgent !== 'function'
    ) {
      wx.showModal({
        title: '暂不支持微信 AI',
        content:
          '当前微信版本、设备或账号暂不支持打开小程序 AI。请升级微信后使用真机体验版测试。',
        showCancel: false,
        confirmText: '我知道了'
      })

      return
    }

    this.setData({
      openingAgent: true
    })

    wx.checkIsSupportAgent({
      success: res => {
        if (!res || !res.isSupport) {
          this.setData({
            openingAgent: false
          })

          wx.showModal({
            title: '暂不支持微信 AI',
            content:
              '当前设备或微信账号暂未开放小程序 AI 能力，可以继续使用黄色加号手动创建备忘录。',
            showCancel: false,
            confirmText: '我知道了'
          })

          return
        }

        const stats =
          this.data.stats || {
            all: 0,
            pending: 0,
            completed: 0
          }

        /*
         * 把当前页面状态传给微信 AI，
         * 帮助它理解用户正在使用备忘录功能。
         */
        const context =
          `用户当前位于备忘录列表页面。` +
          `共有${stats.all}条备忘录，` +
          `其中${stats.pending}条未完成，` +
          `${stats.completed}条已完成。` +
          `你可以调用memo Skill帮助用户添加、查询、完成或删除备忘录。` +
          `用户表达提醒时间时，需要创建微信订阅消息提醒。`

        wx.openAgent({
          context,

          success: () => {
            this.setData({
              openingAgent: false
            })
          },

          fail: err => {
            console.error(
              '打开微信 AI 失败：',
              err
            )

            this.setData({
              openingAgent: false
            })

            wx.showModal({
              title: '无法打开微信 AI',
              content:
                err && err.errMsg
                  ? err.errMsg
                  : '微信 AI 打开失败，请稍后重新尝试。',
              showCancel: false,
              confirmText: '确定'
            })
          },

          complete: () => {
            if (this.data.openingAgent) {
              this.setData({
                openingAgent: false
              })
            }
          }
        })
      },

      fail: err => {
        console.error(
          '检查微信 AI 支持状态失败：',
          err
        )

        this.setData({
          openingAgent: false
        })

        wx.showModal({
          title: '检查失败',
          content:
            err && err.errMsg
              ? err.errMsg
              : '暂时无法检查微信 AI 是否可用，请稍后重试。',
          showCancel: false,
          confirmText: '确定'
        })
      }
    })
  },

  goCreatePage() {
    wx.navigateTo({
      url: '/pages/memo-create/index',

      fail: err => {
        console.error(
          '进入新建备忘录页失败：',
          err
        )

        wx.showToast({
          title: '无法打开新建页面',
          icon: 'none'
        })
      }
    })
  },

  toggleComplete(e) {
    const memoId =
      e.currentTarget.dataset.id

    if (!memoId) {
      wx.showToast({
        title: '没有找到该备忘录',
        icon: 'none'
      })

      return
    }

    const memos =
      this.data.memos.map(item => {
        if (item.memoId !== memoId) {
          return item
        }

        const isCompleted =
          item.status === 'completed'

        return {
          ...item,

          status: isCompleted
            ? 'pending'
            : 'completed',

          completedAt: isCompleted
            ? null
            : new Date().toISOString()
        }
      })

    saveMemos(memos)
    this.loadMemos()
  },

  deleteMemo(e) {
    const memoId =
      e.currentTarget.dataset.id

    if (!memoId) {
      wx.showToast({
        title: '没有找到该备忘录',
        icon: 'none'
      })

      return
    }

    const targetMemo =
      this.data.memos.find(item => {
        return item.memoId === memoId
      })

    wx.showModal({
      title: '删除备忘录',

      content: targetMemo
        ? `确定删除“${targetMemo.content}”吗？`
        : '确定删除这条备忘录吗？',

      confirmText: '删除',
      confirmColor: '#d66a5d',
      cancelText: '取消',

      success: res => {
        if (!res.confirm) {
          return
        }

        const memos =
          this.data.memos.filter(item => {
            return item.memoId !== memoId
          })

        saveMemos(memos)
        this.loadMemos()

        wx.showToast({
          title: '已删除',
          icon: 'success'
        })
      }
    })
  }
})