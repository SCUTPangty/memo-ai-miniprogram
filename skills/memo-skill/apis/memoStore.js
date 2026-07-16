const STORAGE_KEY = 'MEMO_LIST'

function normalizeMemo(memo) {
  if (!memo || typeof memo !== 'object') {
    return null
  }

  // 丢弃旧数据中的 priority 字段
  const {
    priority,
    ...cleanMemo
  } = memo

  return cleanMemo
}

function getMemos() {
  const storedValue = wx.getStorageSync(STORAGE_KEY)

  if (!Array.isArray(storedValue)) {
    return []
  }

  const cleanedMemos = storedValue
    .map(normalizeMemo)
    .filter(Boolean)

  // 将清理后的数据重新保存，彻底移除旧 priority 字段
  wx.setStorageSync(STORAGE_KEY, cleanedMemos)

  return cleanedMemos
}

function saveMemos(memos) {
  const cleanedMemos = Array.isArray(memos)
    ? memos.map(normalizeMemo).filter(Boolean)
    : []

  wx.setStorageSync(STORAGE_KEY, cleanedMemos)
}

function generateId() {
  return `memo_${Date.now()}_${Math.floor(Math.random() * 10000)}`
}

module.exports = {
  getMemos,
  saveMemos,
  generateId
}