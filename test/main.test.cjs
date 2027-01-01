const { test } = require('node:test')
const assert = require('node:assert/strict')
const { EventEmitter } = require('node:events')
const { start } = require('../src/core/app')
const { HOME } = require('../src/core/policy')

async function launch(owner) {
  const app = new EventEmitter()
  app.requestSingleInstanceLock = () => owner
  app.whenReady = async () => {}
  app.quit = () => { app.quitCalled = true }
  const browser = new EventEmitter()
  browser.setPermissionCheckHandler = fn => { browser.check = fn }
  browser.setPermissionRequestHandler = fn => { browser.request = fn }
  const windows = await start({
    app, session: { defaultSession: browser },
    Menu: { setApplicationMenu: menu => { app.menu = menu } }
  }, () => ({ focus() { this.focused = true } }))
  return { app, browser, windows }
}

test('secondary launches exit without creating a window', async () => {
  const { app, windows } = await launch(false)
  assert.equal(app.quitCalled, true)
  assert.equal(windows, undefined)
})

test('a second launch restores focus and closing all windows quits', async () => {
  const { app, windows } = await launch(true)
  assert.equal(app.menu, null)
  app.emit('second-instance')
  assert.ok(windows.focused)
  app.emit('window-all-closed')
  assert.equal(app.quitCalled, true)
})

test('the session blocks downloads and restricts fullscreen to game origins', async () => {
  const { browser } = await launch(true)
  const other = 'https://example.org/'
  assert.equal(browser.check(null, 'fullscreen', HOME), true)
  assert.equal(browser.check(null, 'fullscreen', other), false)
  assert.equal(browser.check(null, 'media', HOME), false)
  function request(permission, requestingUrl, isMainFrame) {
    let allowed
    browser.request(null, permission, value => { allowed = value }, { requestingUrl, isMainFrame })
    return allowed
  }
  assert.equal(request('fullscreen', HOME, true), true)
  assert.equal(request('fullscreen', HOME, false), false)
  assert.equal(request('fullscreen', other, true), false)
  assert.equal(request('fullscreen', '', true), false)
  for (const permission of ['media', 'geolocation', 'clipboard-read', 'openExternal']) {
    assert.equal(request(permission, HOME, true), false)
  }
  let blocked = false
  browser.emit('will-download', { preventDefault() { blocked = true } })
  assert.ok(blocked)
})
