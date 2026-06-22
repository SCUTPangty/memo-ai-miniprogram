const { getMemos, saveMemos } = require('../../services/memoService')

Page({
  data: {
    memos: [],
    filteredMemos: [],
    currentFilter: 'all',
    stats: {
      all: 0,
      pending: 0,
      completed: 0
    }
  },

  onShow() {
    this.loadMemos()
  },

  loadMemos() {
    const memos = getMemos() || []

    const pending = memos.filter(item => item.status !== 'completed')
    const completed = memos.filter(item => item.status === 'completed')

    this.setData({
      memos,
      stats: {
        all: memos.length,
        pending: pending.length,
        completed: completed.length
      }
    })

    this.applyFilter(this.data.currentFilter)
  },

  applyFilter(filter) {
    const memos = this.data.memos || []
    let filteredMemos = []

    if (filter === 'all') {
      filteredMemos = memos
    } else if (filter === 'pending') {
      filteredMemos = memos.filter(item => item.status !== 'completed')
    } else if (filter === 'completed') {
      filteredMemos = memos.filter(item => item.status === 'completed')
    }

    filteredMemos = filteredMemos.slice().reverse()

    this.setData({
      currentFilter: filter,
      filteredMemos
    })
  },

  onFilterTap(e) {
    const filter = e.currentTarget.dataset.filter
    this.applyFilter(filter)
  },

  goCreatePage() {
    wx.navigateTo({
      url: '/pages/memo-create/index'
    })
  },

  toggleComplete(e) {
    const memoId = e.currentTarget.dataset.id

    const memos = this.data.memos.map(item => {
      if (item.memoId === memoId) {
        const isCompleted = item.status === 'completed'

        return {
          ...item,
          status: isCompleted ? 'pending' : 'completed',
          completedAt: isCompleted ? null : new Date().toISOString()
        }
      }

      return item
    })

    saveMemos(memos)
    this.loadMemos()
  },

  deleteMemo(e) {
    const memoId = e.currentTarget.dataset.id

    wx.showModal({
      title: '确认删除',
      content: '确定删除这条备忘录吗？',
      success: (res) => {
        if (!res.confirm) return

        const memos = this.data.memos.filter(item => item.memoId !== memoId)

        saveMemos(memos)
        this.loadMemos()

        wx.showToast({
          title: '删除成功',
          icon: 'success'
        })
      }
    })
  }
})