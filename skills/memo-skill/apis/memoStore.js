const STORAGE_KEY = 'MEMO_LIST'

function getMemos() {
  return wx.getStorageSync(STORAGE_KEY) || []
}

function saveMemos(memos) {
  wx.setStorageSync(STORAGE_KEY, memos)
}

function clearMemos() {
  wx.removeStorageSync(STORAGE_KEY)
}

function generateId() {
  return 'memo_' + Date.now() + '_' + Math.floor(Math.random() * 10000)
}

module.exports = {
  getMemos,
  saveMemos,
  clearMemos,
  generateId
}