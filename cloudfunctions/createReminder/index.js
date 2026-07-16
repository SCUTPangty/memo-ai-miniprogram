// cloudfunctions/createReminder/index.js

const cloud = require('wx-server-sdk')

cloud.init({
  env: cloud.DYNAMIC_CURRENT_ENV
})

const db = cloud.database()

const COLLECTION_NAME = 'reminder_tasks'

const TEMPLATE_ID =
  'q9mJZlHMVvXzqbuFxiZvg1647DkpszTQMlo8DeS66HI'

function cleanText(value) {
  return String(value || '').trim()
}

function parseRemindAt(value) {
  const remindAtText = cleanText(value)

  if (!remindAtText) {
    throw new Error('缺少提醒时间 remindAt')
  }

  const remindAt = new Date(remindAtText)

  if (Number.isNaN(remindAt.getTime())) {
    throw new Error('提醒时间格式无效')
  }

  return remindAt
}

// 云函数入口函数
exports.main = async (event = {}) => {
  try {
    const wxContext = cloud.getWXContext()

    const openid = cleanText(wxContext.OPENID)
    const memoId = cleanText(event.memoId)
    const content = cleanText(event.content)
    const category = cleanText(event.category) || '生活'
    const remindTimeText = cleanText(event.remindTimeText)
    const remindAt = parseRemindAt(event.remindAt)

    if (!openid) {
      return {
        success: false,
        code: 'NO_OPENID',
        message: '没有获取到当前用户的 OPENID'
      }
    }

    if (!memoId) {
      return {
        success: false,
        code: 'NO_MEMO_ID',
        message: '缺少备忘录 ID'
      }
    }

    if (!content) {
      return {
        success: false,
        code: 'NO_CONTENT',
        message: '提醒内容不能为空'
      }
    }

    if (remindAt.getTime() <= Date.now()) {
      return {
        success: false,
        code: 'TIME_ALREADY_PASSED',
        message: '提醒时间必须晚于当前时间'
      }
    }

    const addResult = await db.collection(COLLECTION_NAME).add({
      data: {
        openid,
        memoId,
        content,
        category,
        remindTimeText,
        remindAt,

        templateId: TEMPLATE_ID,
        page: 'pages/memo-list/index',

        // waiting：等待后续定时云函数发送
        status: 'waiting',

        createdAt: db.serverDate(),
        updatedAt: db.serverDate(),

        sentAt: null,
        cancelledAt: null,

        failCount: 0,
        lastError: ''
      }
    })

    return {
      success: true,
      message: '提醒任务创建成功',
      taskId: addResult._id,

      reminder: {
        memoId,
        content,
        category,
        remindTimeText,
        remindAt: remindAt.toISOString(),
        status: 'waiting'
      }
    }
  } catch (error) {
    console.error('[createReminder] 创建提醒任务失败：', error)

    return {
      success: false,
      code: 'CREATE_REMINDER_FAILED',
      message: error.message || '创建提醒任务失败'
    }
  }
}