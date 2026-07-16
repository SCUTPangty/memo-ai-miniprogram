// skills/memo-skill/apis/addMemo.js

const {
  getMemos,
  saveMemos,
  generateId
} = require('./memoStore')

const {
  parseReminderTime,
  formatReminderTime
} = require('./reminderTime')

const TEMPLATE_ID =
  'q9mJZlHMVvXzqbuFxiZvg1647DkpszTQMlo8DeS66HI'

const CLOUD_ENV_ID =
  'cloud1-d0gn0a5rif71dbaf0'

let cloudInitialized = false

function createTextContent(text) {
  return [
    {
      type: 'text',
      text
    }
  ]
}

function updateStoredMemo(memoId, patch = {}) {
  const memos = getMemos()

  let updatedMemo = null

  const updatedMemos = memos.map((memo) => {
    if (memo.memoId !== memoId) {
      return memo
    }

    updatedMemo = {
      ...memo,
      ...patch
    }

    return updatedMemo
  })

  saveMemos(updatedMemos)

  return updatedMemo
}

/**
 * AI Skill 有自己独立的运行环境。
 * 不能只依赖 app.js 中执行过的 wx.cloud.init()。
 */
function ensureCloudInitialized() {
  if (
    !wx.cloud ||
    typeof wx.cloud.init !== 'function'
  ) {
    throw new Error(
      '当前运行环境不支持微信云开发'
    )
  }

  if (cloudInitialized) {
    return
  }

  wx.cloud.init({
    env: CLOUD_ENV_ID,
    traceUser: true
  })

  cloudInitialized = true

  console.log(
    '[memo-skill/addMemo] 云开发初始化完成：',
    CLOUD_ENV_ID
  )
}

function requestReminderSubscription() {
  return new Promise((resolve) => {
    if (
      typeof wx.requestSubscribeMessage !==
      'function'
    ) {
      resolve({
        status: 'error',
        error: new Error(
          '当前运行环境不支持订阅消息授权'
        )
      })

      return
    }

    wx.requestSubscribeMessage({
      tmplIds: [
        TEMPLATE_ID
      ],

      success(res) {
        resolve({
          status:
            res[TEMPLATE_ID] ||
            'unknown',

          rawResult: res
        })
      },

      fail(error) {
        console.error(
          '[memo-skill/addMemo] 订阅消息授权失败：',
          error
        )

        resolve({
          status: 'error',
          error
        })
      }
    })
  })
}

function callCreateReminder(memo) {
  return new Promise((resolve, reject) => {
    try {
      /*
       * 必须先在 Skill 环境中单独初始化。
       */
      ensureCloudInitialized()
    } catch (error) {
      reject(error)
      return
    }

    if (
      typeof wx.cloud.callFunction !==
      'function'
    ) {
      reject(
        new Error(
          '当前运行环境不支持云函数调用'
        )
      )

      return
    }

    wx.cloud.callFunction({
      name: 'createReminder',

      data: {
        memoId: memo.memoId,
        content: memo.content,
        category: memo.category,
        remindTimeText:
          memo.remindTimeText,
        remindAt:
          memo.remindAt
      },

      success(res) {
        const result = res.result

        if (
          !result ||
          result.success !== true
        ) {
          reject(
            new Error(
              result && result.message
                ? result.message
                : '云端提醒任务创建失败'
            )
          )

          return
        }

        resolve(result)
      },

      fail(error) {
        console.error(
          '[memo-skill/addMemo] createReminder 调用失败：',
          error
        )

        reject(error)
      }
    })
  })
}

function buildReminderResult({
  requested,
  status,
  remindAt = '',
  displayTime = '',
  taskId = ''
}) {
  return {
    requested,
    status,
    remindAt,
    displayTime,
    taskId
  }
}

