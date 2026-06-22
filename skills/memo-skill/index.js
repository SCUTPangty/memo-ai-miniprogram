const addMemo = require('./apis/addMemo')
const queryMemo = require('./apis/queryMemo')
const completeMemo = require('./apis/completeMemo')
const deleteMemo = require('./apis/deleteMemo')

const skill = wx.modelContext.createSkill('skills/memo-skill')

skill.registerAPI('addMemo', addMemo)
skill.registerAPI('queryMemo', queryMemo)
skill.registerAPI('completeMemo', completeMemo)
skill.registerAPI('deleteMemo', deleteMemo)