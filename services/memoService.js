const STORAGE_KEY = 'MEMO_LIST'

function getMemos() {
  return wx.getStorageSync(STORAGE_KEY) || []
}

function saveMemos(memos) {
  wx.setStorageSync(STORAGE_KEY, memos)
}

function generateId() {
  return 'memo_' + Date.now() + '_' + Math.floor(Math.random() * 10000)
}

function addMemo(data) {
  const memos = getMemos()

  const memo = {
    memoId: generateId(),
    content: data.content || '',
    category: data.category || '生活',
    remindTimeText: data.remindTimeText || '',
    priority: data.priority || 'normal',
    status: 'pending',
    createdAt: new Date().toISOString(),
    completedAt: null
  }

  memos.push(memo)
  saveMemos(memos)

  return memo
}

function clearMemos() {
  wx.removeStorageSync(STORAGE_KEY)
}

module.exports = {
  getMemos,
  saveMemos,
  addMemo,
  clearMemos
}