async function addMemo(args = {}) {
  const content =
    String(args.content || '').trim()

  const category =
    String(args.category || '生活').trim() ||
    '生活'

  const remindTimeText =
    String(args.remindTimeText || '').trim()

  if (!content) {
    return {
      isError: true,

      content: createTextContent(
        '没有识别到需要记录的备忘录内容，请重新说明要记录什么。'
      )
    }
  }

  /*
   * 没有提醒时间：
   * 只创建普通备忘录。
   */
  if (!remindTimeText) {
    const memo = {
      memoId: generateId(),
      content,
      category,
      remindTimeText: '',
      remindAt: '',
      reminderStatus: 'disabled',
      reminderTaskId: '',
      status: 'pending',
      createdAt: new Date().toISOString(),
      completedAt: null
    }

    const memos = getMemos()

    memos.push(memo)
    saveMemos(memos)

    return {
      isError: false,

      content: createTextContent(
        `已帮你记录备忘录：${content}。`
      ),

      structuredContent: {
        memo,

        reminder: buildReminderResult({
          requested: false,
          status: 'disabled'
        })
      }
    }
  }

  /*
   * 解析实际提醒时间。
   */
  const remindAtDate =
    parseReminderTime(remindTimeText)

  if (!remindAtDate) {
    return {
      isError: true,

      content: createTextContent(
        `已经识别到事项“${content}”，但无法识别提醒时间“${remindTimeText}”。请使用“今天16:43”“明天下午三点”“30分钟后”或“明天16:43左右”等格式。`
      ),

      structuredContent: {
        reminder: buildReminderResult({
          requested: true,
          status: 'failed'
        })
      }
    }
  }

  const remindAt =
    remindAtDate.toISOString()

  const displayTime =
    formatReminderTime(remindAtDate)

  /*
   * 申请一次性订阅消息授权。
   */
  const subscription =
    await requestReminderSubscription()

  /*
   * 用户未同意，或授权接口调用失败。
   */
  if (subscription.status !== 'accept') {
    const reminderStatus =
      subscription.status === 'error'
        ? 'failed'
        : 'rejected'

    const memo = {
      memoId: generateId(),
      content,
      category,
      remindTimeText,
      remindAt,
      reminderStatus,
      reminderTaskId: '',
      status: 'pending',
      createdAt: new Date().toISOString(),
      completedAt: null
    }

    const memos = getMemos()

    memos.push(memo)
    saveMemos(memos)

    const message =
      reminderStatus === 'rejected'
        ? (
          `已帮你记录备忘录：${content}。` +
          `你没有同意微信订阅消息，因此不会在${displayTime}发送微信提醒。`
        )
        : (
          `已帮你记录备忘录：${content}。` +
          `订阅消息授权失败，因此暂时无法在${displayTime}发送微信提醒。`
        )

    return {
      isError: false,

      content: createTextContent(
        message
      ),

      structuredContent: {
        memo,

        reminder: buildReminderResult({
          requested: true,
          status: reminderStatus,
          remindAt,
          displayTime
        })
      }
    }
  }

  /*
   * 用户同意授权。
   * 先保存本地备忘录。
   */
  const memo = {
    memoId: generateId(),
    content,
    category,
    remindTimeText,
    remindAt,
    reminderStatus: 'creating',
    reminderTaskId: '',
    status: 'pending',
    createdAt: new Date().toISOString(),
    completedAt: null
  }

  const memos = getMemos()

  memos.push(memo)
  saveMemos(memos)

  try {
    /*
     * 调用 createReminder，
     * 在 reminder_tasks 中创建 waiting 任务。
     */
    const cloudResult =
      await callCreateReminder(memo)

    const taskId =
      String(cloudResult.taskId || '')

    const updatedMemo =
      updateStoredMemo(
        memo.memoId,
        {
          reminderStatus: 'waiting',
          reminderTaskId: taskId
        }
      ) || {
        ...memo,
        reminderStatus: 'waiting',
        reminderTaskId: taskId
      }

    return {
      isError: false,

      content: createTextContent(
        `已帮你记录备忘录：${content}。微信提醒已经设置成功，实际提醒时间为${displayTime}。`
      ),

      structuredContent: {
        memo: updatedMemo,

        reminder: buildReminderResult({
          requested: true,
          status: 'waiting',
          remindAt,
          displayTime,
          taskId
        })
      }
    }
  } catch (error) {
    console.error(
      '[memo-skill/addMemo] 创建云端提醒失败：',
      error
    )

    const updatedMemo =
      updateStoredMemo(
        memo.memoId,
        {
          reminderStatus: 'failed',
          reminderTaskId: ''
        }
      ) || {
        ...memo,
        reminderStatus: 'failed',
        reminderTaskId: ''
      }

    const errorMessage =
      error &&
      (
        error.errMsg ||
        error.message
      )
        ? (
          error.errMsg ||
          error.message
        )
        : '未知错误'

    return {
      isError: false,

      content: createTextContent(
        `已帮你记录备忘录：${content}。但是微信提醒创建失败，计划提醒时间为${displayTime}。错误信息：${errorMessage}`
      ),

      structuredContent: {
        memo: updatedMemo,

        reminder: buildReminderResult({
          requested: true,
          status: 'failed',
          remindAt,
          displayTime
        })
      }
    }
  }
}

module.exports = addMemo