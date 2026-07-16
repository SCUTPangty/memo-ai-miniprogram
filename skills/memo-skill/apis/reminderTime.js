// skills/memo-skill/apis/reminderTime.js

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

const NUMBER_PATTERN =
  '(?:\\d+(?:\\.\\d+)?|[零〇一二两三四五六七八九十]+)'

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

  if (/^\d+(?:\.\d+)?$/.test(text)) {
    return Number(text)
  }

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

  let digits = ''

  for (const char of text) {
    if (typeof CHINESE_DIGITS[char] !== 'number') {
      return null
    }

    digits += String(CHINESE_DIGITS[char])
  }

  return digits
    ? Number(digits)
    : null
}

function addDays(date, amount) {
  const result = new Date(date)

  result.setDate(
    result.getDate() + amount
  )

  return result
}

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

  if (/提前半小时/.test(text)) {
    return 30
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
   * 一、相对时间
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

  // 1小时20分钟后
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

  if (/一刻(?:钟)?后/.test(text)) {
    return new Date(
      now.getTime() +
      15 * 60 * 1000
    )
  }

  if (/(?:两|二)刻(?:钟)?后/.test(text)) {
    return new Date(
      now.getTime() +
      30 * 60 * 1000
    )
  }

  if (/三刻(?:钟)?后/.test(text)) {
    return new Date(
      now.getTime() +
      45 * 60 * 1000
    )
  }

  if (/半小时后/.test(text)) {
    return new Date(
      now.getTime() +
      30 * 60 * 1000
    )
  }

  // 10、15、20、30、40、45分钟后等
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

  // 两天后、三天后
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
   * 二、日期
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

      // 防止2月31日等无效日期被自动转换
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
   * 三、具体时刻
   */

  let hour = null
  let minute = 0
  let hasExplicitTime = false

  // 16:43、16：43、16:43分
  const colonTimeMatch = text.match(
    /(\d{1,2})[:：](\d{1,2})(?:分)?/
  )

  if (colonTimeMatch) {
    hour = Number(colonTimeMatch[1])
    minute = Number(colonTimeMatch[2])
    hasExplicitTime = true
  } else {
    /*
     * 四点、四点三十分、四点半、
     * 四点一刻、四点三刻
     */
    const pointTimeMatch = text.match(
      new RegExp(
        `(${NUMBER_PATTERN})[点时]` +
        `(?:(半|一刻|三刻)|` +
        `(${NUMBER_PATTERN})(?:分)?)?`
      )
    )

    if (pointTimeMatch) {
      hour = chineseNumberToNumber(
        pointTimeMatch[1]
      )

      if (pointTimeMatch[2] === '半') {
        minute = 30
      } else if (
        pointTimeMatch[2] === '一刻'
      ) {
        minute = 15
      } else if (
        pointTimeMatch[2] === '三刻'
      ) {
        minute = 45
      } else if (pointTimeMatch[3]) {
        minute = chineseNumberToNumber(
          pointTimeMatch[3]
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
   * 未写具体时刻时的默认值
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

  if (
    (isAfternoon || isEvening) &&
    hour >= 1 &&
    hour < 12
  ) {
    hour += 12
  }

  if (
    isNoon &&
    hour >= 1 &&
    hour < 11
  ) {
    hour += 12
  }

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
   * 四、提前提醒
   */

  const explicitAdvanceMinutes =
    parseExplicitAdvanceMinutes(text)

  if (
    hasExplicitTime &&
    explicitAdvanceMinutes > 0
  ) {
    target = new Date(
      target.getTime() -
      explicitAdvanceMinutes * 60 * 1000
    )
  } else {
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
   * 只说16:43，没有日期：
   * 已经过了就理解为明天。
   */
  if (
    !hasExplicitDate &&
    target.getTime() <= now.getTime()
  ) {
    target = addDays(target, 1)
  }

  /*
   * 只说7月20日，没有年份：
   * 今年已经过去就理解为下一年。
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
  parseReminderTime,
  formatReminderTime
}