// pages/index/mockAiParser.js

function extractTimeText(text) {
  const patterns = [
    /(?:今天|明天|后天|大后天|昨天)?(?:早上|上午|中午|下午|晚上|凌晨)?[一二三四五六七八九十两\d]{1,3}点(?:半)?/,
    /(?:今天|明天|后天|大后天|昨天)/,
    /(?:这周|本周|下周|周|星期)[一二三四五六日天]/,
    /\d+\s*(?:分钟|小时|天)后/,
    /下次(?:去|到|见到|遇到)[^，。,. ]+/,
    /(?:有空的时候|周末|月底|月初)/
  ]

  for (let i = 0; i < patterns.length; i++) {
    const match = text.match(patterns[i])
    if (match) {
      return match[0]
    }
  }

  return ''
}

function guessCategory(text) {
  if (
    text.includes('买') ||
    text.includes('超市') ||
    text.includes('购物') ||
    text.includes('洗衣液') ||
    text.includes('猫粮') ||
    text.includes('牙膏') ||
    text.includes('牛奶') ||
    text.includes('水果')
  ) {
    return '购物'
  }

  if (
    text.includes('论文') ||
    text.includes('作业') ||
    text.includes('复习') ||
    text.includes('预习') ||
    text.includes('考试') ||
    text.includes('课程') ||
    text.includes('学习')
  ) {
    return '学习'
  }

  if (
    text.includes('会议') ||
    text.includes('开会') ||
    text.includes('组会') ||
    text.includes('汇报') ||
    text.includes('项目') ||
    text.includes('老板') ||
    text.includes('同事')
  ) {
    return '工作'
  }

  if (
    text.includes('小王') ||
    text.includes('朋友') ||
    text.includes('老师') ||
    text.includes('导师') ||
    text.includes('聊') ||
    text.includes('问') ||
    text.includes('见')
  ) {
    return '人情'
  }

  return '生活'
}

function guessPriority(text) {
  if (
    text.includes('紧急') ||
    text.includes('马上') ||
    text.includes('立刻') ||
    text.includes('重要') ||
    text.includes('急')
  ) {
    return 'high'
  }

  if (
    text.includes('不急') ||
    text.includes('有空') ||
    text.includes('闲了') ||
    text.includes('之后')
  ) {
    return 'low'
  }

  return 'normal'
}

function cleanContent(text, timeText) {
  let content = text

  if (timeText) {
    content = content.replace(timeText, '')
  }

  const uselessWords = [
    '提醒我',
    '帮我提醒',
    '帮我记一下',
    '帮我记',
    '记得',
    '记一下',
    '帮我',
    '我要',
    '我想',
    '待办',
    '安排一下',
    '的时候',
    '时'
  ]

  uselessWords.forEach(word => {
    content = content.replace(word, '')
  })

  content = content.replace(/[，。,.！!？?]/g, '')
  content = content.trim()

  if (!content) {
    return text
  }

  return content
}

function parseMemoText(text) {
  const rawText = text || ''
  const timeText = extractTimeText(rawText)
  const content = cleanContent(rawText, timeText)

  return {
    content,
    category: guessCategory(rawText),
    remindTimeText: timeText,
    priority: guessPriority(rawText)
  }
}

module.exports = parseMemoText