const { getMemos, saveMemos } = require('./memoStore')

async function deleteMemo(args) {
  const memoId = args.memoId || ''
  const keyword = args.keyword || ''

  const memos = getMemos()
  let targetIndex = -1

  // 1. 优先按 memoId 精确删除
  if (memoId) {
    targetIndex = memos.findIndex(item => item.memoId === memoId)
  }

  // 2. 没有 memoId 时，才按 keyword 模糊删除
  if (targetIndex === -1 && keyword) {
    for (let i = memos.length - 1; i >= 0; i--) {
      const item = memos[i]
      if (item.content.includes(keyword)) {
        targetIndex = i
        break
      }
    }
  }

  if (targetIndex === -1) {
    return {
      isError: false,
      content: [
        { type: 'text', text: '没有找到对应的待办。' }
      ],
      structuredContent: {
        deleted: false
      }
    }
  }

  const deletedMemo = memos.splice(targetIndex, 1)[0]
  saveMemos(memos)

  return {
    isError: false,
    content: [
      { type: 'text', text: `已删除待办：“${deletedMemo.content}”。` }
    ],
    structuredContent: {
      deleted: true,
      memo: deletedMemo
    }
  }
}

module.exports = deleteMemo