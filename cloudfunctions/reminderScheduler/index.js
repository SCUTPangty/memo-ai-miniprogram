// cloudfunctions/reminderScheduler/index.js

const cloud = require('wx-server-sdk')

cloud.init({
  env: cloud.DYNAMIC_CURRENT_ENV
})

const db = cloud.database()
const _ = db.command

const COLLECTION_NAME = 'reminder_tasks'

const DEFAULT_TEMPLATE_ID =
  'q9mJZlHMVvXzqbuFxiZvg1647DkpszTQMlo8DeS66HI'

const MAX_BATCH_SIZE = 20

function cleanText(value, maxLength) {
  const text = String(value || '').trim()

  if (typeof maxLength !== 'number') {
    return text
  }

  return text.slice(0, maxLength)
}

function parseDate(value) {
  if (value instanceof Date) {
    return value
  }

  const date = new Date(value)

  if (Number.isNaN(date.getTime())) {
    throw new Error('提醒时间格式无效')
  }

  return date
}

/**
 * 云函数运行环境的时区不一定是北京时间。
 * 这里固定转换为 UTC+8。
 */
function formatChinaDate(value) {
  const date = parseDate(value)

  const chinaDate = new Date(
    date.getTime() + 8 * 60 * 60 * 1000
  )

  const year = chinaDate.getUTCFullYear()
  const month = String(
    chinaDate.getUTCMonth() + 1
  ).padStart(2, '0')

  const day = String(
    chinaDate.getUTCDate()
  ).padStart(2, '0')

  const hour = String(
    chinaDate.getUTCHours()
  ).padStart(2, '0')

  const minute = String(
    chinaDate.getUTCMinutes()
  ).padStart(2, '0')

  return `${year}年${month}月${day}日 ${hour}:${minute}`
}

/**
 * 尝试领取任务。
 * 只有 waiting 状态的任务能变为 processing，
 * 避免同一任务被重复发送。
 */
async function claimTask(taskId) {
  const result = await db
    .collection(COLLECTION_NAME)
    .where({
      _id: taskId,
      status: 'waiting'
    })
    .update({
      data: {
        status: 'processing',
        processingAt: db.serverDate(),
        updatedAt: db.serverDate()
      }
    })

  return Boolean(
    result &&
    result.stats &&
    result.stats.updated === 1
  )
}

async function markTaskSent(taskId) {
  await db
    .collection(COLLECTION_NAME)
    .doc(taskId)
    .update({
      data: {
        status: 'sent',
        sentAt: db.serverDate(),
        updatedAt: db.serverDate(),
        lastError: '',
        lastErrorCode: ''
      }
    })
}

async function markTaskFailed(taskId, error) {
  const errorMessage = cleanText(
    error.errMsg ||
    error.errmsg ||
    error.message ||
    '订阅消息发送失败',
    300
  )

  const errorCode =
    error.errCode ||
    error.errcode ||
    ''

  await db
    .collection(COLLECTION_NAME)
    .doc(taskId)
    .update({
      data: {
        status: 'failed',
        failedAt: db.serverDate(),
        updatedAt: db.serverDate(),
        failCount: _.inc(1),
        lastError: errorMessage,
        lastErrorCode: String(errorCode)
      }
    })
}

async function sendReminder(task) {
  if (!task.openid) {
    throw new Error('提醒任务缺少 OPENID')
  }

  const content = cleanText(
    task.content,
    20
  )

  const category = cleanText(
    task.category || '生活',
    5
  )

  if (!content) {
    throw new Error('提醒内容为空')
  }

  const remindTime =
    formatChinaDate(task.remindAt)

  const result =
    await cloud.openapi.subscribeMessage.send({
      touser: task.openid,

      templateId:
        task.templateId ||
        DEFAULT_TEMPLATE_ID,

      page:
        task.page ||
        'pages/memo-list/index',

      data: {
        // 提醒内容
        thing2: {
          value: content
        },

        // 日程时间
        date4: {
          value: remindTime
        },

        // 日程类别
        short_thing19: {
          value: category
        }
      },

      // 当前是开发联调阶段
      miniprogramState: 'developer',

      lang: 'zh_CN'
    })

  const errCode = Number(
    result.errCode ||
    result.errcode ||
    0
  )

  if (errCode !== 0) {
    const error = new Error(
      result.errMsg ||
      result.errmsg ||
      `订阅消息发送失败，错误码：${errCode}`
    )

    error.errCode = errCode
    throw error
  }

  return result
}

// 云函数入口函数
exports.main = async (event, context) => {
  const now = new Date()

  console.log(
    '[reminderScheduler] 开始检查到期任务：',
    now.toISOString()
  )

  try {
    const queryResult = await db
      .collection(COLLECTION_NAME)
      .where({
        status: 'waiting',
        remindAt: _.lte(now)
      })
      .orderBy('remindAt', 'asc')
      .limit(MAX_BATCH_SIZE)
      .get()

    const tasks = queryResult.data || []
    const results = []

    console.log(
      `[reminderScheduler] 找到 ${tasks.length} 条到期任务`
    )

    for (const task of tasks) {
      try {
        const claimed =
          await claimTask(task._id)

        if (!claimed) {
          results.push({
            taskId: task._id,
            status: 'skipped',
            message: '任务已被处理'
          })

          continue
        }

        const sendResult =
          await sendReminder(task)

        await markTaskSent(task._id)

        console.log(
          '[reminderScheduler] 发送成功：',
          task._id,
          sendResult
        )

        results.push({
          taskId: task._id,
          memoId: task.memoId,
          status: 'sent'
        })
      } catch (error) {
        console.error(
          '[reminderScheduler] 发送失败：',
          task._id,
          error
        )

        await markTaskFailed(
          task._id,
          error
        )

        results.push({
          taskId: task._id,
          memoId: task.memoId,
          status: 'failed',
          errorCode:
            error.errCode ||
            error.errcode ||
            '',
          message:
            error.errMsg ||
            error.errmsg ||
            error.message ||
            '发送失败'
        })
      }
    }

    return {
      success: true,
      checkedAt: now.toISOString(),
      dueCount: tasks.length,
      results
    }
  } catch (error) {
    console.error(
      '[reminderScheduler] 检查任务失败：',
      error
    )

    return {
      success: false,
      checkedAt: now.toISOString(),
      message:
        error.message ||
        '检查提醒任务失败'
    }
  }
}