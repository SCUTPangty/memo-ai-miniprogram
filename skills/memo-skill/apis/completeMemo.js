const { getMemos, saveMemos } = require('./memoStore')

async function completeMemo(args) {
  const memoId = args.memoId || ''
  const keyword = args.keyword || ''

  const memos = getMemos()
  let targetIndex = -1

  // 1. 优先按 memoId 精确匹配
  if (memoId) {
    targetIndex = memos.findIndex(item => {
      return item.memoId === memoId && item.status === 'pending'
    })
  }

  // 2. 没有 memoId 时，才按 keyword 模糊匹配
  if (targetIndex === -1 && keyword) {
    for (let i = memos.length - 1; i >= 0; i--) {
      const item = memos[i]
      if (item.status === 'pending' && item.content.includes(keyword)) {
        targetIndex = i
        break
      }
    }
  }

  if (targetIndex === -1) {
    return {
      isError: false,
      content: [
        { type: 'text', text: '没有找到对应的未完成待办。' }
      ],
      structuredContent: {
        matched: false
      }
    }
  }

  const target = memos[targetIndex]
  target.status = 'completed'
  target.completedAt = new Date().toISOString()

  saveMemos(memos)

  return {
    isError: false,
    content: [
      { type: 'text', text: `已将“${target.content}”标记为完成。` }
    ],
    structuredContent: {
      matched: true,
      memo: target
    }
  }
}

module.exports = completeMemo