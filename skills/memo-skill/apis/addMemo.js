const { getMemos, saveMemos, generateId } = require('./memoStore')

async function addMemo(args) {
  const content = args.content || ''
  const category = args.category || '生活'
  const remindTimeText = args.remindTimeText || ''
  const priority = args.priority || 'normal'

  if (!content) {
    return {
      isError: true,
      content: [
        { type: 'text', text: '没有识别到要记录的待办内容，请重新说一遍。' }
      ]
    }
  }

  const memo = {
    memoId: generateId(),
    content,
    category,
    remindTimeText,
    priority,
    status: 'pending',
    createdAt: new Date().toISOString(),
    completedAt: null
  }

  const memos = getMemos()
  memos.push(memo)
  saveMemos(memos)

  return {
    isError: false,
    content: [
      {
        type: 'text',
        text: `已帮你记录待办：${content}${remindTimeText ? '，提醒时间：' + remindTimeText : ''}。`
      }
    ],
    structuredContent: {
      memo
    }
  }
}

module.exports = addMemo