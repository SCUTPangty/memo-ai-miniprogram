const addMemo = require('../../skills/memo-skill/apis/addMemo')
const queryMemo = require('../../skills/memo-skill/apis/queryMemo')
const completeMemo = require('../../skills/memo-skill/apis/completeMemo')
const deleteMemo = require('../../skills/memo-skill/apis/deleteMemo')
const { getMemos, clearMemos } = require('../../skills/memo-skill/apis/memoStore')

Page({
  data: {
    content: '',
    category: '生活',
    remindTimeText: '',
    priority: 'normal',

    categoryOptions: ['生活', '购物', '学习', '工作', '人情', '游戏'],
    categoryIndex: 0,

    priorityOptions: ['normal', 'low', 'high'],
    priorityIndex: 0,

    filterStatus: 'all',
    memoList: [],

    totalCount: 0,
    pendingCount: 0,
    completedCount: 0,

    resultText: '等待操作'
  },

  onLoad() {
    this.refreshMemoList()
  },

  onShow() {
    const voiceText = wx.getStorageSync('VOICE_INPUT_TEXT')
  
    if (voiceText) {
      this.setData({
        content: voiceText,
        resultText: `已从语音识别填入内容：${voiceText}`
      })
  
      wx.removeStorageSync('VOICE_INPUT_TEXT')
    }
  
    this.refreshMemoList()
  },

  onContentInput(e) {
    this.setData({
      content: e.detail.value
    })
  },

  onTimeInput(e) {
    this.setData({
      remindTimeText: e.detail.value
    })
  },

  onCategoryChange(e) {
    const index = Number(e.detail.value)
    this.setData({
      categoryIndex: index,
      category: this.data.categoryOptions[index]
    })
  },

  onPriorityChange(e) {
    const index = Number(e.detail.value)
    this.setData({
      priorityIndex: index,
      priority: this.data.priorityOptions[index]
    })
  },

  goVoiceInput() {
    wx.navigateTo({
      url: '/pages/voiceTest/voiceTest'
    })
  },

  formatMemo(item) {
    const statusText = item.status === 'completed' ? '已完成' : '未完成'
    const priorityTextMap = {
      low: '低',
      normal: '普通',
      high: '高'
    }

    return {
      memoId: item.memoId,
      content: item.content,
      category: item.category || '生活',
      remindTimeText: item.remindTimeText || '无提醒时间',
      priority: item.priority || 'normal',
      priorityText: priorityTextMap[item.priority] || '普通',
      status: item.status,
      statusText,
      createdAt: item.createdAt || '',
      completedAt: item.completedAt || ''
    }
  },

  refreshMemoList(status) {
    const filterStatus = status || this.data.filterStatus
    const allMemos = getMemos()

    const pendingCount = allMemos.filter(item => item.status === 'pending').length
    const completedCount = allMemos.filter(item => item.status === 'completed').length

    let list = allMemos.slice()

    if (filterStatus !== 'all') {
      list = list.filter(item => item.status === filterStatus)
    }

    // 最新的显示在最上面
    list = list.reverse().map(item => this.formatMemo(item))

    this.setData({
      memoList: list,
      totalCount: allMemos.length,
      pendingCount,
      completedCount,
      filterStatus
    })
  },

  async handleAddMemo() {
    const content = this.data.content.trim()

    if (!content) {
      wx.showToast({
        title: '内容不能为空',
        icon: 'none'
      })
      return
    }

    const res = await addMemo({
      content,
      category: this.data.category,
      remindTimeText: this.data.remindTimeText,
      priority: this.data.priority
    })

    this.setData({
      content: '',
      remindTimeText: '',
      resultText: this.getResultText(res)
    })

    this.refreshMemoList()
  },

  async handleQueryAllMemo() {
    const res = await queryMemo({
      category: '',
      status: 'all'
    })

    this.setData({
      resultText: this.getResultText(res)
    })

    this.refreshMemoList('all')
  },

  async handleQueryPendingMemo() {
    const res = await queryMemo({
      category: '',
      status: 'pending'
    })

    this.setData({
      resultText: this.getResultText(res)
    })

    this.refreshMemoList('pending')
  },

  async handleQueryCompletedMemo() {
    const res = await queryMemo({
      category: '',
      status: 'completed'
    })

    this.setData({
      resultText: this.getResultText(res)
    })

    this.refreshMemoList('completed')
  },

  handleSwitchFilter(e) {
    const status = e.currentTarget.dataset.status
    this.refreshMemoList(status)
  },

  async handleCompleteById(e) {
    const memoId = e.currentTarget.dataset.id

    const res = await completeMemo({
      memoId
    })

    this.setData({
      resultText: this.getResultText(res)
    })

    this.refreshMemoList()
  },

  async handleDeleteById(e) {
    const memoId = e.currentTarget.dataset.id
    const content = e.currentTarget.dataset.content

    wx.showModal({
      title: '确认删除',
      content: `确定删除“${content}”吗？`,
      success: async (modalRes) => {
        if (!modalRes.confirm) {
          return
        }

        const res = await deleteMemo({
          memoId
        })

        this.setData({
          resultText: this.getResultText(res)
        })

        this.refreshMemoList()
      }
    })
  },

  handleClearMemos() {
    wx.showModal({
      title: '清空测试数据',
      content: '确定要清空所有本地备忘录吗？',
      success: (res) => {
        if (!res.confirm) {
          return
        }

        clearMemos()

        this.setData({
          resultText: '已清空所有本地测试备忘录。'
        })

        this.refreshMemoList('all')
      }
    })
  },

  getResultText(res) {
    if (!res || !res.content || !res.content[0]) {
      return JSON.stringify(res, null, 2)
    }

    return res.content[0].text
  }
})