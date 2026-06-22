var plugin = requirePlugin("EvalSDK")

let asrSdk = null
let recordTimer = null

Page({
  data: {
    isRecording: false,
    finalText: "",
    tempText: "",
    debugText: "等待初始化"
  },

  onLoad() {
    this.initAsrSdk()
  },

  onUnload() {
    this.safeStopRecord()
    this.clearRecordTimer()
  },

  initAsrSdk() {
    const that = this

    if (!plugin) {
      this.setData({
        debugText: "EvalSDK 插件未加载，请检查 app.json 的 plugins 配置。"
      })
      return
    }

    if (!plugin.AsrSDK) {
      this.setData({
        debugText: "EvalSDK 插件存在，但没有 AsrSDK，请确认插件版本支持语音识别。"
      })
      return
    }

    asrSdk = new plugin.AsrSDK({
      debug: true,

      // 这里必须换成你申请到的云知声 appkey
      appkey: "这里换成你的真实appkey",

      // 按官方文档，空字符串会走默认识别服务：
      // wss://demo-edu.hivoice.cn:9526/ws/asr/mp3
      servURL: ""
    })

    this.setData({
      debugText: "AsrSDK 初始化完成"
    })

    asrSdk.on("start", function () {
      console.log("AsrSDK start：录音开始")

      that.setData({
        isRecording: true,
        tempText: "正在听你说话...",
        debugText: "录音开始"
      })
    })

    asrSdk.on("stop", function (filePath) {
      console.log("AsrSDK stop：录音结束，文件路径：", filePath)

      that.setData({
        isRecording: false,
        debugText: "录音结束，等待识别结果"
      })

      that.clearRecordTimer()
    })

    asrSdk.on("result", function (result) {
      console.log("AsrSDK result：识别结果：", result)

      const text = that.extractText(result)

      if (!text) {
        that.setData({
          debugText: "收到 result，但没有提取到文字：" + JSON.stringify(result)
        })
        return
      }

      if (result && result.isEnd === true) {
        that.setData({
          finalText: text,
          tempText: "",
          debugText: "识别完成"
        })

        wx.showToast({
          title: "识别完成",
          icon: "success"
        })
      } else {
        that.setData({
          tempText: text,
          finalText: text,
          debugText: "识别中"
        })
      }
    })

    asrSdk.on("error", function (err) {
      console.error("AsrSDK error：", err)

      that.setData({
        isRecording: false,
        tempText: "",
        debugText: "识别错误：" + JSON.stringify(err)
      })

      that.clearRecordTimer()

      wx.showToast({
        title: "识别失败",
        icon: "none"
      })
    })
  },

  toggleRecord() {
    if (this.data.isRecording) {
      this.stopRecord()
    } else {
      this.startRecord()
    }
  },

  startRecord() {
    if (this.data.isRecording) {
      return
    }

    if (!asrSdk) {
      wx.showToast({
        title: "SDK未初始化",
        icon: "none"
      })

      this.setData({
        debugText: "SDK 未初始化，请检查插件配置和 appkey"
      })

      return
    }

    wx.getSetting({
      success: (settingRes) => {
        if (settingRes.authSetting["scope.record"]) {
          this.realStartRecord()
          return
        }

        wx.authorize({
          scope: "scope.record",
          success: () => {
            this.realStartRecord()
          },
          fail: () => {
            wx.showModal({
              title: "需要录音权限",
              content: "请允许小程序使用麦克风，否则无法进行语音输入。",
              showCancel: false
            })
          }
        })
      },
      fail: () => {
        this.realStartRecord()
      }
    })
  },

  realStartRecord() {
    try {
      this.setData({
        finalText: "",
        tempText: "准备录音...",
        debugText: "正在调用 asrSdk.start()"
      })

      asrSdk.start()

      this.clearRecordTimer()

      recordTimer = setTimeout(() => {
        if (this.data.isRecording) {
          this.stopRecord()
        }
      }, 60000)
    } catch (e) {
      console.error("启动录音失败：", e)

      this.setData({
        isRecording: false,
        debugText: "启动录音失败：" + JSON.stringify(e)
      })

      wx.showToast({
        title: "启动录音失败",
        icon: "none"
      })
    }
  },

  stopRecord() {
    if (!this.data.isRecording) {
      return
    }

    this.safeStopRecord()
  },

  safeStopRecord() {
    if (!asrSdk) {
      this.setData({
        isRecording: false
      })
      return
    }

    try {
      this.setData({
        debugText: "正在调用 asrSdk.stop()"
      })

      asrSdk.stop()
    } catch (e) {
      console.error("停止录音失败：", e)

      this.setData({
        debugText: "停止录音失败：" + JSON.stringify(e)
      })

      wx.showToast({
        title: "停止录音失败",
        icon: "none"
      })
    }

    this.setData({
      isRecording: false
    })

    this.clearRecordTimer()
  },

  clearRecordTimer() {
    if (recordTimer) {
      clearTimeout(recordTimer)
      recordTimer = null
    }
  },

  useFinalText() {
    const text = this.data.finalText

    if (!text) {
      wx.showToast({
        title: "暂无可用结果",
        icon: "none"
      })
      return
    }

    wx.setStorageSync("VOICE_INPUT_TEXT", text)

    wx.navigateBack()
  },

  clearText() {
    this.setData({
      finalText: "",
      tempText: "",
      debugText: "已清空结果"
    })
  },

  goBack() {
    wx.navigateBack()
  },

  extractText(result) {
    if (!result) {
      return ""
    }

    if (typeof result === "string") {
      return result
    }

    if (result.text) {
      return result.text
    }

    if (result.result) {
      return result.result
    }

    if (result.data) {
      if (typeof result.data === "string") {
        return result.data
      }

      if (result.data.text) {
        return result.data.text
      }

      if (result.data.result) {
        return result.data.result
      }
    }

    return ""
  }
})