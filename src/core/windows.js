'use strict'

const path = require('node:path')
const { HOME, isGameUrl, restrictNavigation } = require('./policy')

const preferences = {
  sandbox: true,
  contextIsolation: true,
  nodeIntegration: false,
  webSecurity: true
}

function createWindows({ app, BrowserWindow, dialog }) {
  const chinese = /^zh\b/i.test(app.getLocale())
  const splash = new BrowserWindow({
    title: 'LBS Desktop', width: 300, height: 400, center: true,
    show: false, frame: false, resizable: false, fullscreenable: false,
    backgroundColor: '#102721', webPreferences: { ...preferences }
  })
  const main = new BrowserWindow({
    title: 'LBS Desktop', show: false, frame: false, fullscreen: true,
    backgroundColor: '#102721', webPreferences: { ...preferences }
  })
  const page = main.webContents
  restrictNavigation(splash.webContents, () => false)
  restrictNavigation(page, isGameUrl)

  // The splash and the remote page share no preload script or IPC bridge.
  let current = splash
  function focus() {
    if (current.isDestroyed()) return
    if (current.isMinimized()) current.restore()
    current.focus()
  }
  function revealMain() {
    if (main.isDestroyed() || current === main) return
    current = main
    main.show()
    if (!splash.isDestroyed()) splash.destroy()
  }
  splash.once('closed', () => {
    if (current === splash && !main.isDestroyed()) main.close()
  })
  splash.once('ready-to-show', () => {
    if (!splash.isDestroyed()) splash.show()
  })
  main.once('ready-to-show', revealMain)
  splash.loadFile(path.join(__dirname, '../resource/html/splash.html'), {
    hash: chinese ? 'zh' : 'en'
  }).catch(revealMain)

  let prompting = false
  let timer
  function loadHome() {
    clearTimeout(timer)
    timer = setTimeout(() => {
      page.stop()
      void handleFailure('ERR_TIMED_OUT')
    }, 30000)
    main.loadURL(HOME).catch(error => {
      if (error.code !== 'ERR_ABORTED' && error.errno !== -3) {
        void handleFailure(error.code || 'ERR_FAILED')
      }
    })
  }
  async function handleFailure(reason) {
    if (prompting || main.isDestroyed()) return
    clearTimeout(timer)
    prompting = true
    revealMain()
    const { response } = await dialog.showMessageBox(main, {
      type: 'warning',
      title: 'LBS Desktop',
      message: chinese ? '無法開啟 Little Big Snake' : 'Could not open Little Big Snake',
      detail: (chinese ? '請確認網路連線後再試一次。' : 'Check your connection and try again.') + '\n' + reason,
      buttons: chinese ? ['重試', '關閉程式'] : ['Retry', 'Quit'],
      defaultId: 0, cancelId: 1, noLink: true
    })
    prompting = false
    if (main.isDestroyed()) return
    if (response === 0) loadHome()
    else main.close()
  }

  main.once('closed', () => {
    clearTimeout(timer)
    if (!splash.isDestroyed()) splash.destroy()
  })
  // A slow third-party subresource should not interrupt an already usable page.
  page.on('dom-ready', () => clearTimeout(timer))
  page.on('did-fail-load', (_event, code, reason, _url, mainFrame) => {
    if (mainFrame && code !== -3) void handleFailure(reason)
  })
  page.on('render-process-gone', (_event, details) => {
    if (details.reason !== 'clean-exit') void handleFailure(details.reason)
  })
  function onKey(event, input) {
    if (input.type !== 'keyDown' || input.alt || input.meta || input.shift) return
    const close = input.control && input.code === 'KeyQ'
    const reload = !input.control && input.key === 'F5'
    if (!close && !reload) return
    event.preventDefault()
    if (input.isAutoRepeat || prompting) return
    if (close) main.close()
    else loadHome()
  }
  splash.webContents.on('before-input-event', onKey)
  page.on('before-input-event', onKey)
  loadHome()
  return { main, splash, focus }
}

module.exports = { createWindows }
