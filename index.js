'use strict'

// Keep the v1.0.2 entry point small. Electron lifecycle code lives in src/core.
const electron = require('electron')
const { start } = require('./src/core/app')

start(electron).catch(error => {
  console.error('LBS Desktop startup failed', error)
  electron.app.exit(1)
})
