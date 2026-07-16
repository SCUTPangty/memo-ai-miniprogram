// services/memoService.js

const STORAGE_KEY = 'MEMO_LIST'

const CHINESE_DIGITS = {
  零: 0,
  〇: 0,
  一: 1,
  二: 2,
  两: 2,
  三: 3,
  四: 4,
  五: 5,
  六: 6,
  七: 7,
  八: 8,
  九: 9
}

/**
 * 支持：
 * 15
 * 1.5
 * 十五
 * 二十
 * 四十五
 * 两
 */
const NUMBER_PATTERN =
  '(?:\\d+(?:\\.\\d+)?|[零〇一二两三四五六七八九十]+)'

function normalizeMemo(memo) {
  if (!memo || typeof memo !== 'object') {
    return null
  }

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

function addMemo(data = {}) {
  const content = String(data.content || '').trim()
  const remindAt = String(data.remindAt || '').trim()

  if (!content) {
    throw new Error('备忘录内容不能为空')
  }

  const memo = {
    memoId: generateId(),

    content,

    category:
      String(data.category || '生活').trim() ||
      '生活',

    remindTimeText:
      String(data.remindTimeText || '').trim(),

    // 绝对提醒时间
    remindAt,

    /*
     * disabled：没有提醒
     * creating：正在创建云端提醒
     * waiting：等待发送
     * rejected：用户拒绝订阅
     * failed：云端提醒创建失败
     */
    reminderStatus:
      String(data.reminderStatus || '').trim() ||
      (remindAt ? 'creating' : 'disabled'),

    reminderTaskId: '',

    status: 'pending',
    createdAt: new Date().toISOString(),
    completedAt: null
  }

  const memos = getMemos()

  memos.push(memo)
  saveMemos(memos)

  return memo
}

function updateMemoReminder(memoId, patch = {}) {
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

function clearMemos() {
  wx.removeStorageSync(STORAGE_KEY)
}

/**
 * 把阿拉伯数字或简单中文数字转换成 Number。
 *
 * 支持：
 * 15
 * 1.5
 * 十
 * 十五
 * 二十
 * 四十五
 * 两
 * 半
 */
function chineseNumberToNumber(value) {
  const text = String(value || '')
    .trim()
    .replace(/个/g, '')

  if (!text) {
    return null
  }

  if (text === '半') {
    return 0.5
  }

  // 阿拉伯整数或小数
  if (/^\d+(?:\.\d+)?$/.test(text)) {
    return Number(text)
  }

  // 十、十五、二十、四十五
  if (text.includes('十')) {
    const parts = text.split('十')

    const tens = parts[0]
      ? CHINESE_DIGITS[parts[0]]
      : 1

    const ones = parts[1]
      ? CHINESE_DIGITS[parts[1]]
      : 0

    if (
      typeof tens !== 'number' ||
      typeof ones !== 'number'
    ) {
      return null
    }

    return tens * 10 + ones
  }

  // 一、二、九，也支持二〇二六这种逐位数字
  let digits = ''

  for (const char of text) {
    if (typeof CHINESE_DIGITS[char] !== 'number') {
      return null
    }

    digits += String(CHINESE_DIGITS[char])
  }

  if (!digits) {
    return null
  }

  return Number(digits)
}

function addDays(date, amount) {
  const result = new Date(date)

  result.setDate(
    result.getDate() + amount
  )

  return result
}

/**
 * 识别“提前多少时间提醒”。
 *
 * 支持：
 * 提前15分钟
 * 提前二十分钟
 * 提前半小时
 * 提前一刻钟
 * 提前三刻钟
 * 提前1小时
 * 提前1小时20分钟
 * 提前一个半小时
 */
function parseExplicitAdvanceMinutes(text) {
  if (/提前一刻(?:钟)?/.test(text)) {
    return 15
  }

  if (/提前(?:两|二)刻(?:钟)?/.test(text)) {
    return 30
  }

  if (/提前三刻(?:钟)?/.test(text)) {
    return 45
  }

  const oneAndHalfMatch = text.match(
    new RegExp(
      `提前(${NUMBER_PATTERN})个?半小时`
    )
  )

  if (oneAndHalfMatch) {
    const hours = chineseNumberToNumber(
      oneAndHalfMatch[1]
    )

    if (hours !== null && hours >= 0) {
      return (hours + 0.5) * 60
    }
  }

  if (/提前半小时/.test(text)) {
    return 30
  }

  const hourMinuteMatch = text.match(
    new RegExp(
      `提前(${NUMBER_PATTERN})个?小时` +
      `(${NUMBER_PATTERN})分(?:钟)?`
    )
  )

  if (hourMinuteMatch) {
    const hours = chineseNumberToNumber(
      hourMinuteMatch[1]
    )

    const minutes = chineseNumberToNumber(
      hourMinuteMatch[2]
    )

    if (
      hours !== null &&
      minutes !== null &&
      hours >= 0 &&
      minutes >= 0
    ) {
      return hours * 60 + minutes
    }
  }

  const hourMatch = text.match(
    new RegExp(
      `提前(${NUMBER_PATTERN})个?小时`
    )
  )

  if (hourMatch) {
    const hours = chineseNumberToNumber(
      hourMatch[1]
    )

    if (hours !== null && hours > 0) {
      return hours * 60
    }
  }

  const minuteMatch = text.match(
    new RegExp(
      `提前(${NUMBER_PATTERN})分钟`
    )
  )

  if (minuteMatch) {
    const minutes = chineseNumberToNumber(
      minuteMatch[1]
    )

    if (minutes !== null && minutes > 0) {
      return minutes
    }
  }

  return 0
}

/**
 * 把用户输入的提醒文字转换成 Date。
 *
 * 支持示例：
 *
 * 明天16:43
 * 明天16：43分
 * 明天16:43左右
 * 明天下午4点43分
 * 明天下午4点一刻
 * 明天下午4点三刻
 *
 * 15分钟后
 * 20分钟后
 * 30分钟后
 * 40分钟后
 * 45分钟后
 * 十五分钟后
 *
 * 一刻钟后
 * 半小时后
 * 两刻钟后
 * 三刻钟后
 *
 * 0.5小时后
 * 1.5小时后
 * 一个半小时后
 * 1小时20分钟后
 *
 * 明天16:43提前15分钟提醒
 *
 * “左右、大概、大约、前后、差不多”
 * 统一理解为提前5分钟提醒。
 */
function parseReminderTime(
  remindTimeText,
  baseDate = new Date()
) {
  const text = String(remindTimeText || '')
    .trim()
    .replace(/\s+/g, '')

  if (!text) {
    return null
  }

  const now = new Date(baseDate)

  /*
   * 第一部分：相对时长
   */

  // 一个半小时后、2个半小时后
  const oneAndHalfHourMatch = text.match(
    new RegExp(
      `(${NUMBER_PATTERN})个?半小时后`
    )
  )

  if (oneAndHalfHourMatch) {
    const hours = chineseNumberToNumber(
      oneAndHalfHourMatch[1]
    )

    if (hours !== null && hours >= 0) {
      return new Date(
        now.getTime() +
        (hours + 0.5) * 60 * 60 * 1000
      )
    }
  }

  // 一小时半后、2小时半后
  const hourAndHalfMatch = text.match(
    new RegExp(
      `(${NUMBER_PATTERN})小时半后`
    )
  )

  if (hourAndHalfMatch) {
    const hours = chineseNumberToNumber(
      hourAndHalfMatch[1]
    )

    if (hours !== null && hours >= 0) {
      return new Date(
        now.getTime() +
        (hours + 0.5) * 60 * 60 * 1000
      )
    }
  }

  // 1小时20分钟后、两小时十五分钟后
  const hourMinuteAfterMatch = text.match(
    new RegExp(
      `(${NUMBER_PATTERN})个?小时` +
      `(${NUMBER_PATTERN})分(?:钟)?后`
    )
  )

  if (hourMinuteAfterMatch) {
    const hours = chineseNumberToNumber(
      hourMinuteAfterMatch[1]
    )

    const minutes = chineseNumberToNumber(
      hourMinuteAfterMatch[2]
    )

    if (
      hours !== null &&
      minutes !== null &&
      hours >= 0 &&
      minutes >= 0
    ) {
      const totalMinutes =
        hours * 60 + minutes

      if (totalMinutes > 0) {
        return new Date(
          now.getTime() +
          totalMinutes * 60 * 1000
        )
      }
    }
  }

  // 一刻钟后
  if (/一刻(?:钟)?后/.test(text)) {
    return new Date(
      now.getTime() +
      15 * 60 * 1000
    )
  }

  // 两刻钟后、二刻钟后
  if (/(?:两|二)刻(?:钟)?后/.test(text)) {
    return new Date(
      now.getTime() +
      30 * 60 * 1000
    )
  }

  // 三刻钟后
  if (/三刻(?:钟)?后/.test(text)) {
    return new Date(
      now.getTime() +
      45 * 60 * 1000
    )
  }

  // 半小时后
  if (/半小时后/.test(text)) {
    return new Date(
      now.getTime() +
      30 * 60 * 1000
    )
  }

  /*
   * 任意常见分钟数：
   * 10、15、20、30、40、45、50、60……
   */
  const minuteAfterMatch = text.match(
    new RegExp(
      `(${NUMBER_PATTERN})分钟后`
    )
  )

  if (minuteAfterMatch) {
    const minutes = chineseNumberToNumber(
      minuteAfterMatch[1]
    )

    if (minutes !== null && minutes > 0) {
      return new Date(
        now.getTime() +
        minutes * 60 * 1000
      )
    }
  }

  // 0.5小时后、1.5小时后、两小时后
  const hourAfterMatch = text.match(
    new RegExp(
      `(${NUMBER_PATTERN})小时后`
    )
  )

  if (hourAfterMatch) {
    const hours = chineseNumberToNumber(
      hourAfterMatch[1]
    )

    if (hours !== null && hours > 0) {
      return new Date(
        now.getTime() +
        hours * 60 * 60 * 1000
      )
    }
  }

  /*
   * N天后没有具体时刻时，
   * 按原来的规则默认当天06:00。
   */
  const dayAfterMatch = text.match(
    new RegExp(
      `(${NUMBER_PATTERN})天后`
    )
  )

  if (dayAfterMatch) {
    const days = chineseNumberToNumber(
      dayAfterMatch[1]
    )

    if (days !== null && days >= 0) {
      const target = addDays(now, days)

      target.setHours(6, 0, 0, 0)

      if (target.getTime() <= now.getTime()) {
        return null
      }

      return target
    }
  }

  /*
   * 第二部分：日期
   */

  let target = new Date(now)

  let hasExplicitDate = false
  let dateWithoutYear = false

  target.setSeconds(0, 0)

  if (text.includes('大后天')) {
    target = addDays(target, 3)
    hasExplicitDate = true
  } else if (text.includes('后天')) {
    target = addDays(target, 2)
    hasExplicitDate = true
  } else if (text.includes('明天')) {
    target = addDays(target, 1)
    hasExplicitDate = true
  } else if (
    text.includes('今天') ||
    text.includes('今日') ||
    text.includes('今晚')
  ) {
    hasExplicitDate = true
  } else {
    /*
     * 支持：
     * 7月20日
     * 七月二十日
     * 2026年7月20日
     */
    const dateMatch = text.match(
      new RegExp(
        `(?:(\\d{4})年)?` +
        `(${NUMBER_PATTERN})月` +
        `(${NUMBER_PATTERN})[日号]?`
      )
    )

    if (dateMatch) {
      const hasYear = Boolean(dateMatch[1])

      const year = hasYear
        ? Number(dateMatch[1])
        : now.getFullYear()

      const month = chineseNumberToNumber(
        dateMatch[2]
      )

      const day = chineseNumberToNumber(
        dateMatch[3]
      )

      if (
        month === null ||
        day === null ||
        month < 1 ||
        month > 12 ||
        day < 1 ||
        day > 31
      ) {
        return null
      }

      const candidate = new Date(
        year,
        month - 1,
        day,
        0,
        0,
        0,
        0
      )

      /*
       * 防止2月31日等日期
       * 被 JavaScript 自动转换到下个月。
       */
      if (
        candidate.getFullYear() !== year ||
        candidate.getMonth() !== month - 1 ||
        candidate.getDate() !== day
      ) {
        return null
      }

      target = candidate
      hasExplicitDate = true
      dateWithoutYear = !hasYear
    }
  }

  /*
   * 第三部分：具体时刻
   */

  let hour = null
  let minute = 0
  let hasExplicitTime = false

  /*
   * 支持：
   * 16:43
   * 16：43
   * 16:43分
   */
  const colonTimeMatch = text.match(
    /(\d{1,2})[:：](\d{1,2})(?:分)?/
  )

  if (colonTimeMatch) {
    hour = Number(colonTimeMatch[1])
    minute = Number(colonTimeMatch[2])
    hasExplicitTime = true
  } else {
    /*
     * 支持：
     * 16点43分
     * 16点43
     * 下午四点四十三分
     * 四点半
     * 四点一刻
     * 四点三刻
     */
    const pointTimeMatch = text.match(
      new RegExp(
        `(${NUMBER_PATTERN})[点时]` +
        `(?:半|一刻|三刻|` +
        `(${NUMBER_PATTERN})(?:分)?)?`
      )
    )

    if (pointTimeMatch) {
      hour = chineseNumberToNumber(
        pointTimeMatch[1]
      )

      const matchedTimeText =
        pointTimeMatch[0]

      if (matchedTimeText.includes('半')) {
        minute = 30
      } else if (
        matchedTimeText.includes('一刻')
      ) {
        minute = 15
      } else if (
        matchedTimeText.includes('三刻')
      ) {
        minute = 45
      } else if (pointTimeMatch[2]) {
        minute = chineseNumberToNumber(
          pointTimeMatch[2]
        )
      }

      hasExplicitTime = true
    }
  }

  const isEarlyMorning =
    text.includes('凌晨')

  const isMorning =
    text.includes('上午') ||
    text.includes('早上') ||
    text.includes('早晨')

  const isNoon =
    text.includes('中午')

  const isAfternoon =
    text.includes('下午')

  const isEvening =
    text.includes('晚上') ||
    text.includes('今晚') ||
    text.includes('夜里')

  /*
   * 没写具体几点时使用默认时刻。
   *
   * 上午：06:00
   * 中午：12:00
   * 下午：14:00
   * 晚上：19:00
   */
  if (hour === null) {
    if (isEarlyMorning) {
      hour = 0
    } else if (isMorning) {
      hour = 6
    } else if (isNoon) {
      hour = 12
    } else if (isAfternoon) {
      hour = 14
    } else if (isEvening) {
      hour = 19
    } else if (hasExplicitDate) {
      hour = 6
    } else {
      return null
    }
  }

  // 下午4点、晚上8点转成24小时制
  if (
    (isAfternoon || isEvening) &&
    hour >= 1 &&
    hour < 12
  ) {
    hour += 12
  }

  // 中午1点转成13点
  if (
    isNoon &&
    hour >= 1 &&
    hour < 11
  ) {
    hour += 12
  }

  // 凌晨12点转成00点
  if (
    isEarlyMorning &&
    hour === 12
  ) {
    hour = 0
  }

  if (
    hour === null ||
    hour < 0 ||
    hour > 23 ||
    minute === null ||
    minute < 0 ||
    minute > 59
  ) {
    return null
  }

  target.setHours(
    hour,
    minute,
    0,
    0
  )

  /*
   * 第四部分：提前提醒规则
   */

  const explicitAdvanceMinutes =
    parseExplicitAdvanceMinutes(text)

  if (
    hasExplicitTime &&
    explicitAdvanceMinutes > 0
  ) {
    /*
     * 例如：
     * 明天16:43提前15分钟
     * 实际提醒时间为16:28。
     */
    target = new Date(
      target.getTime() -
      explicitAdvanceMinutes * 60 * 1000
    )
  } else {
    /*
     * “左右、大概、大约、前后、差不多、约莫”
     * 对具体时刻统一提前5分钟。
     *
     * 明天16:43左右
     * 实际提醒时间为16:38。
     */
    const shouldRemindFiveMinutesEarly =
      hasExplicitTime &&
      /左右|前后|大约|约莫|差不多|大概/.test(text)

    if (shouldRemindFiveMinutesEarly) {
      target = new Date(
        target.getTime() -
        5 * 60 * 1000
      )
    }
  }

  /*
   * 只写“16:43”，没有说明日期。
   *
   * 今天16:43还没到：
   * 理解为今天。
   *
   * 今天16:43已经过去：
   * 理解为明天。
   */
  if (
    !hasExplicitDate &&
    target.getTime() <= now.getTime()
  ) {
    target = addDays(target, 1)
  }

  /*
   * 只写“7月20日”而没有年份，
   * 如果今年日期已经过去，
   * 自动理解为下一年。
   */
  if (
    hasExplicitDate &&
    target.getTime() <= now.getTime()
  ) {
    if (dateWithoutYear) {
      target.setFullYear(
        target.getFullYear() + 1
      )
    } else {
      return null
    }
  }

  return target
}

function formatReminderTime(date) {
  if (
    !(date instanceof Date) ||
    Number.isNaN(date.getTime())
  ) {
    return ''
  }

  const pad = (value) =>
    String(value).padStart(2, '0')

  return (
    `${date.getFullYear()}-` +
    `${pad(date.getMonth() + 1)}-` +
    `${pad(date.getDate())} ` +
    `${pad(date.getHours())}:` +
    `${pad(date.getMinutes())}`
  )
}

module.exports = {
  getMemos,
  saveMemos,
  addMemo,
  updateMemoReminder,
  clearMemos,
  parseReminderTime,
  formatReminderTime
}