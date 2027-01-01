const { test } = require('node:test')
const assert = require('node:assert/strict')
const { EventEmitter } = require('node:events')
const { setImmediate: tick } = require('node:timers/promises')
const { createWindows } = require('../src/core/windows')
const { HOME, isGameUrl } = require('../src/core/policy')

class Window extends EventEmitter {
  constructor(options) {
    super()
    this.options = options
    this.webContents = new EventEmitter()
    this.webContents.setWindowOpenHandler = handler => { this.popup = handler }
    this.webContents.stop = () => { this.stopped = true }
    this.loads = []
    this.closed = false
  }
  async loadURL(url) { this.loads.push(url) }
  async loadFile(file, options) { this.file = file; this.hash = options.hash }
  close() {
    if (this.closed) return
    this.closed = true
    this.emit('closed')
  }
  isDestroyed() { return this.closed }
  destroy() { this.close() }
  show() { this.visible = true }
  focus() { this.focused = true }
  isMinimized() { return !!this.minimized }
  restore() { this.minimized = false }
  send(name, props, ...args) {
    let prevented = false
    this.webContents.emit(name, { preventDefault() { prevented = true }, ...props }, ...args)
    return prevented
  }
  key(key, options) {
    return this.send('before-input-event', {}, { type: 'keyDown', key, ...options })
  }
  fail(code = -105, mainFrame = true) {
    this.send('did-fail-load', {}, code, 'offline', HOME, mainFrame)
  }
}

function launch(t, showMessageBox, locale = 'en-US') {
  const windows = createWindows({
    app: { getLocale: () => locale }, BrowserWindow: Window, dialog: { showMessageBox }
  })
  t.after(() => windows.main.close())
  return windows
}

test('v1.0.2 splash and fullscreen window both isolate Node and deny popups', t => {
  const { main, splash, focus } = launch(t)
  assert.deepEqual(main.loads, ['https://littlebigsnake.com/'])
  assert.equal(main.options.fullscreen, true)
  assert.equal(main.options.frame, false)
  assert.match(splash.file, /splash\.html$/)
  assert.equal(splash.hash, 'en')
  for (const win of [main, splash]) {
    assert.equal(win.options.show, false)
    assert.deepEqual(win.options.webPreferences, {
      sandbox: true, contextIsolation: true, nodeIntegration: false, webSecurity: true
    })
    assert.deepEqual(win.popup({ url: HOME }), { action: 'deny' })
  }
  assert.ok(splash.send('will-navigate', { url: HOME }))
  splash.emit('ready-to-show')
  focus()
  assert.ok(splash.visible && splash.focused)
  main.emit('ready-to-show')
  main.minimized = true
  focus()
  assert.ok(splash.closed && main.visible && main.focused && !main.minimized)
  assert.ok(!main.closed)
})

test('closing the splash cancels startup, even with a late ready event', t => {
  const { main, splash, focus } = launch(t)
  splash.close()
  main.emit('ready-to-show')
  focus()
  assert.ok(main.closed && !main.visible)
})

test('only game HTTPS origins can navigate the top-level window', t => {
  const { main } = launch(t)
  for (const url of [HOME, HOME + 'play', 'https://www.littlebigsnake.com/']) {
    assert.equal(isGameUrl(url), true)
    assert.equal(main.send('will-navigate', { url }), false)
  }
  for (const url of ['http://littlebigsnake.com/', 'https://littlebigsnake.com.example.org',
    'https://evillittlebigsnake.com/', 'https://evil@littlebigsnake.com/', 'file:///tmp',
    'https://littlebigsnake.com:8000', 'javascript:alert(1)', 'malformed', 'data:text/html,bad']) {
    assert.equal(main.send('will-navigate', { url }), true)
    assert.equal(main.send('will-redirect', { url, isMainFrame: true }), true)
    assert.equal(main.send('will-redirect', { url, isMainFrame: false }), false)
  }
})

test('only F5 and Ctrl+Q are intercepted, with auto-repeat suppressed', t => {
  const { main, splash } = launch(t)
  assert.equal(main.key('Tab', { alt: true }), false)
  assert.equal(main.key('d', { meta: true }), false)
  assert.equal(main.key('Tab', { meta: true }), false)
  assert.equal(main.key('Escape'), false)
  assert.equal(main.key('F4', { alt: true }), false)
  assert.equal(splash.key('F5'), true)
  main.key('F5', { isAutoRepeat: true })
  assert.deepEqual(main.loads, [HOME, HOME])
  assert.equal(main.key('q', { code: 'KeyQ', control: true }), true)
  assert.ok(main.closed && splash.closed)
})

test('ignores frame and aborted loads, coalesces failures, then retries or closes', async t => {
  const dialogs = []
  const { main, splash } = launch(t, async (_win, options) => {
    dialogs.push(options)
    return { response: dialogs.length - 1 }
  }, 'zh-TW')
  assert.equal(splash.hash, 'zh')
  main.fail(-3)
  main.fail(-105, false)
  assert.equal(dialogs.length, 0)
  main.fail()
  main.fail()
  await tick()
  assert.equal(dialogs.length, 1)
  assert.deepEqual(dialogs[0].buttons, ['重試', '關閉程式'])
  assert.deepEqual(main.loads, [HOME, HOME])
  main.send('render-process-gone', {}, { reason: 'crashed' })
  await tick()
  assert.equal(main.closed, true)
})

test('closing while a retry dialog is open never resurrects a window', async t => {
  const { main } = launch(t, async () => ({ response: 0 }))
  main.fail()
  main.close()
  await tick()
  assert.deepEqual(main.loads, [HOME])
})

test('a stalled connection times out but a page with a ready DOM does not', async t => {
  t.mock.timers.enable({ apis: ['setTimeout'] })
  const { main } = launch(t, async (_win, options) => {
    assert.deepEqual(options.buttons, ['Retry', 'Quit'])
    assert.match(options.detail, /ERR_TIMED_OUT/)
    return { response: 0 }
  })
  t.mock.timers.tick(30000)
  await tick()
  assert.ok(main.stopped)
  assert.deepEqual(main.loads, [HOME, HOME])
  main.send('dom-ready', {})
  t.mock.timers.tick(30000)
  await tick()
  assert.deepEqual(main.loads, [HOME, HOME])
})
