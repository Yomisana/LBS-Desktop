'use strict'

const { configureSession } = require('./policy')
const { createWindows } = require('./windows')

async function start(electron, open = createWindows) {
  const { app, Menu, session } = electron
  if (!app.requestSingleInstanceLock()) {
    app.quit()
    return
  }

  let windows
  app.on('second-instance', () => windows?.focus())
  app.on('window-all-closed', () => app.quit())

  await app.whenReady()
  Menu.setApplicationMenu(null)
  configureSession(session.defaultSession)
  windows = open(electron)
  return windows
}

module.exports = { start }
