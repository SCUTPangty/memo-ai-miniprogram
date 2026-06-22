const { getMemos } = require('./memoStore')

async function queryMemo(args) {
  const category = args.category || ''
  const status = args.status || 'pending'

  let memos = getMemos()

  if (status && status !== 'all') {
    memos = memos.filter(item => item.status === status)
  }

  if (category) {
    memos = memos.filter(item => item.category === category)
  }

  // 最新的放前面
  memos = memos.slice().reverse()

  if (memos.length === 0) {
    return {
      isError: false,
      content: [
        { type: 'text', text: '目前没有找到符合条件的待办。' }
      ],
      structuredContent: {
        memos: [],
        total: 0
      }
    }
  }

  const text = memos
    .map((item, index) => {
      const timeText = item.remindTimeText ? `（${item.remindTimeText}）` : ''
      const statusText = item.status === 'completed' ? '已完成' : '未完成'
      return `${index + 1}. ${item.content}${timeText} - ${statusText}`
    })
    .join('\n')

  return {
    isError: false,
    content: [
      {
        type: 'text',
        text: `找到 ${memos.length} 条待办：\n${text}`
      }
    ],
    structuredContent: {
      memos,
      total: memos.length
    }
  }
}

module.exports = queryMemo